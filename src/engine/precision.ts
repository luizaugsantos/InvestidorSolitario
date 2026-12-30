/**
 * Engine de precisão numérica e ordenação canônica (§6).
 * - Valores monetários são processados em centavos inteiros.
 * - Tolerância padrão: R$ 0,02 (2 centavos).
 * - Ordem de eventos: data ISO -> ticker alfabético -> ordem do arquivo.
 */

export const TOLERANCE_CENTS = 2
export const INTERNAL_PRICE_DECIMALS = 8

export type AssetQuantityKind = 'acao' | 'fii' | 'tesouro' | 'cdb'
export type UnitPriceKind = 'default' | 'cdb'

export interface CanonicalEvent {
  readonly dateIso: string
  readonly ticker: string
  readonly fileOrder: number
}

/**
 * Converte valores numéricos ou strings `numeric` vindas do Postgres
 * para centavos inteiros sem erro de ponto flutuante.
 */
export function parseNumericToCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0
  const raw = typeof value === 'number' ? value.toFixed(6) : String(value).trim()
  if (!raw) return 0

  const normalized = raw.replace(/\s+/g, '').replace(',', '.')
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(normalized)
  if (!match) {
    const parsed = Number(normalized)
    return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0
  }

  const sign = match[1] === '-' ? -1 : 1
  const whole = Number(match[2])
  const fracRaw = match[3] ?? ''
  const fracTwo = Number((fracRaw + '00').slice(0, 2))
  const thirdDigit = fracRaw.length >= 3 ? Number(fracRaw[2]) : 0
  const roundUp = thirdDigit >= 5 ? 1 : 0

  return sign * (whole * 100 + fracTwo + roundUp)
}

export function centsToNumber(cents: number): number {
  return cents / 100
}

export function isWithinTolerance(centsA: number, centsB: number): boolean {
  return Math.abs(centsA - centsB) <= TOLERANCE_CENTS
}

export function formatCentsBRL(cents: number, locale = 'pt-BR'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

export function formatUnitPrice(
  value: number,
  kind: UnitPriceKind = 'default',
  locale = 'pt-BR',
): string {
  const digits = kind === 'cdb' ? 8 : 2
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function formatQuantity(
  value: number,
  kind: AssetQuantityKind,
  locale = 'pt-BR',
): string {
  if (kind === 'acao' || kind === 'fii') {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Math.round(value))
  }
  if (kind === 'tesouro') {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  }
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 8,
  }).format(value)
}

export function formatPercent(
  ratioPercent: number,
  variant: 'default' | 'chip' = 'default',
  locale = 'pt-BR',
): string {
  const digits = variant === 'chip' ? 1 : 2
  return `${new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(ratioPercent)}%`
}

/**
 * Formatação de datas por locale (§3.1 Módulo 04):
 * - pt-BR / es-ES: DD/MM/AAAA
 * - en-US: MM/DD/AAAA
 * Armazenamento interno sempre ISO (YYYY-MM-DD).
 */
export function formatDateLocale(dateIso: string, locale = 'pt-BR'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso.trim())
  if (!match) return dateIso
  const [, yyyy, mm, dd] = match
  if (locale === 'en-US') {
    return `${mm}/${dd}/${yyyy}`
  }
  return `${dd}/${mm}/${yyyy}`
}

export function formatDecimalLocale(value: number, digits = 2, locale = 'pt-BR'): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function sortEventsCanonical<T extends CanonicalEvent>(events: readonly T[]): T[] {
  return [...events].sort((a, b) => {
    const dateCmp = a.dateIso.localeCompare(b.dateIso)
    if (dateCmp !== 0) return dateCmp
    const tickerCmp = a.ticker.localeCompare(b.ticker, 'pt-BR', { sensitivity: 'base' })
    if (tickerCmp !== 0) return tickerCmp
    return a.fileOrder - b.fileOrder
  })
}
