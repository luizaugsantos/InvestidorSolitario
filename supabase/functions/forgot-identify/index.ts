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
    const body = (await req.json()) as { email?: string; telefone?: string }
    const email = String(body.email ?? '').trim().toLowerCase()
    const telefone = String(body.telefone ?? '').replace(/\D+/g, '')

    if (!email || telefone.length < 10 || telefone.length > 11) {
      return jsonResponse(
        { code: 'invalid_credentials', error: 'Não foi possível validar os dados informados.' },
        400,
      )
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data, error } = await admin
      .from('tb_usuarios')
      .select('col_id, col_pergunta, col_telefone, col_bloqueado_ate')
      .ilike('col_email', email)
      .maybeSingle()

    if (error || !data) {
      return jsonResponse(
        { code: 'identify_failed', error: 'Não foi possível validar os dados informados.' },
        400,
      )
    }

    if (data.col_bloqueado_ate && new Date(data.col_bloqueado_ate).getTime() > Date.now()) {
      return jsonResponse(
        {
          code: 'account_temporarily_locked',
          error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
        },
        429,
      )
    }

    const storedPhone = String(data.col_telefone ?? '').replace(/\D+/g, '')
    if (!storedPhone || storedPhone !== telefone || !data.col_pergunta) {
      return jsonResponse(
        { code: 'identify_failed', error: 'Não foi possível validar os dados informados.' },
        400,
      )
    }

    // Retorna o texto exato da pergunta do usuário (nunca traduzir)
    return jsonResponse({ pergunta: data.col_pergunta })
  } catch (err) {
    return jsonResponse(
      {
        code: 'internal_error',
        error: err instanceof Error ? err.message : 'Erro interno ao identificar conta.',
      },
      500,
    )
  }
})
