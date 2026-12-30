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

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ code: 'method_not_allowed', error: 'Método não permitido.' }, 405)
  }

  try {
    const body = (await req.json()) as { action?: 'check' | 'fail' | 'reset'; email?: string }
    const email = String(body.email ?? '').trim().toLowerCase()
    const action = body.action ?? 'check'

    if (!email) {
      return jsonResponse({ blocked: false, remainingSeconds: 0, attempts: 0 })
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data } = await admin
      .from('tb_usuarios')
      .select('col_id, col_tentativas_falhas, col_bloqueado_ate')
      .ilike('col_email', email)
      .maybeSingle()

    if (!data) {
      return jsonResponse({ blocked: false, remainingSeconds: 0, attempts: 0 })
    }

    const nowMs = Date.now()
    const blockedUntilMs = data.col_bloqueado_ate
      ? new Date(data.col_bloqueado_ate).getTime()
      : 0

    if (action === 'check') {
      if (blockedUntilMs > nowMs) {
        return jsonResponse({
          blocked: true,
          remainingSeconds: Math.ceil((blockedUntilMs - nowMs) / 1000),
          attempts: data.col_tentativas_falhas ?? 5,
        })
      }
      return jsonResponse({
        blocked: false,
        remainingSeconds: 0,
        attempts: data.col_tentativas_falhas ?? 0,
      })
    }

    if (action === 'reset') {
      await admin
        .from('tb_usuarios')
        .update({ col_tentativas_falhas: 0, col_bloqueado_ate: null })
        .eq('col_id', data.col_id)
      return jsonResponse({ blocked: false, remainingSeconds: 0, attempts: 0 })
    }

    // action === 'fail'
    const baseAttempts = blockedUntilMs > 0 && blockedUntilMs <= nowMs ? 0 : (data.col_tentativas_falhas ?? 0)
    const nextAttempts = baseAttempts + 1
    const shouldBlock = nextAttempts >= 5
    const nextBlockedUntil = shouldBlock ? new Date(nowMs + 5 * 60 * 1000).toISOString() : null

    await admin
      .from('tb_usuarios')
      .update({
        col_tentativas_falhas: nextAttempts,
        col_bloqueado_ate: nextBlockedUntil,
      })
      .eq('col_id', data.col_id)

    return jsonResponse({
      blocked: shouldBlock,
      remainingSeconds: shouldBlock ? 300 : 0,
      attempts: nextAttempts,
    })
  } catch (err) {
    return jsonResponse(
      {
        code: 'internal_error',
        error: err instanceof Error ? err.message : 'Erro no controle de tentativas.',
      },
      500,
    )
  }
})
