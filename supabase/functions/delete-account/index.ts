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
    const authHeader = req.headers.get('Authorization') ?? ''
    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim()
    if (!jwt) {
      return jsonResponse({ code: 'not_authenticated', error: 'Sessão não autenticada.' }, 401)
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data: userData, error: userErr } = await admin.auth.getUser(jwt)
    if (userErr || !userData.user) {
      return jsonResponse({ code: 'invalid_session', error: 'Sessão inválida ou expirada.' }, 401)
    }

    const userId = userData.user.id

    // Revoga sessões e exclui o usuário em auth.users (cascade apaga todas as tb_*)
    await admin
      .from('tb_sessoes')
      .update({ col_revogada_em: new Date().toISOString() })
      .eq('col_usuario_id', userId)

    const { error: deleteErr } = await admin.auth.admin.deleteUser(userId)
    if (deleteErr) {
      return jsonResponse(
        { code: deleteErr.code ?? 'delete_account_failed', error: deleteErr.message },
        500,
      )
    }

    return jsonResponse({ ok: true })
  } catch (err) {
    return jsonResponse(
      {
        code: 'internal_error',
        error: err instanceof Error ? err.message : 'Erro interno ao excluir conta.',
      },
      500,
    )
  }
})
