import { normalizeKey } from '../../engine/normalize'
import type { Database } from '../db.types'
import { normalizeSupabaseError } from '../errors'
import { chunkArray, fetchAllPages, requireSupabase } from './helpers'

export type DeParaAtivoRow = Database['public']['Tables']['tb_depara_ativos']['Row']
export type DeParaInstituicaoRow = Database['public']['Tables']['tb_depara_instituicoes']['Row']
export type DeParaMovimentacaoRow = Database['public']['Tables']['tb_depara_movimentacoes']['Row']

export interface DeParaAtivoInput {
  readonly col_usuario_id: string
  readonly col_produto: string
  readonly col_ticker: string
  readonly col_empresa?: string
  readonly col_nome_produto?: string | null
  readonly col_tipo?: string | null
  readonly col_setor?: string | null
  readonly col_segmento?: string | null
  readonly col_origem?: string
}

export interface DeParaInstituicaoInput {
  readonly col_usuario_id: string
  readonly col_instituicao: string
  readonly col_corretora: string
  readonly col_origem?: string
}

export interface DeParaMovimentacaoInput {
  readonly col_usuario_id: string
  readonly col_ref?: number | null
  readonly col_tipo: string
  readonly col_movimentacao: string
  readonly col_categoria?: string | null
  readonly col_afeta_caixa?: string | null
  readonly col_afeta_qtde?: number | null
  readonly col_afeta_pm?: boolean | null
  readonly col_afeta_ir?: string | null
  readonly col_observacao?: string | null
  readonly col_origem?: string
}

export async function listDeParaAtivos(): Promise<DeParaAtivoRow[]> {
  const consulta = 'tb_depara_ativos.select'
  const client = requireSupabase(consulta)
  return fetchAllPages(consulta, (from, to) =>
    client.from('tb_depara_ativos').select('*').order('col_ticker').range(from, to),
  )
}

export async function upsertDeParaAtivos(items: readonly DeParaAtivoInput[]): Promise<number> {
  if (items.length === 0) return 0
  const consulta = 'tb_depara_ativos.upsert'
  const client = requireSupabase(consulta)

  const normalized = items.map((item) => {
    const empresa = item.col_empresa ?? ''
    return {
      ...item,
      col_empresa: empresa,
      col_produto_norm: normalizeKey(item.col_produto),
      col_ticker_norm: normalizeKey(item.col_ticker),
      col_empresa_norm: normalizeKey(empresa),
    }
  })

  let count = 0
  for (const batch of chunkArray(normalized)) {
    const { error } = await client.from('tb_depara_ativos').upsert(batch, {
      onConflict: 'col_usuario_id,col_ticker_norm,col_produto_norm,col_empresa_norm',
    })
    if (error) throw normalizeSupabaseError(consulta, error)
    count += batch.length
  }
  return count
}

export async function listDeParaInstituicoes(): Promise<DeParaInstituicaoRow[]> {
  const consulta = 'tb_depara_instituicoes.select'
  const client = requireSupabase(consulta)
  return fetchAllPages(consulta, (from, to) =>
    client
      .from('tb_depara_instituicoes')
      .select('*')
      .order('col_instituicao')
      .range(from, to),
  )
}

export async function upsertDeParaInstituicoes(
  items: readonly DeParaInstituicaoInput[],
): Promise<number> {
  if (items.length === 0) return 0
  const consulta = 'tb_depara_instituicoes.upsert'
  const client = requireSupabase(consulta)

  const normalized = items.map((item) => ({
    ...item,
    col_instituicao_norm: normalizeKey(item.col_instituicao),
  }))

  let count = 0
  for (const batch of chunkArray(normalized)) {
    const { error } = await client.from('tb_depara_instituicoes').upsert(batch, {
      onConflict: 'col_usuario_id,col_instituicao_norm',
    })
    if (error) throw normalizeSupabaseError(consulta, error)
    count += batch.length
  }
  return count
}

export async function listDeParaMovimentacoes(): Promise<DeParaMovimentacaoRow[]> {
  const consulta = 'tb_depara_movimentacoes.select'
  const client = requireSupabase(consulta)
  return fetchAllPages(consulta, (from, to) =>
    client
      .from('tb_depara_movimentacoes')
      .select('*')
      .order('col_movimentacao')
      .range(from, to),
  )
}

export async function upsertDeParaMovimentacoes(
  items: readonly DeParaMovimentacaoInput[],
): Promise<number> {
  if (items.length === 0) return 0
  const consulta = 'tb_depara_movimentacoes.upsert'
  const client = requireSupabase(consulta)

  const normalized = items.map((item) => ({
    ...item,
    col_tipo_norm: normalizeKey(item.col_tipo),
    col_movimentacao_norm: normalizeKey(item.col_movimentacao),
  }))

  let count = 0
  for (const batch of chunkArray(normalized)) {
    const { error } = await client.from('tb_depara_movimentacoes').upsert(batch, {
      onConflict: 'col_usuario_id,col_movimentacao_norm,col_tipo_norm',
    })
    if (error) throw normalizeSupabaseError(consulta, error)
    count += batch.length
  }
  return count
}

export async function deleteDeParaAtivos(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return
  const consulta = 'tb_depara_ativos.delete'
  const client = requireSupabase(consulta)
  for (const batch of chunkArray(ids)) {
    const { error } = await client.from('tb_depara_ativos').delete().in('col_id', batch)
    if (error) throw normalizeSupabaseError(consulta, error)
  }
}

export async function deleteDeParaInstituicoes(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return
  const consulta = 'tb_depara_instituicoes.delete'
  const client = requireSupabase(consulta)
  for (const batch of chunkArray(ids)) {
    const { error } = await client.from('tb_depara_instituicoes').delete().in('col_id', batch)
    if (error) throw normalizeSupabaseError(consulta, error)
  }
}

export async function deleteDeParaMovimentacoes(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return
  const consulta = 'tb_depara_movimentacoes.delete'
  const client = requireSupabase(consulta)
  for (const batch of chunkArray(ids)) {
    const { error } = await client.from('tb_depara_movimentacoes').delete().in('col_id', batch)
    if (error) throw normalizeSupabaseError(consulta, error)
  }
}

export async function replaceAllDeParaAtivos(
  userId: string,
  items: readonly DeParaAtivoInput[],
): Promise<number> {
  const consulta = 'tb_depara_ativos.replace_all'
  const client = requireSupabase(consulta)
  const { error } = await client.from('tb_depara_ativos').delete().eq('col_usuario_id', userId)
  if (error) throw normalizeSupabaseError(consulta, error)
  return upsertDeParaAtivos(items)
}

export async function replaceAllDeParaInstituicoes(
  userId: string,
  items: readonly DeParaInstituicaoInput[],
): Promise<number> {
  const consulta = 'tb_depara_instituicoes.replace_all'
  const client = requireSupabase(consulta)
  const { error } = await client
    .from('tb_depara_instituicoes')
    .delete()
    .eq('col_usuario_id', userId)
  if (error) throw normalizeSupabaseError(consulta, error)
  return upsertDeParaInstituicoes(items)
}

export async function replaceAllDeParaMovimentacoes(
  userId: string,
  items: readonly DeParaMovimentacaoInput[],
): Promise<number> {
  const consulta = 'tb_depara_movimentacoes.replace_all'
  const client = requireSupabase(consulta)
  const { error } = await client
    .from('tb_depara_movimentacoes')
    .delete()
    .eq('col_usuario_id', userId)
  if (error) throw normalizeSupabaseError(consulta, error)
  return upsertDeParaMovimentacoes(items)
}
