import { parseNumericToCents } from '../../engine/precision'
import type { Database, Json } from '../db.types'
import { normalizeSupabaseError } from '../errors'
import { fetchAllPages, parseDecimalNumber, requireSupabase } from './helpers'

export interface SnapshotDomain {
  readonly id: string
  readonly usuarioId: string
  readonly nomeArquivo: string
  readonly carregadoEm: string
  readonly origem: string
  readonly qtdLinhas: number
  readonly qtdLinhasIgnoradas: number
  readonly totalAcoesCents: number
  readonly totalFiisCents: number
  readonly totalRendaFixaCents: number
  readonly totalTesouroCents: number
  readonly totalPatrimonioCents: number
}

export interface PosicaoConsolidadaDomain {
  readonly id: string
  readonly usuarioId: string
  readonly classeOrigem: 'ACAO' | 'FII' | 'RENDA_FIXA' | 'TESOURO'
  readonly codigo: string
  readonly produto: string
  readonly instituicao: string
  readonly quantidade: number
  readonly precoReferencia: number
  readonly valorAtualCents: number
  readonly vencimento: string | null
  readonly indexador: string | null
  readonly snapshotId: string | null
}

export interface PositionStatusResult {
  readonly acoes: number
  readonly fiis: number
  readonly renda_fixa: number
  readonly tesouro: number
  readonly total_posicao: number
  readonly transacoes: number
  readonly snapshots: number
  readonly ultimo_snapshot_em: string | null
}

export interface ClearDataResult {
  readonly scope: 'position' | 'transactions' | 'all'
  readonly deleted_position_rows: number
  readonly deleted_transaction_rows: number
}

export interface ReplacePositionSnapPayload {
  readonly nome: string
  readonly origem?: string
  readonly linhas: number
  readonly ignoradas: number
  readonly total_acoes: number
  readonly total_fiis: number
  readonly total_rf: number
  readonly total_td: number
  readonly total_pt: number
}

export async function replacePositionAtomic(
  snap: ReplacePositionSnapPayload,
  acoes: readonly Omit<
    Database['public']['Tables']['tb_posicao_acoes']['Insert'],
    'col_id' | 'col_usuario_id' | 'col_snapshot_id'
  >[],
  fiis: readonly Omit<
    Database['public']['Tables']['tb_posicao_fiis']['Insert'],
    'col_id' | 'col_usuario_id' | 'col_snapshot_id'
  >[],
  rf: readonly Omit<
    Database['public']['Tables']['tb_posicao_renda_fixa']['Insert'],
    'col_id' | 'col_usuario_id' | 'col_snapshot_id'
  >[],
  td: readonly Omit<
    Database['public']['Tables']['tb_posicao_tesouro']['Insert'],
    'col_id' | 'col_usuario_id' | 'col_snapshot_id'
  >[],
): Promise<string> {
  const consulta = 'rpc.fn_replace_position'
  const client = requireSupabase(consulta)

  const { data, error } = await client.rpc('fn_replace_position', {
    p_snap: snap as unknown as Json,
    p_acoes: acoes as unknown as Json,
    p_fiis: fiis as unknown as Json,
    p_rf: rf as unknown as Json,
    p_td: td as unknown as Json,
  })

  if (error) throw normalizeSupabaseError(consulta, error)
  return data
}

export async function getPositionStatus(): Promise<PositionStatusResult> {
  const consulta = 'rpc.fn_position_status'
  const client = requireSupabase(consulta)

  const { data, error } = await client.rpc('fn_position_status')
  if (error) throw normalizeSupabaseError(consulta, error)
  return data as unknown as PositionStatusResult
}

export async function clearUserData(
  scope: 'position' | 'transactions' | 'all',
): Promise<ClearDataResult> {
  const consulta = 'rpc.fn_clear_data'
  const client = requireSupabase(consulta)

  const { data, error } = await client.rpc('fn_clear_data', { p_scope: scope })
  if (error) throw normalizeSupabaseError(consulta, error)
  return data as unknown as ClearDataResult
}

export async function listSnapshots(): Promise<SnapshotDomain[]> {
  const consulta = 'tb_snapshots.select'
  const client = requireSupabase(consulta)

  const rows = await fetchAllPages(consulta, (from, to) =>
    client
      .from('tb_snapshots')
      .select('*')
      .order('col_carregado_em', { ascending: false })
      .range(from, to),
  )

  return rows.map((r) => ({
    id: r.col_id,
    usuarioId: r.col_usuario_id,
    nomeArquivo: r.col_nome_arquivo,
    carregadoEm: r.col_carregado_em,
    origem: r.col_origem,
    qtdLinhas: r.col_qtd_linhas,
    qtdLinhasIgnoradas: r.col_qtd_linhas_ignoradas,
    totalAcoesCents: parseNumericToCents(r.col_total_acoes),
    totalFiisCents: parseNumericToCents(r.col_total_fiis),
    totalRendaFixaCents: parseNumericToCents(r.col_total_renda_fixa),
    totalTesouroCents: parseNumericToCents(r.col_total_tesouro),
    totalPatrimonioCents: parseNumericToCents(r.col_total_patrimonio),
  }))
}

export async function listPosicaoConsolidada(): Promise<PosicaoConsolidadaDomain[]> {
  const consulta = 'vw_posicao_consolidada.select'
  const client = requireSupabase(consulta)

  const rows = await fetchAllPages(consulta, (from, to) =>
    client.from('vw_posicao_consolidada').select('*').range(from, to),
  )

  return rows.map((r) => ({
    id: r.col_id,
    usuarioId: r.col_usuario_id,
    classeOrigem: r.col_classe_origem,
    codigo: r.col_codigo,
    produto: r.col_produto,
    instituicao: r.col_instituicao,
    quantidade: parseDecimalNumber(r.col_quantidade),
    precoReferencia: parseDecimalNumber(r.col_preco_referencia),
    valorAtualCents: parseNumericToCents(r.col_valor_atual),
    vencimento: r.col_vencimento,
    indexador: r.col_indexador,
    snapshotId: r.col_snapshot_id,
  }))
}

export async function listPosicaoAcoes() {
  const consulta = 'tb_posicao_acoes.select'
  const client = requireSupabase(consulta)
  const rows = await fetchAllPages(consulta, (from, to) =>
    client.from('tb_posicao_acoes').select('*').range(from, to),
  )
  return rows.map((r) => ({
    id: r.col_id,
    produto: r.col_produto,
    instituicao: r.col_instituicao,
    conta: r.col_conta,
    codigoNegociacao: r.col_codigo_negociacao,
    tipo: r.col_tipo,
    quantidade: parseDecimalNumber(r.col_quantidade),
    quantidadeDisponivel: parseDecimalNumber(r.col_quantidade_disponivel),
    quantidadeIndisponivel: parseDecimalNumber(r.col_quantidade_indisponivel),
    precoFechamento: parseDecimalNumber(r.col_preco_fechamento),
    valorAtualizadoCents: parseNumericToCents(r.col_valor_atualizado),
  }))
}

export async function listPosicaoFiis() {
  const consulta = 'tb_posicao_fiis.select'
  const client = requireSupabase(consulta)
  const rows = await fetchAllPages(consulta, (from, to) =>
    client.from('tb_posicao_fiis').select('*').range(from, to),
  )
  return rows.map((r) => ({
    id: r.col_id,
    produto: r.col_produto,
    instituicao: r.col_instituicao,
    conta: r.col_conta,
    codigoNegociacao: r.col_codigo_negociacao,
    tipo: r.col_tipo,
    quantidade: parseDecimalNumber(r.col_quantidade),
    quantidadeDisponivel: parseDecimalNumber(r.col_quantidade_disponivel),
    quantidadeIndisponivel: parseDecimalNumber(r.col_quantidade_indisponivel),
    precoFechamento: parseDecimalNumber(r.col_preco_fechamento),
    valorAtualizadoCents: parseNumericToCents(r.col_valor_atualizado),
  }))
}

export async function listPosicaoRendaFixa() {
  const consulta = 'tb_posicao_renda_fixa.select'
  const client = requireSupabase(consulta)
  const rows = await fetchAllPages(consulta, (from, to) =>
    client.from('tb_posicao_renda_fixa').select('*').range(from, to),
  )
  return rows.map((r) => ({
    id: r.col_id,
    produto: r.col_produto,
    instituicao: r.col_instituicao,
    emissor: r.col_emissor,
    codigo: r.col_codigo,
    indexador: r.col_indexador,
    dataEmissao: r.col_data_emissao,
    vencimento: r.col_vencimento,
    quantidade: parseDecimalNumber(r.col_quantidade),
    quantidadeDisponivel: parseDecimalNumber(r.col_quantidade_disponivel),
    quantidadeIndisponivel: parseDecimalNumber(r.col_quantidade_indisponivel),
    precoMtm: r.col_preco_mtm !== null ? parseDecimalNumber(r.col_preco_mtm) : null,
    valorMtmCents: r.col_valor_mtm !== null ? parseNumericToCents(r.col_valor_mtm) : null,
    precoCurva: r.col_preco_curva !== null ? parseDecimalNumber(r.col_preco_curva) : null,
    valorCurvaCents: r.col_valor_curva !== null ? parseNumericToCents(r.col_valor_curva) : null,
    precoFechamento:
      r.col_preco_fechamento !== null ? parseDecimalNumber(r.col_preco_fechamento) : null,
    valorFechamentoCents:
      r.col_valor_fechamento !== null ? parseNumericToCents(r.col_valor_fechamento) : null,
    fonteValor: (r.col_fonte_valor as 'MTM' | 'CURVA' | 'FECHAMENTO') || 'FECHAMENTO',
    valorUtilizadoCents: parseNumericToCents(r.col_valor_utilizado),
  }))
}

export async function listPosicaoTesouro() {
  const consulta = 'tb_posicao_tesouro.select'
  const client = requireSupabase(consulta)
  const rows = await fetchAllPages(consulta, (from, to) =>
    client.from('tb_posicao_tesouro').select('*').range(from, to),
  )
  return rows.map((r) => ({
    id: r.col_id,
    produto: r.col_produto,
    instituicao: r.col_instituicao,
    codigoIsin: r.col_codigo_isin,
    indexador: r.col_indexador,
    vencimento: r.col_vencimento,
    quantidade: parseDecimalNumber(r.col_quantidade),
    quantidadeDisponivel: parseDecimalNumber(r.col_quantidade_disponivel),
    quantidadeIndisponivel: parseDecimalNumber(r.col_quantidade_indisponivel),
    valorAplicadoCents: parseNumericToCents(r.col_valor_aplicado),
    valorBrutoCents: parseNumericToCents(r.col_valor_bruto),
    valorLiquidoCents: parseNumericToCents(r.col_valor_liquido),
    valorAtualizadoCents: parseNumericToCents(r.col_valor_atualizado),
  }))
}

export async function deleteSnapshotById(snapshotId: string): Promise<void> {
  const consulta = 'tb_snapshots.delete'
  const client = requireSupabase(consulta)
  const { error } = await client.from('tb_snapshots').delete().eq('col_id', snapshotId)
  if (error) throw normalizeSupabaseError(consulta, error)
}

export async function updatePosicaoAcaoById(
  id: string,
  patch: Database['public']['Tables']['tb_posicao_acoes']['Update'],
): Promise<void> {
  const consulta = 'tb_posicao_acoes.update'
  const client = requireSupabase(consulta)
  const { error } = await client.from('tb_posicao_acoes').update(patch).eq('col_id', id)
  if (error) throw normalizeSupabaseError(consulta, error)
}

export async function updatePosicaoFiiById(
  id: string,
  patch: Database['public']['Tables']['tb_posicao_fiis']['Update'],
): Promise<void> {
  const consulta = 'tb_posicao_fiis.update'
  const client = requireSupabase(consulta)
  const { error } = await client.from('tb_posicao_fiis').update(patch).eq('col_id', id)
  if (error) throw normalizeSupabaseError(consulta, error)
}

export async function updatePosicaoRendaFixaById(
  id: string,
  patch: Database['public']['Tables']['tb_posicao_renda_fixa']['Update'],
): Promise<void> {
  const consulta = 'tb_posicao_renda_fixa.update'
  const client = requireSupabase(consulta)
  const { error } = await client.from('tb_posicao_renda_fixa').update(patch).eq('col_id', id)
  if (error) throw normalizeSupabaseError(consulta, error)
}

export async function updatePosicaoTesouroById(
  id: string,
  patch: Database['public']['Tables']['tb_posicao_tesouro']['Update'],
): Promise<void> {
  const consulta = 'tb_posicao_tesouro.update'
  const client = requireSupabase(consulta)
  const { error } = await client.from('tb_posicao_tesouro').update(patch).eq('col_id', id)
  if (error) throw normalizeSupabaseError(consulta, error)
}
