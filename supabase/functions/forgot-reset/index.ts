import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS })
}

function toBase64Url(input: Uint8Array): string {
  let str = ''
  for (const b of input) str += String.fromCharCode(b)
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(b64url: string): string {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4)
  return atob(b64)
}

async function verifyResetToken(
  token: string,
  secret: string,
): Promise<{ sub: string; email: string; exp: number } | null> {
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [payloadB64, sigB64] = parts

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const expectedSig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64))
  if (toBase64Url(new Uint8Array(expectedSig)) !== sigB64) return null

  const payload = JSON.parse(fromBase64Url(payloadB64)) as {
    sub: string
    email: string
    exp: number
  }
  if (!payload.sub || !payload.exp || payload.exp < Date.now()) return null
  return payload
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function isStrongPassword(pwd: string): boolean {
  return pwd.length >= 8 && /[A-Za-z]/.test(pwd) && /\d/.test(pwd)
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ code: 'method_not_allowed', error: 'Método não permitido.' }, 405)
  }

  try {
    const body = (await req.json()) as {
      resetToken?: string
      newPassword?: string
      confirmPassword?: string
    }
    const resetToken = String(body.resetToken ?? '')
    const newPassword = String(body.newPassword ?? '')
    const confirmPassword = String(body.confirmPassword ?? '')

    if (!resetToken) {
      return jsonResponse({ code: 'invalid_token', error: 'Token de recuperação inválido.' }, 401)
    }
    if (newPassword !== confirmPassword) {
      return jsonResponse(
        { code: 'password_mismatch', error: 'As senhas informadas não coincidem.' },
        400,
      )
    }
    if (!isStrongPassword(newPassword)) {
      return jsonResponse(
        {
          code: 'weak_password',
          error: 'A senha deve ter no mínimo 8 caracteres com pelo menos uma letra e um número.',
        },
        400,
      )
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const payload = await verifyResetToken(resetToken, serviceKey)
    if (!payload) {
      return jsonResponse(
        { code: 'token_expired', error: 'Token expirado ou inválido. Reinicie a recuperação.' },
        401,
      )
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // Verifica reutilização das 3 últimas senhas (§7)
    const passwordHash = await sha256Hex(`${payload.sub}:${newPassword}`)
    const { data: history } = await admin
      .from('tb_senhas_historico')
      .select('col_senha_hash')
      .eq('col_usuario_id', payload.sub)
      .order('col_criado_em', { ascending: false })
      .limit(3)

    if ((history ?? []).some((row) => row.col_senha_hash === passwordHash)) {
      return jsonResponse(
        {
          code: 'password_reused',
          error: 'Você não pode reutilizar nenhuma das 3 últimas senhas.',
        },
        400,
      )
    }

    // Atualiza senha sem alterar status de confirmação de e-mail
    const { error: updateErr } = await admin.auth.admin.updateUserById(payload.sub, {
      password: newPassword,
    })
    if (updateErr) {
      return jsonResponse(
        { code: updateErr.code ?? 'update_password_failed', error: updateErr.message },
        400,
      )
    }

    await admin.from('tb_senhas_historico').insert({
      col_usuario_id: payload.sub,
      col_senha_hash: passwordHash,
    })

    // Invalida todas as sessões registradas
    await admin
      .from('tb_sessoes')
      .update({ col_revogada_em: new Date().toISOString() })
      .eq('col_usuario_id', payload.sub)
      .is('col_revogada_em', null)

    return jsonResponse({ ok: true })
  } catch (err) {
    return jsonResponse(
      {
        code: 'internal_error',
        error: err instanceof Error ? err.message : 'Erro interno ao redefinir senha.',
      },
      500,
    )
  }
})
