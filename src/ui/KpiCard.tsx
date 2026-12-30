import { useTranslation } from 'react-i18next'

export interface KpiCardProps {
  title: string
  explanation: string
  value: string
  accent?: 'default' | 'c1' | 'c2' | 'c3' | 'c5'
  isEstimate?: boolean
}

export function KpiCard({
  title,
  explanation,
  value,
  accent = 'default',
  isEstimate = false,
}: KpiCardProps) {
  const { t } = useTranslation()
  const accentClass = accent === 'default' ? '' : ` accent-${accent}`

  return (
    <article className="kpi-card">
      <div className="card-title-group">
        <h3 className="card-title" style={{ fontSize: 13 }}>
          <span>{title}</span>
          {isEstimate ? <span className="badge badge-warning">{t('cards.estimate')}</span> : null}
        </h3>
        <p className="card-subtitle">{explanation}</p>
      </div>
      <div className={`kpi-value${accentClass}`}>{value}</div>
    </article>
  )
}
