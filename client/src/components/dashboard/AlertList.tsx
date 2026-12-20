import type { Alert } from '../../types'
import { formatDateTime } from '../../utils/format'
import { ALERT_LABEL, ALERT_TONE } from '../../utils/ui'
import Badge from '../ui/Badge'
import EmptyState from '../ui/EmptyState'

interface AlertListProps {
  alerts: readonly Alert[]
}

const AlertList = ({ alerts }: AlertListProps) => {
  // The API already sends unread first. Sorting again keeps the rule true wherever the list comes from.
  const sorted = [...alerts].sort(
    (a, b) => Number(a.isRead) - Number(b.isRead) || b.createdAt.localeCompare(a.createdAt)
  )

  return (
    <section className="chart-card">
      <h2 className="chart-card__title">Alerts</h2>
      {sorted.length === 0 ? (
        <EmptyState message="No alerts" hint="Everything looks fine. New alerts from school will show up here." />
      ) : (
        <ul className="alert-list">
          {sorted.map((alert) => (
            <li key={alert._id} className={`alert-item${alert.isRead ? '' : ' alert-item--unread'}`}>
              <div className="alert-item__head">
                <Badge tone={ALERT_TONE[alert.type]}>{ALERT_LABEL[alert.type]}</Badge>
                {!alert.isRead && <span className="alert-item__new">New</span>}
                <time className="alert-item__time" dateTime={alert.createdAt}>
                  {formatDateTime(alert.createdAt)}
                </time>
              </div>
              <p className="alert-item__message">{alert.message}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default AlertList
