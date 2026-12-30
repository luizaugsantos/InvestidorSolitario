import type { TechnicalDiagnostic } from '../ui/TechnicalDetails'

/**
 * Contrato oficial de erro do Módulo 02 (§11):
 * { consulta, codigo, mensagem, detalhes?, hint? }
 * Nunca expõe senha, token, service_role ou resposta de segurança.
 */
export interface DataError {
  readonly consulta: string
  readonly codigo: string
  readonly mensagem: string
  readonly detalhes?: string
  readonly hint?: string
}

const SENSITIVE_ASSIGNMENT_RE =
  /(password|senha|token|secret|service_role|authorization|apikey|bearer|resposta_hash|resposta)\s*[:=]\s*[^\s,;"']+/gi

const JWT_RE = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g

export function redactSensitiveText(input: string): string {
  return input
    .replace(SENSITIVE_ASSIGNMENT_RE, '$1=[REDACTED]')
    .replace(JWT_RE, '[REDACTED_TOKEN]')
}

export class AppDataError extends Error {
  readonly data: DataError

  constructor(data: DataError) {
    super(data.mensagem)
    this.name = 'AppDataError'
    this.data = data
  }
}

interface SupabaseLikeError {
  readonly code?: string
  readonly message?: string
  readonly details?: string | null
  readonly hint?: string | null
  readonly status?: number
}

export function normalizeSupabaseError(consulta: string, raw: unknown): AppDataError {
  if (raw instanceof AppDataError) return raw

  const err = (raw ?? {}) as SupabaseLikeError
  const codigo = err.code ?? (err.status ? `HTTP_${err.status}` : 'UNKNOWN_ERROR')
  const mensagem = redactSensitiveText(
    err.message ?? (raw instanceof Error ? raw.message : 'Erro desconhecido na consulta.'),
  )
  const detalhes = err.details ? redactSensitiveText(String(err.details)) : undefined
  const hint = err.hint ? redactSensitiveText(String(err.hint)) : undefined

  return new AppDataError({
    consulta: redactSensitiveText(consulta),
    codigo: redactSensitiveText(String(codigo)),
    mensagem,
    detalhes,
    hint,
  })
}

export function toTechnicalDiagnostic(err: DataError): TechnicalDiagnostic {
  const parts = [err.mensagem]
  if (err.detalhes) parts.push(`detalhes: ${err.detalhes}`)
  if (err.hint) parts.push(`hint: ${err.hint}`)

  return {
    queryOrContext: err.consulta,
    code: err.codigo,
    message: parts.join(' | '),
  }
}
