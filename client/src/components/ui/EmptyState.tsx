import type { ReactNode } from 'react'
import Icon from './Icon'

interface EmptyStateProps {
  message: string
  /** What to do next, in one sentence. */
  hint?: string
  action?: ReactNode
}

/** Shown where a list or chart has nothing to display yet. Says what is missing and what to do next. */
const EmptyState = ({ message, hint, action }: EmptyStateProps) => (
  <div className="empty-state">
    <span className="empty-state__icon">
      <Icon name="inbox" size={28} />
    </span>
    <p className="empty-state__message">{message}</p>
    {hint && <p className="empty-state__hint">{hint}</p>}
    {action}
  </div>
)

export default EmptyState
