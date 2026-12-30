import type { Database } from '../db.types'
import { normalizeSupabaseError } from '../errors'
import { requireSupabase } from './helpers'

export type UsuarioRow = Database['public']['Tables']['tb_usuarios']['Row']
export type UsuarioUpdate = Database['public']['Tables']['tb_usuarios']['Update']

export async function getUsuarioProfile(userId: string): Promise<UsuarioRow | null> {
  const consulta = 'tb_usuarios.select'
  const client = requireSupabase(consulta)

  const { data, error } = await client
    .from('tb_usuarios')
    .select('*')
    .eq('col_id', userId)
    .maybeSingle()

  if (error) throw normalizeSupabaseError(consulta, error)
  return data
}

export async function updateUsuarioProfile(
  userId: string,
  patch: UsuarioUpdate,
): Promise<UsuarioRow> {
  const consulta = 'tb_usuarios.update'
  const client = requireSupabase(consulta)

  const { data, error } = await client
    .from('tb_usuarios')
    .update(patch)
    .eq('col_id', userId)
    .select('*')
    .single()

  if (error) throw normalizeSupabaseError(consulta, error)
  return data
}

/**
 * Complemento obrigatório da v4.1 (§5):
 * No primeiro acesso autenticado, grava `col_verificado_em = auth.user.email_confirmed_at`
 * em `tb_usuarios` e limpa campos sensíveis (`resposta_hash`, `telefone`) do `user_metadata`.
 */
export async function syncEmailVerifiedAndScrubMetadata(): Promise<void> {
  const consulta = 'auth.sync_verified_and_scrub_metadata'
  const client = requireSupabase(consulta)

  const { data: userData, error: userError } = await client.auth.getUser()
  if (userError) throw normalizeSupabaseError(consulta, userError)

  const user = userData.user
  if (!user) return

  if (user.email_confirmed_at) {
    const { error: updateError } = await client
      .from('tb_usuarios')
      .update({ col_verificado_em: user.email_confirmed_at })
      .eq('col_id', user.id)
      .is('col_verificado_em', null)

    if (updateError) {
      throw normalizeSupabaseError('tb_usuarios.update_verificado_em', updateError)
    }
  }

  const meta = user.user_metadata as Record<string, unknown> | undefined
  if (meta && (meta.resposta_hash !== undefined || meta.telefone !== undefined)) {
    const { error: scrubError } = await client.auth.updateUser({
      data: {
        resposta_hash: null,
        telefone: null,
      },
    })
    if (scrubError) {
      throw normalizeSupabaseError('auth.updateUser.scrub_metadata', scrubError)
    }
  }
}
