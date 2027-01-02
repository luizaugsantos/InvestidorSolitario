import { parseNumericToCents } from '../../engine/precision'
import type { Database } from '../db.types'
import { normalizeSupabaseError } from '../errors'
import { chunkArray, fetchAllPages, parseDecimalNumber, requireSupabase } from './helpers'

export type TransacaoInsert = Database['public']['Tables']['tb_transacoes']['Insert']

export interface TransacaoDomain {
  readonly id: string
  readonly usuarioId: string
  readonly entradaSaida: string
  readonly data: string
  readonly movimentacao: string
  readonly produto: string
  readonly instituicao: string
  readonly codigoNegociacao: string | null
  readonly quantidade: number
  readonly preco: number
  readonly valorCents: number
  readonly chaveNormalizada: string
  readonly chaveHash: string
  readonly ticker: string | null
  readonly deparaMovimentacaoId: string | null
  readonly categoria: string | null
  readonly afetaCaixa: string | null
  readonly afetaQtde: number | null
  readonly afetaPm: boolean | null
  readonly afetaIr: string | null
  readonly fator: number | null
  readonly pendente: boolean
  readonly arquivoOrigem: string | null
}

export interface ProventoDomain {
  readonly id: string
  readonly usuarioId: string
  readonly data: string
  readonly movimentacao: string
  readonly produto: string
  readonly instituicao: string
  readonly codigoNegociacao: string | null
  readonly ticker: string | null
  readonly quantidade: number
  readonly preco: number
  readonly valorCents: number
  readonly categoria: string | null
  readonly arquivoOrigem: string | null
}

export interface PendenciaDomain {
  readonly id: string
  readonly usuarioId: string
  readonly data: string
  readonly entradaSaida: string
  readonly movimentacao: string
  readonly produto: string
  readonly instituicao: string
  readonly codigoNegociacao: string | null
  readonly ticker: string | null
  readonly valorCents: number
  readonly categoria: string | null
  readonly deparaMovimentacaoId: string | null
  readonly arquivoOrigem: string | null
}

export async function listTransacoes(): Promise<TransacaoDomain[]> {
  const consulta = 'tb_transacoes.select'
  const client = requireSupabase(consulta)

  const rows = await fetchAllPages(consulta, (from, to) =>
    client
      .from('tb_transacoes')
      .select('*')
      .order('col_data', { ascending: true })
      .range(from, to),
  )

  return rows.map((r) => ({
    id: r.col_id,
    usuarioId: r.col_usuario_id,
    entradaSaida: r.col_entrada_saida,
    data: r.col_data,
    movimentacao: r.col_movimentacao,
    produto: r.col_produto,
    instituicao: r.col_instituicao,
    codigoNegociacao: r.col_codigo_negociacao,
    quantidade: parseDecimalNumber(r.col_quantidade),
    preco: parseDecimalNumber(r.col_preco),
    valorCents: parseNumericToCents(r.col_valor),
    chaveNormalizada: r.col_chave_normalizada,
    chaveHash: r.col_chave_hash,
    ticker: r.col_ticker,
    deparaMovimentacaoId: r.col_depara_movimentacao_id,
    categoria: r.col_categoria,
    afetaCaixa: r.col_afeta_caixa,
    afetaQtde: r.col_afeta_qtde,
    afetaPm: r.col_afeta_pm,
    afetaIr: r.col_afeta_ir,
    fator: r.col_fator !== null ? parseDecimalNumber(r.col_fator) : null,
    pendente: r.col_pendente,
    arquivoOrigem: r.col_arquivo_origem,
  }))
}

/**
 * Upsert de transações por `(col_usuario_id, col_chave_hash)` em lotes de 500 (§6 e §10).
 * Deduplica por `col_chave_hash` (última ocorrência vence) para evitar erro do Postgres
 * "ON CONFLICT DO UPDATE command cannot affect row a second time" em arquivos múltiplos ou linhas repetidas.
 */
export async function upsertTransacoes(rows: readonly TransacaoInsert[]): Promise<number> {
  if (rows.length === 0) return 0
  const consulta = 'tb_transacoes.upsert'
  const client = requireSupabase(consulta)

  const dedupedMap = new Map<string, TransacaoInsert>()
  for (const row of rows) {
    dedupedMap.set(row.col_chave_hash, row)
  }
  const dedupedRows = Array.from(dedupedMap.values())

  let processed = 0
  for (const batch of chunkArray(dedupedRows, 500)) {
    const { error } = await client.from('tb_transacoes').upsert(batch, {
      onConflict: 'col_usuario_id,col_chave_hash',
    })
    if (error) throw normalizeSupabaseError(consulta, error)
    processed += batch.length
  }

  return processed
}

// Lote de 80 hashes SHA-256 (~5 KB na query string GET) para nunca exceder limite HTTP 414/400
const HASH_LOOKUP_BATCH_SIZE = 80

export async function findExistingTransactionHashes(
  hashes: readonly string[],
): Promise<Set<string>> {
  const existing = new Set<string>()
  if (hashes.length === 0) return existing
  const consulta = 'tb_transacoes.select_hashes'
  const client = requireSupabase(consulta)

  const uniqueHashes = Array.from(new Set(hashes))
  for (const batch of chunkArray(uniqueHashes, HASH_LOOKUP_BATCH_SIZE)) {
    const { data, error } = await client
      .from('tb_transacoes')
      .select('col_chave_hash')
      .in('col_chave_hash', batch)
    if (error) throw normalizeSupabaseError(consulta, error)
    for (const row of data ?? []) {
      existing.add(row.col_chave_hash)
    }
  }
  return existing
}

export async function updateTransacao(
  id: string,
  patch: Database['public']['Tables']['tb_transacoes']['Update'],
): Promise<void> {
  const consulta = 'tb_transacoes.update'
  const client = requireSupabase(consulta)
  const { error } = await client.from('tb_transacoes').update(patch).eq('col_id', id)
  if (error) throw normalizeSupabaseError(consulta, error)
}

export async function deleteTransacoes(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return
  const consulta = 'tb_transacoes.delete'
  const client = requireSupabase(consulta)
  for (const batch of chunkArray(ids)) {
    const { error } = await client.from('tb_transacoes').delete().in('col_id', batch)
    if (error) throw normalizeSupabaseError(consulta, error)
  }
}

/**
 * Proventos derivam exclusivamente da view `vw_proventos` (Regra de Ouro nº 7).
 */
export async function listProventos(): Promise<ProventoDomain[]> {
  const consulta = 'vw_proventos.select'
  const client = requireSupabase(consulta)

  const rows = await fetchAllPages(consulta, (from, to) =>
    client
      .from('vw_proventos')
      .select('*')
      .order('col_data', { ascending: true })
      .range(from, to),
  )

  return rows.map((r) => ({
    id: r.col_id,
    usuarioId: r.col_usuario_id,
    data: r.col_data,
    movimentacao: r.col_movimentacao,
    produto: r.col_produto,
    instituicao: r.col_instituicao,
    codigoNegociacao: r.col_codigo_negociacao,
    ticker: r.col_ticker,
    quantidade: parseDecimalNumber(r.col_quantidade),
    preco: parseDecimalNumber(r.col_preco),
    valorCents: parseNumericToCents(r.col_valor),
    categoria: r.col_categoria,
    arquivoOrigem: r.col_arquivo_origem,
  }))
}

export async function listPendencias(): Promise<PendenciaDomain[]> {
  const consulta = 'vw_pendencias.select'
  const client = requireSupabase(consulta)

  const rows = await fetchAllPages(consulta, (from, to) =>
    client
      .from('vw_pendencias')
      .select('*')
      .order('col_data', { ascending: false })
      .range(from, to),
  )

  return rows.map((r) => ({
    id: r.col_id,
    usuarioId: r.col_usuario_id,
    data: r.col_data,
    entradaSaida: r.col_entrada_saida,
    movimentacao: r.col_movimentacao,
    produto: r.col_produto,
    instituicao: r.col_instituicao,
    codigoNegociacao: r.col_codigo_negociacao,
    ticker: r.col_ticker,
    valorCents: parseNumericToCents(r.col_valor),
    categoria: r.col_categoria,
    deparaMovimentacaoId: r.col_depara_movimentacao_id,
    arquivoOrigem: r.col_arquivo_origem,
  }))
}
