/**
 * Normalização independente de locale para chaves de upsert (§6):
 * - Texto: minúsculas, sem acentos, sem espaços.
 * - Datas: apenas dígitos no formato DDMMAAAA.
 */

export function normalizeKey(value: string | null | undefined): string {
  if (!value) return ''
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .trim()
}

/**
 * Converte data ISO (YYYY-MM-DD) ou BR (DD/MM/YYYY) para apenas dígitos DDMMAAAA.
 */
export function normalizeDateDigits(dateValue: string): string {
  const trimmed = dateValue.trim()
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed)
  if (isoMatch) {
    return `${isoMatch[3]}${isoMatch[2]}${isoMatch[1]}`
  }

  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(trimmed)
  if (brMatch) {
    return `${brMatch[1]}${brMatch[2]}${brMatch[3]}`
  }

  return trimmed.replace(/\D+/g, '')
}

export interface TransactionKeyInput {
  readonly entradaSaida: string
  readonly data: string
  readonly movimentacao: string
  readonly produto: string
  readonly instituicao: string
}

/**
 * Chave de upsert de movimentação (Regra de Ouro nº 3):
 * Entrada/Saída + Data (DDMMAAAA) + Movimentação + Produto + Instituição
 */
export function buildNormalizedTransactionKey(input: TransactionKeyInput): string {
  return [
    normalizeKey(input.entradaSaida),
    normalizeDateDigits(input.data),
    normalizeKey(input.movimentacao),
    normalizeKey(input.produto),
    normalizeKey(input.instituicao),
  ].join('|')
}

/**
 * Hash SHA-256 em hexadecimal (64 chars) para `col_chave_hash`.
 */
export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
