import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useUiStore } from '../data/stores'

export function ToastRegion() {
  const { t } = useTranslation()
  const toasts = useUiStore((s) => s.toasts)
  const dismissToast = useUiStore((s) => s.dismissToast)

  if (toasts.length === 0) return null

  return (
    <div className="toast-region" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className="toast-item">
          <span>{toast.message}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {toast.onUndo ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  toast.onUndo?.()
                  dismissToast(toast.id)
                }}
              >
                {toast.undoLabel ?? t('buttons.undo')}
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-icon"
              onClick={() => dismissToast(toast.id)}
              aria-label={t('buttons.close')}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
