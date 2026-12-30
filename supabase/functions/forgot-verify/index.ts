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

function normalizeKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .trim()
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function toBase64Url(input: Uint8Array): string {
  let str = ''
  for (const b of input) str += String.fromCharCode(b)
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function signResetToken(
  payload: { sub: string; email: string; exp: number },
  secret: string,
): Promise<string> {
  const payloadStr = JSON.stringify(payload)
  const payloadB64 = toBase64Url(new TextEncoder().encode(payloadStr))
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64))
  return `${payloadB64}.${toBase64Url(new Uint8Array(sig))}`
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ code: 'method_not_allowed', error: 'Método não permitido.' }, 405)
  }

  try {
    const body = (await req.json()) as { email?: string; resposta?: string }
    const email = String(body.email ?? '').trim().toLowerCase()
    const resposta = String(body.resposta ?? '').trim()

    if (!email || resposta.length < 3) {
      return jsonResponse({ code: 'invalid_security_answer', error: 'Resposta incorreta.' }, 401)
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data, error } = await admin
      .from('tb_usuarios')
      .select('col_id, col_email, col_resposta_hash, col_tentativas_falhas, col_bloqueado_ate')
      .ilike('col_email', email)
      .maybeSingle()

    if (error || !data) {
      return jsonResponse({ code: 'invalid_security_answer', error: 'Resposta incorreta.' }, 401)
    }

    if (data.col_bloqueado_ate && new Date(data.col_bloqueado_ate).getTime() > Date.now()) {
      return jsonResponse(
        {
          code: 'account_temporarily_locked',
          error: 'Muitas tentativas. Aguarde 5 minutos e tente novamente.',
        },
        429,
      )
    }

    const expectedHash = await sha256Hex(normalizeKey(data.col_email) + normalizeKey(resposta))
    if (!data.col_resposta_hash || expectedHash !== data.col_resposta_hash) {
      const nextAttempts = (data.col_tentativas_falhas ?? 0) + 1
      const lockedUntil =
        nextAttempts >= 5 ? new Date(Date.now() + 5 * 60 * 1000).toISOString() : null
      await admin
        .from('tb_usuarios')
        .update({ col_tentativas_falhas: nextAttempts, col_bloqueado_ate: lockedUntil })
        .eq('col_id', data.col_id)

      return jsonResponse({ code: 'invalid_security_answer', error: 'Resposta incorreta.' }, 401)
    }

    await admin
      .from('tb_usuarios')
      .update({ col_tentativas_falhas: 0, col_bloqueado_ate: null })
      .eq('col_id', data.col_id)

    const resetToken = await signResetToken(
      {
        sub: data.col_id,
        email: data.col_email,
        exp: Date.now() + 10 * 60 * 1000, // 10 minutos
      },
      serviceKey,
    )

    return jsonResponse({ resetToken })
  } catch (err) {
    return jsonResponse(
      {
        code: 'internal_error',
        error: err instanceof Error ? err.message : 'Erro interno ao verificar resposta.',
      },
      500,
    )
  }
})
