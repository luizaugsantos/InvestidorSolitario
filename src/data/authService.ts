import type { User } from '@supabase/supabase-js'
import { normalizeKey, sha256Hex } from '../engine/normalize'
import { AppDataError, normalizeSupabaseError } from './errors'
import { requireSupabase, syncEmailVerifiedAndScrubMetadata } from './repositories'
import {
  clearPendingEmail,
  clearSessionMetadata,
  getResendCooldownSeconds,
  initSessionMetadata,
  markResendSent,
  savePendingEmail,
} from './sessionManager'
import { STORAGE_KEYS } from './storageKeys'

export function getEmailRedirectUrl(): string {
  return window.location.origin + import.meta.env.BASE_URL
}

async function invokeEdgeFunction<TResponse>(
  functionName: string,
  body: Record<string, unknown>,
): Promise<TResponse> {
  const consulta = `edge.${functionName}`
  const client = requireSupabase(consulta)

  const { data, error } = await client.functions.invoke<TResponse & { code?: string; error?: string }>(
    functionName,
    { body },
  )

  if (error) {
    // Tenta extrair JSON estruturado retornado pela Edge Function
    let extractedCode: string | undefined
    let extractedMsg: string | undefined
    try {
      const ctx = (error as { context?: Response }).context
      if (ctx) {
        const parsed = (await ctx.json()) as { code?: string; error?: string }
        extractedCode = parsed.code
        extractedMsg = parsed.error
      }
    } catch {
      // Fallback para erro padrão
    }
    throw new AppDataError({
      consulta,
      codigo: extractedCode ?? 'EDGE_FUNCTION_ERROR',
      mensagem: extractedMsg ?? error.message ?? 'Falha ao chamar serviço.',
    })
  }

  if (data && typeof data === 'object' && 'error' in data && data.error) {
    throw new AppDataError({
      consulta,
      codigo: data.code ?? 'EDGE_FUNCTION_ERROR',
      mensagem: String(data.error),
    })
  }

  return data as TResponse
}

/* ---------- Cadastro com verificação por link (§3) ---------- */

export interface SignUpInput {
  readonly email: string
  readonly telefone: string
  readonly password: string
  readonly pergunta: string
  readonly resposta: string
}

export interface SignUpResult {
  readonly status: 'awaiting_confirmation' | 'already_registered'
  readonly email: string
}

export async function signUpWithVerification(input: SignUpInput): Promise<SignUpResult> {
  const consulta = 'auth.signUp'
  const client = requireSupabase(consulta)

  const cleanEmail = input.email.trim().toLowerCase()
  const phoneDigits = input.telefone.replace(/\D+/g, '')
  const nome = cleanEmail.split('@')[0] || 'Investidor'
  const respostaHash = await sha256Hex(normalizeKey(cleanEmail) + normalizeKey(input.resposta))

  const { data, error } = await client.auth.signUp({
    email: cleanEmail,
    password: input.password,
    options: {
      data: {
        nome,
        telefone: phoneDigits,
        pergunta: input.pergunta.trim(),
        resposta_hash: respostaHash,
      },
      emailRedirectTo: getEmailRedirectUrl(),
    },
  })

  if (error) {
    throw normalizeSupabaseError(consulta, error)
  }

  // Se veio sessão ativa no signUp, o Confirm email está OFF no Supabase (§3.1)
  if (data.session) {
    await client.auth.signOut()
    clearSessionMetadata()
    throw new AppDataError({
      consulta,
      codigo: 'EMAIL_CONFIRM_DISABLED',
      mensagem:
        'Projeto Supabase mal configurado: "Confirm email" precisa estar ativado (ON) em Authentication → Providers → Email.',
    })
  }

  // Supabase retorna identities vazio quando o e-mail já existe
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    savePendingEmail(cleanEmail)
    return { status: 'already_registered', email: cleanEmail }
  }

  savePendingEmail(cleanEmail)
  markResendSent(cleanEmail)
  return { status: 'awaiting_confirmation', email: cleanEmail }
}

/* ---------- Reenvio de link (§3.2) ---------- */

export async function resendConfirmationLink(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase()
  const consulta = 'auth.resend'

  const cooldown = getResendCooldownSeconds(cleanEmail)
  if (cooldown > 0) {
    throw new AppDataError({
      consulta,
      codigo: 'resend_cooldown',
      mensagem: `Aguarde ${cooldown}s antes de reenviar o link.`,
    })
  }

  const client = requireSupabase(consulta)
  const { error } = await client.auth.resend({
    type: 'signup',
    email: cleanEmail,
    options: {
      emailRedirectTo: getEmailRedirectUrl(),
    },
  })

  if (error) {
    throw normalizeSupabaseError(consulta, error)
  }

  markResendSent(cleanEmail)
}

/* ---------- Login com bloqueio após 5 falhas (§4) ---------- */

export interface SignInInput {
  readonly email: string
  readonly password: string
  readonly keepSignedIn: boolean
}

interface LoginGuardResponse {
  readonly blocked: boolean
  readonly remainingSeconds: number
  readonly attempts: number
}

export async function signInWithEmail(input: SignInInput): Promise<User> {
  const consulta = 'auth.signInWithPassword'
  const client = requireSupabase(consulta)
  const cleanEmail = input.email.trim().toLowerCase()

  // 1. Verifica bloqueio de 5 min em tb_usuarios
  try {
    const guard = await invokeEdgeFunction<LoginGuardResponse>('login-guard', {
      action: 'check',
      email: cleanEmail,
    })
    if (guard.blocked) {
      const mins = Math.max(1, Math.ceil(guard.remainingSeconds / 60))
      throw new AppDataError({
        consulta: 'edge.login-guard',
        codigo: 'account_temporarily_locked',
        mensagem: `Conta temporariamente bloqueada após 5 tentativas incorretas. Tente novamente em ~${mins} min.`,
      })
    }
  } catch (err) {
    if (err instanceof AppDataError && err.data.codigo === 'account_temporarily_locked') {
      throw err
    }
    // Se login-guard estiver indisponível, não bloqueia fluxo principal
  }

  // 2. Autentica via Supabase Auth
  const { data, error } = await client.auth.signInWithPassword({
    email: cleanEmail,
    password: input.password,
  })

  if (error) {
    const normalized = normalizeSupabaseError(consulta, error)
    const msgLower = normalized.data.mensagem.toLowerCase()
    const isNotConfirmed =
      normalized.data.codigo === 'email_not_confirmed' || msgLower.includes('email not confirmed')

    if (isNotConfirmed) {
      savePendingEmail(cleanEmail)
      throw new AppDataError({
        consulta,
        codigo: 'email_not_confirmed',
        mensagem: 'Confirme seu e-mail para entrar.',
      })
    }

    // Registra tentativa falha em tb_usuarios
    try {
      const failResult = await invokeEdgeFunction<LoginGuardResponse>('login-guard', {
        action: 'fail',
        email: cleanEmail,
      })
      if (failResult.blocked) {
        throw new AppDataError({
          consulta,
          codigo: 'account_temporarily_locked',
          mensagem: 'Muitas tentativas incorretas. Acesso bloqueado por 5 minutos.',
        })
      }
    } catch (guardErr) {
      if (guardErr instanceof AppDataError && guardErr.data.codigo === 'account_temporarily_locked') {
        throw guardErr
      }
    }

    throw normalized
  }

  const user = data.user
  if (!user || !user.email_confirmed_at) {
    await client.auth.signOut()
    clearSessionMetadata()
    savePendingEmail(cleanEmail)
    throw new AppDataError({
      consulta,
      codigo: 'email_not_confirmed',
      mensagem: 'Confirme seu e-mail para entrar.',
    })
  }

  // 3. Zera tentativas falhas, sincroniza col_verificado_em e limpa metadata sensível
  try {
    await invokeEdgeFunction<LoginGuardResponse>('login-guard', {
      action: 'reset',
      email: cleanEmail,
    })
  } catch {
    // Não bloqueia login
  }

  try {
    await syncEmailVerifiedAndScrubMetadata()
  } catch {
    // Não bloqueia login
  }

  clearPendingEmail()
  initSessionMetadata(input.keepSignedIn)
  return user
}

/* ---------- Conta Demo (§8) ---------- */

export async function signInWithDemoAccount(): Promise<User> {
  await invokeEdgeFunction<{ ok: boolean }>('seed-demo', {})
  return signInWithEmail({
    email: 'demo@b3.app',
    password: 'demo123',
    keepSignedIn: false,
  })
}

/* ---------- Tratamento do link PKCE antes do router (§5) ---------- */

export type PkceBootResult =
  | { readonly status: 'none' }
  | { readonly status: 'confirmed'; readonly user: User }
  | { readonly status: 'error'; readonly error: AppDataError }

export async function processPkceCallbackBeforeRouter(): Promise<PkceBootResult> {
  const search = window.location.search
  if (!search) return { status: 'none' }

  const params = new URLSearchParams(search)
  const code = params.get('code')
  const errorParam = params.get('error')
  const errorCode = params.get('error_code')
  const errorDesc = params.get('error_description')

  const cleanUrl = () => {
    const clean = window.location.pathname + window.location.hash
    window.history.replaceState({}, document.title, clean)
  }

  if (errorParam || errorCode) {
    cleanUrl()
    return {
      status: 'error',
      error: new AppDataError({
        consulta: 'auth.email_confirmation_callback',
        codigo: errorCode ?? errorParam ?? 'invalid_link',
        mensagem: errorDesc ?? 'O link de confirmação é inválido ou expirou.',
      }),
    }
  }

  if (!code) return { status: 'none' }

  // Evita processar o mesmo code duas vezes
  const processedKey = `${STORAGE_KEYS.pkceProcessedPrefix}${code}`
  try {
    if (window.sessionStorage.getItem(processedKey)) {
      cleanUrl()
      return { status: 'none' }
    }
    window.sessionStorage.setItem(processedKey, '1')
  } catch {
    // Segue
  }

  try {
    const client = requireSupabase('auth.exchangeCodeForSession')
    const { data, error } = await client.auth.exchangeCodeForSession(code)
    cleanUrl()

    let confirmedUser: User | null = !error && data.user ? data.user : null

    // Se o código já tiver sido trocado em uma chamada concorrente/restaurada, verifica se já há sessão confirmada
    if (!confirmedUser) {
      const { data: sessionData } = await client.auth.getSession()
      if (sessionData.session?.user?.email_confirmed_at) {
        confirmedUser = sessionData.session.user
      }
    }

    if (!confirmedUser) {
      return {
        status: 'error',
        error: normalizeSupabaseError('auth.exchangeCodeForSession', error),
      }
    }

    try {
      await syncEmailVerifiedAndScrubMetadata()
    } catch {
      // Continua autenticado mesmo se sync falhar momentaneamente
    }

    clearPendingEmail()
    initSessionMetadata(false)
    return { status: 'confirmed', user: confirmedUser }
  } catch (err) {
    cleanUrl()
    return {
      status: 'error',
      error: normalizeSupabaseError('auth.exchangeCodeForSession', err),
    }
  }
}

/* ---------- Recuperação de senha em 3 etapas (§7) ---------- */

export async function forgotIdentify(email: string, telefone: string): Promise<{ pergunta: string }> {
  return invokeEdgeFunction<{ pergunta: string }>('forgot-identify', {
    email: email.trim().toLowerCase(),
    telefone: telefone.replace(/\D+/g, ''),
  })
}

export async function forgotVerify(email: string, resposta: string): Promise<{ resetToken: string }> {
  return invokeEdgeFunction<{ resetToken: string }>('forgot-verify', {
    email: email.trim().toLowerCase(),
    resposta,
  })
}

export async function forgotReset(
  resetToken: string,
  newPassword: string,
  confirmPassword: string,
): Promise<void> {
  await invokeEdgeFunction<{ ok: boolean }>('forgot-reset', {
    resetToken,
    newPassword,
    confirmPassword,
  })
}

/* ---------- Logout e Exclusão de conta (§6 e §9) ---------- */

export async function signOutCurrentUser(): Promise<void> {
  const client = requireSupabase('auth.signOut')
  await client.auth.signOut()
  clearSessionMetadata()
}

export async function deleteCurrentAccount(): Promise<void> {
  await invokeEdgeFunction<{ ok: boolean }>('delete-account', {})
  try {
    const client = requireSupabase('auth.signOut')
    await client.auth.signOut()
  } catch {
    // Usuário já foi removido no servidor
  }
  clearSessionMetadata()
  clearPendingEmail()
}
