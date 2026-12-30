import type { Database } from '../db.types'
import { normalizeSupabaseError } from '../errors'
import { fetchAllPages, requireSupabase } from './helpers'

export type PreferenciasRow = Database['public']['Tables']['tb_preferencias']['Row']
export type PreferenciasInsert = Database['public']['Tables']['tb_preferencias']['Insert']
export type PreferenciaAtivoRow = Database['public']['Tables']['tb_preferencias_ativo']['Row']
export type PreferenciaAtivoInsert = Database['public']['Tables']['tb_preferencias_ativo']['Insert']
export type VisaoSalvaRow = Database['public']['Tables']['tb_visoes_salvas']['Row']
export type VisaoSalvaInsert = Database['public']['Tables']['tb_visoes_salvas']['Insert']

export async function getPreferencias(userId: string): Promise<PreferenciasRow | null> {
  const consulta = 'tb_preferencias.select'
  const client = requireSupabase(consulta)

  const { data, error } = await client
    .from('tb_preferencias')
    .select('*')
    .eq('col_usuario_id', userId)
    .maybeSingle()

  if (error) throw normalizeSupabaseError(consulta, error)
  return data
}

export async function upsertPreferencias(payload: PreferenciasInsert): Promise<PreferenciasRow> {
  const consulta = 'tb_preferencias.upsert'
  const client = requireSupabase(consulta)

  const { data, error } = await client
    .from('tb_preferencias')
    .upsert(payload, { onConflict: 'col_usuario_id' })
    .select('*')
    .single()

  if (error) throw normalizeSupabaseError(consulta, error)
  return data
}

export async function listPreferenciasAtivo(): Promise<PreferenciaAtivoRow[]> {
  const consulta = 'tb_preferencias_ativo.select'
  const client = requireSupabase(consulta)
  return fetchAllPages(consulta, (from, to) =>
    client.from('tb_preferencias_ativo').select('*').range(from, to),
  )
}

export async function upsertPreferenciaAtivo(
  payload: PreferenciaAtivoInsert,
): Promise<PreferenciaAtivoRow> {
  const consulta = 'tb_preferencias_ativo.upsert'
  const client = requireSupabase(consulta)

  const { data, error } = await client
    .from('tb_preferencias_ativo')
    .upsert(payload, { onConflict: 'col_usuario_id,col_chave_ativo' })
    .select('*')
    .single()

  if (error) throw normalizeSupabaseError(consulta, error)
  return data
}

export async function listVisoesSalvas(): Promise<VisaoSalvaRow[]> {
  const consulta = 'tb_visoes_salvas.select'
  const client = requireSupabase(consulta)
  return fetchAllPages(consulta, (from, to) =>
    client
      .from('tb_visoes_salvas')
      .select('*')
      .order('col_criado_em', { ascending: false })
      .range(from, to),
  )
}

export async function createVisaoSalva(payload: VisaoSalvaInsert): Promise<VisaoSalvaRow> {
  const consulta = 'tb_visoes_salvas.insert'
  const client = requireSupabase(consulta)

  const { data, error } = await client
    .from('tb_visoes_salvas')
    .insert(payload)
    .select('*')
    .single()

  if (error) throw normalizeSupabaseError(consulta, error)
  return data
}

export async function deleteVisaoSalva(id: string): Promise<void> {
  const consulta = 'tb_visoes_salvas.delete'
  const client = requireSupabase(consulta)

  const { error } = await client.from('tb_visoes_salvas').delete().eq('col_id', id)
  if (error) throw normalizeSupabaseError(consulta, error)
}
