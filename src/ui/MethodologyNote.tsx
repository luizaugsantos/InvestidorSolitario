import { ChevronDown, ChevronRight, Info } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export interface MethodologyNoteProps {
  content: string
}

export function MethodologyNote({ content }: MethodologyNoteProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <div className="methodology-note">
      <button
        type="button"
        className="methodology-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Info size={15} aria-hidden="true" />
          {t('notes.methodologyTitle')}
        </span>
        {open ? (
          <ChevronDown size={16} aria-hidden="true" />
        ) : (
          <ChevronRight size={16} aria-hidden="true" />
        )}
      </button>
      {open ? <div className="methodology-body">{content}</div> : null}
    </div>
  )
}
