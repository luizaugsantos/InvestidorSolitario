import { FolderOpen } from 'lucide-react'
import type { ReactNode } from 'react'

export interface EmptyStateProps {
  title: string
  description: string
  action?: ReactNode
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon" aria-hidden="true">
        <FolderOpen size={22} />
      </div>
      <h3 style={{ fontSize: 16 }}>{title}</h3>
      <p style={{ maxWidth: 460, color: 'var(--text-2)', fontSize: 13 }}>{description}</p>
      {action ? <div style={{ marginTop: 4 }}>{action}</div> : null}
    </div>
  )
}
