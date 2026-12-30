import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../db.types'
import { AppDataError, normalizeSupabaseError } from '../errors'
import { supabase } from '../supabaseClient'

/** Lotes obrigatórios (§10): .range() em 1000, .in() em 500 */
export const BATCH_PAGE_SIZE = 1000
export const IN_CHUNK_SIZE = 500

export function requireSupabase(consulta: string): SupabaseClient<Database> {
  if (!supabase) {
    throw new AppDataError({
      consulta,
      codigo: 'SUPABASE_NOT_CONFIGURED',
      mensagem:
        'Cliente Supabase não configurado. Verifique VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY em .env.local.',
    })
  }
  return supabase
}

export function chunkArray<T>(items: readonly T[], chunkSize = IN_CHUNK_SIZE): T[][] {
  if (items.length === 0) return []
  const chunks: T[][] = []
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize))
  }
  return chunks
}

export async function fetchAllPages<TRow>(
  consulta: string,
  fetchPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: TRow[] | null; error: unknown }>,
): Promise<TRow[]> {
  const results: TRow[] = []
  let from = 0

  while (true) {
    const to = from + BATCH_PAGE_SIZE - 1
    const { data, error } = await fetchPage(from, to)
    if (error) {
      throw normalizeSupabaseError(consulta, error)
    }
    const batch = data ?? []
    results.push(...batch)
    if (batch.length < BATCH_PAGE_SIZE) {
      break
    }
    from += BATCH_PAGE_SIZE
  }

  return results
}

export function parseDecimalNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0
  const parsed = typeof value === 'number' ? value : Number(String(value).replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : 0
}
