import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export interface CardProps {
  title: string
  explanation: string
  isEstimate?: boolean
  headerAction?: ReactNode
  children: ReactNode
}

export function Card({
  title,
  explanation,
  isEstimate = false,
  headerAction,
  children,
}: CardProps) {
  const { t } = useTranslation()

  return (
    <section className="card">
      <div className="card-header">
        <div className="card-title-group">
          <h2 className="card-title">
            <span>{title}</span>
            {isEstimate ? <span className="badge badge-warning">{t('cards.estimate')}</span> : null}
          </h2>
          <p className="card-subtitle">{explanation}</p>
        </div>
        {headerAction ? <div>{headerAction}</div> : null}
      </div>
      {children}
    </section>
  )
}
