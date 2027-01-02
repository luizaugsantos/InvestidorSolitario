import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './db.types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

/**
 * Cliente Supabase público (apenas anon key).
 * - PKCE obrigatório para o link de confirmação de e-mail conviver com HashRouter (§10).
 * - Regra de Ouro nº 18: `service_role` NUNCA existe no frontend nem no repositório.
 * - Telas nunca devem chamar este cliente diretamente — use os repositórios em `src/data/repositories/`.
 */
export const supabase: SupabaseClient<Database> | null =
  supabaseUrl && supabaseAnonKey
    ? createClient<Database>(supabaseUrl, supabaseAnonKey, {
        auth: {
          flowType: 'pkce',
          // Desativado para evitar consumo duplicado do ?code= (processPkceCallbackBeforeRouter é o único consumidor)
          detectSessionInUrl: false,
          persistSession: true,
          autoRefreshToken: true,
        },
      })
    : null
