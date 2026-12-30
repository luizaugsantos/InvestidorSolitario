import { Copy, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useUiStore } from '../data/stores'

export interface TechnicalDiagnostic {
  readonly queryOrContext: string
  readonly code: string
  readonly message: string
  readonly timestampIso?: string
}

const SENSITIVE_PATTERN =
  /(password|senha|token|secret|service_role|authorization|apikey|bearer|resposta_hash|resposta)\s*[:=]\s*[^\s,;]+/gi

function sanitizeDiagnosticText(text: string): string {
  return text.replace(SENSITIVE_PATTERN, '$1=[REDACTED]')
}

export interface TechnicalDetailsProps {
  diagnostic: TechnicalDiagnostic
  defaultOpen?: boolean
  onRetry?: () => void
}

/**
 * Bloco Detalhes técnicos (Módulo 08 §7):
 * - Rótulos traduzidos; conteúdo técnico original.
 * - Botões Copiar detalhes + Tentar novamente (quando aplicável).
 * - Nunca expõe senha, token, service_role ou resposta de segurança.
 */
export function TechnicalDetails({
  diagnostic,
  defaultOpen = false,
  onRetry,
}: TechnicalDetailsProps) {
  const { t } = useTranslation()
  const pushToast = useUiStore((s) => s.pushToast)

  const lines = [
    `${t('errors.query')}: ${sanitizeDiagnosticText(diagnostic.queryOrContext)}`,
    `${t('errors.code')}: ${sanitizeDiagnosticText(diagnostic.code)}`,
    `${t('errors.message')}: ${sanitizeDiagnosticText(diagnostic.message)}`,
  ]
  if (diagnostic.timestampIso) {
    lines.push(`${t('errors.timestamp')}: ${sanitizeDiagnosticText(diagnostic.timestampIso)}`)
  }
  const payload = lines.join('\n')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(payload)
      pushToast({ message: `${t('errors.techDetails')} copiados.` })
    } catch {
      pushToast({ message: 'Não foi possível copiar para a área de transferência.' })
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <details className="tech-details" open={defaultOpen}>
        <summary>{t('errors.techDetails')}</summary>
        <pre>{payload}</pre>
      </details>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-sm" onClick={() => void handleCopy()}>
          <Copy size={13} aria-hidden="true" />
          Copiar detalhes
        </button>
        {onRetry ? (
          <button type="button" className="btn btn-sm btn-primary" onClick={onRetry}>
            <RefreshCw size={13} aria-hidden="true" />
            {t('buttons.retry')}
          </button>
        ) : null}
      </div>
    </div>
  )
}
