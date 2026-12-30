import { AlertTriangle, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { deleteCurrentAccount } from '../data/authService'
import { useAuthStore } from '../data/authStore'
import { normalizeSupabaseError, toTechnicalDiagnostic, type DataError } from '../data/errors'
import { AUTH_ROUTES } from '../data/navigation'
import { useUiStore } from '../data/stores'
import { TechnicalDetails } from './TechnicalDetails'

export interface DeleteAccountModalProps {
  open: boolean
  onClose: () => void
}

export function DeleteAccountModal({ open, onClose }: DeleteAccountModalProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)
  const pushToast = useUiStore((s) => s.pushToast)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<DataError | null>(null)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, submitting, onClose])

  if (!open) return null

  const handleConfirm = async () => {
    setSubmitting(true)
    setError(null)
    try {
      await deleteCurrentAccount()
      await logout(false)
      onClose()
      pushToast({ message: t('toasts.accountDeleted') })
      navigate(AUTH_ROUTES.login, { replace: true })
    } catch (err) {
      setError(normalizeSupabaseError('edge.delete-account', err).data)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-title"
      onClick={() => (!submitting ? onClose() : undefined)}
    >
      <div
        className="overlay-panel"
        style={{ maxWidth: 500 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="overlay-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={18} style={{ color: 'var(--c5)' }} aria-hidden="true" />
            <h2 id="delete-account-title" style={{ fontSize: 16 }}>
              {t('modals.deleteAccount.title')}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            disabled={submitting}
            aria-label={t('buttons.close')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="overlay-body">
          <p style={{ fontSize: 14, color: 'var(--text-1)', lineHeight: 1.55 }}>
            {t('modals.deleteAccount.warning')}
          </p>

          {error ? (
            <div className="error-card" role="alert">
              <p style={{ fontSize: 13 }}>{error.mensagem}</p>
              <TechnicalDetails diagnostic={toTechnicalDiagnostic(error)} defaultOpen />
            </div>
          ) : null}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose} disabled={submitting}>
              {t('buttons.cancel')}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => void handleConfirm()}
              disabled={submitting}
            >
              <Trash2 size={14} aria-hidden="true" />
              {submitting ? t('buttons.deleting') : t('buttons.confirmDelete')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
