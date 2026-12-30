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

const DEMO_EMAIL = 'demo@b3.app'
const DEMO_PASSWORD = 'demo123'
const DEMO_PHONE = '11988887777'
const DEMO_QUESTION = 'Primeiro animal de estimação'
const DEMO_ANSWER = 'thor'

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ code: 'method_not_allowed', error: 'Método não permitido.' }, 405)
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const respostaHash = await sha256Hex(normalizeKey(DEMO_EMAIL) + normalizeKey(DEMO_ANSWER))

    // Verifica se conta demo já existe
    const { data: existingProfile } = await admin
      .from('tb_usuarios')
      .select('col_id')
      .ilike('col_email', DEMO_EMAIL)
      .maybeSingle()

    let demoUserId = existingProfile?.col_id ?? ''

    if (!demoUserId) {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: DEMO_EMAIL,
        password: DEMO_PASSWORD,
        email_confirm: true,
        user_metadata: {
          nome: 'Investidor Demo',
          telefone: DEMO_PHONE,
          pergunta: DEMO_QUESTION,
          resposta_hash: respostaHash,
        },
      })

      if (createErr) {
        // Caso já exista em auth.users sem linha em tb_usuarios
        const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 })
        const found = listed?.users.find(
          (u) => (u.email ?? '').toLowerCase() === DEMO_EMAIL,
        )
        if (!found) {
          return jsonResponse(
            { code: createErr.code ?? 'seed_demo_failed', error: createErr.message },
            500,
          )
        }
        demoUserId = found.id
      } else if (created.user) {
        demoUserId = created.user.id
      }
    }

    // Garante perfil consistente e verificado
    await admin.from('tb_usuarios').upsert(
      {
        col_id: demoUserId,
        col_nome: 'Investidor Demo',
        col_email: DEMO_EMAIL,
        col_telefone: DEMO_PHONE,
        col_pergunta: DEMO_QUESTION,
        col_resposta_hash: respostaHash,
        col_verificado_em: new Date().toISOString(),
        col_tentativas_falhas: 0,
        col_bloqueado_ate: null,
      },
      { onConflict: 'col_id' },
    )

    // Garante carga inicial de posição + snapshot + transações/proventos se vazia
    const { count: snapCount } = await admin
      .from('tb_snapshots')
      .select('col_id', { count: 'exact', head: true })
      .eq('col_usuario_id', demoUserId)

    if ((snapCount ?? 0) === 0) {
      // Snapshot histórico anterior
      const { data: histSnap } = await admin
        .from('tb_snapshots')
        .insert({
          col_usuario_id: demoUserId,
          col_nome_arquivo: 'posicao_demo_2025_11.xlsx',
          col_carregado_em: '2025-11-30T18:00:00Z',
          col_origem: 'demo',
          col_qtd_linhas: 4,
          col_qtd_linhas_ignoradas: 0,
          col_total_acoes: 11200.0,
          col_total_fiis: 9800.0,
          col_total_renda_fixa: 15000.0,
          col_total_tesouro: 10500.0,
          col_total_patrimonio: 46500.0,
        })
        .select('col_id')
        .single()

      if (histSnap) {
        await admin.from('tb_snapshot_acoes').insert({
          col_usuario_id: demoUserId,
          col_produto: 'ITUB4 - ITAU UNIBANCO HOLDING S.A.',
          col_instituicao: 'XP INVESTIMENTOS',
          col_codigo_negociacao: 'ITUB4',
          col_quantidade: 320,
          col_quantidade_disponivel: 320,
          col_quantidade_indisponivel: 0,
          col_preco_fechamento: 35.0,
          col_valor_atualizado: 11200.0,
          col_snapshot_id: histSnap.col_id,
        })
      }

      // Snapshot atual + 4 classes de posição
      const { data: currentSnap } = await admin
        .from('tb_snapshots')
        .insert({
          col_usuario_id: demoUserId,
          col_nome_arquivo: 'posicao_demo_atual.xlsx',
          col_origem: 'demo',
          col_qtd_linhas: 4,
          col_qtd_linhas_ignoradas: 0,
          col_total_acoes: 12000.0,
          col_total_fiis: 10200.0,
          col_total_renda_fixa: 15450.0,
          col_total_tesouro: 11050.0,
          col_total_patrimonio: 48700.0,
        })
        .select('col_id')
        .single()

      if (currentSnap) {
        const sid = currentSnap.col_id
        await admin.from('tb_posicao_acoes').insert({
          col_usuario_id: demoUserId,
          col_produto: 'ITUB4 - ITAU UNIBANCO HOLDING S.A.',
          col_instituicao: 'XP INVESTIMENTOS',
          col_codigo_negociacao: 'ITUB4',
          col_quantidade: 320,
          col_quantidade_disponivel: 320,
          col_quantidade_indisponivel: 0,
          col_preco_fechamento: 37.5,
          col_valor_atualizado: 12000.0,
          col_snapshot_id: sid,
        })
        await admin.from('tb_posicao_fiis').insert({
          col_usuario_id: demoUserId,
          col_produto: 'HGLG11 - CSHG LOGISTICA FII',
          col_instituicao: 'XP INVESTIMENTOS',
          col_codigo_negociacao: 'HGLG11',
          col_tipo: 'Cotas',
          col_quantidade: 60,
          col_quantidade_disponivel: 60,
          col_quantidade_indisponivel: 0,
          col_preco_fechamento: 170.0,
          col_valor_atualizado: 10200.0,
          col_snapshot_id: sid,
        })
        await admin.from('tb_posicao_renda_fixa').insert({
          col_usuario_id: demoUserId,
          col_produto: 'CDB BANCO INTER 105% CDI',
          col_instituicao: 'BTG PACTUAL',
          col_emissor: 'BANCO INTER',
          col_codigo: 'CDB-DEMO-01',
          col_indexador: 'CDI',
          col_vencimento: '2028-06-15',
          col_quantidade: 15,
          col_quantidade_disponivel: 15,
          col_quantidade_indisponivel: 0,
          col_preco_fechamento: 1030.0,
          col_valor_fechamento: 15450.0,
          col_fonte_valor: 'FECHAMENTO',
          col_valor_utilizado: 15450.0,
          col_snapshot_id: sid,
        })
        await admin.from('tb_posicao_tesouro').insert({
          col_usuario_id: demoUserId,
          col_produto: 'Tesouro Selic 2029',
          col_instituicao: 'NUINVEST',
          col_indexador: 'SELIC',
          col_vencimento: '2029-03-01',
          col_quantidade: 0.75,
          col_quantidade_disponivel: 0.75,
          col_quantidade_indisponivel: 0,
          col_valor_aplicado: 10000.0,
          col_valor_bruto: 11250.0,
          col_valor_liquido: 11050.0,
          col_valor_atualizado: 11050.0,
          col_snapshot_id: sid,
        })
      }

      // Transações e proventos de exemplo
      const demoTxs = [
        {
          entrada: 'Credito',
          data: '2025-10-10',
          mov: 'Transferência - Liquidação',
          produto: 'ITUB4 - ITAU UNIBANCO HOLDING S.A.',
          inst: 'XP INVESTIMENTOS',
          ticker: 'ITUB4',
          qtd: 320,
          preco: 33.0,
          valor: 10560.0,
          categoria: 'Compra',
        },
        {
          entrada: 'Credito',
          data: '2025-11-14',
          mov: 'Rendimento',
          produto: 'HGLG11 - CSHG LOGISTICA FII',
          inst: 'XP INVESTIMENTOS',
          ticker: 'HGLG11',
          qtd: 60,
          preco: 1.1,
          valor: 66.0,
          categoria: 'Provento',
        },
        {
          entrada: 'Credito',
          data: '2025-12-15',
          mov: 'Dividendo',
          produto: 'ITUB4 - ITAU UNIBANCO HOLDING S.A.',
          inst: 'XP INVESTIMENTOS',
          ticker: 'ITUB4',
          qtd: 320,
          preco: 0.45,
          valor: 144.0,
          categoria: 'Provento',
        },
      ]

      const txRows = await Promise.all(
        demoTxs.map(async (tx) => {
          const d = tx.data.split('-')
          const key = [
            normalizeKey(tx.entrada),
            `${d[2]}${d[1]}${d[0]}`,
            normalizeKey(tx.mov),
            normalizeKey(tx.produto),
            normalizeKey(tx.inst),
          ].join('|')
          return {
            col_usuario_id: demoUserId,
            col_entrada_saida: tx.entrada,
            col_data: tx.data,
            col_movimentacao: tx.mov,
            col_produto: tx.produto,
            col_instituicao: tx.inst,
            col_codigo_negociacao: tx.ticker,
            col_ticker: tx.ticker,
            col_quantidade: tx.qtd,
            col_preco: tx.preco,
            col_valor: tx.valor,
            col_chave_normalizada: key,
            col_chave_hash: await sha256Hex(key),
            col_categoria: tx.categoria,
            col_pendente: false,
            col_arquivo_origem: 'movimentacao_demo.xlsx',
          }
        }),
      )

      await admin
        .from('tb_transacoes')
        .upsert(txRows, { onConflict: 'col_usuario_id,col_chave_hash' })
    }

    return jsonResponse({ ok: true, email: DEMO_EMAIL })
  } catch (err) {
    return jsonResponse(
      {
        code: 'internal_error',
        error: err instanceof Error ? err.message : 'Erro ao preparar conta demo.',
      },
      500,
    )
  }
})
