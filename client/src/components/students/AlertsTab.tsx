import NewAlertModal from '../alerts/NewAlertModal'
import { useState } from 'react'
import api, { getErrorMessage } from '../../api/axios'
import { useAuth } from '../../hooks/useAuth'
import { useFetch } from '../../hooks/useFetch'
import type { Alert, AlertsData } from '../../types'
import { formatDateTime } from '../../utils/format'
import { buildQuery } from '../../utils/query'
import { ALERT_LABEL, ALERT_TONE } from '../../utils/ui'
import Badge from '../ui/Badge'
import { SkeletonGroup, SkeletonList } from '../ui/Skeleton'
import { useToast } from '../../context/ToastContext'

interface AlertsViewProps {
  alerts: readonly Alert[]
  /** Only students and parents may mark alerts as read from this screen. */
  canMarkRead: boolean
  /** Id of the alert whose request is in flight. */
  busyId?: string | null
  onMarkRead: (alertId: string) => void
}

/** Presentational: unread alerts first, each with its read state. */
export const AlertsView = ({ alerts, canMarkRead, busyId = null, onMarkRead }: AlertsViewProps) => {
  if (alerts.length === 0) return <p className="empty-note">No alerts for this student.</p>

  const sorted = [...alerts].sort(
    (a, b) => Number(a.isRead) - Number(b.isRead) || b.createdAt.localeCompare(a.createdAt)
  )

  return (
    <ul className="alert-list">
      {sorted.map((alert) => (
        <li key={alert._id} className={`alert-item${alert.isRead ? '' : ' alert-item--unread'}`}>
          <div className="alert-item__head">
            <Badge tone={ALERT_TONE[alert.type]}>{ALERT_LABEL[alert.type]}</Badge>
            <Badge tone={alert.isRead ? 'neutral' : 'info'}>{alert.isRead ? 'Read' : 'Unread'}</Badge>
            <time className="alert-item__time" dateTime={alert.createdAt}>
              {formatDateTime(alert.createdAt)}
            </time>
          </div>
          <p className="alert-item__message">{alert.message}</p>
          {canMarkRead && !alert.isRead && (
            <button
              type="button"
              className="btn-secondary alert-item__action"
              disabled={busyId === alert._id}
              onClick={() => onMarkRead(alert._id)}
            >
              {busyId === alert._id ? 'Marking…' : 'Mark as read'}
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

const AlertsTab = ({ studentId, studentName, canRaise = false }: { studentId: string; studentName: string; canRaise?: boolean }) => {
  const { user } = useAuth()
  const [creating, setCreating] = useState(false)
  const { notify } = useToast()
  const { data, loading, error, refetch } = useFetch<AlertsData>(
    `/alerts${buildQuery({ studentId, limit: 50 })}`
  )
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const markRead = async (alertId: string) => {
    setBusyId(alertId)
    setActionError(null)
    try {
      await api.put(`/alerts/${alertId}/read`)
      refetch()
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  if (loading && !data) {
    return (
      <SkeletonGroup label="Loading alerts">
        <SkeletonList items={3} />
      </SkeletonGroup>
    )
  }

  return (
    <div className="stack">
      {(error || actionError) && (
        <p className="banner banner--error" role="alert">
          {error ?? actionError}
        </p>
      )}
      <div className="row-between">
        {data && (
          <p className="empty-note" role="status">
            {data.unreadCount} unread
          </p>
        )}
        {canRaise && (
          <button type="button" className="btn-secondary btn-sm" onClick={() => setCreating(true)}>
            New alert
          </button>
        )}
      </div>
      {creating && (
        <NewAlertModal
          student={{ id: studentId, name: studentName }}
          onClose={() => setCreating(false)}
          onDone={(message) => {
            setCreating(false)
            notify(message)
            refetch()
          }}
        />
      )}
      <AlertsView
        alerts={data?.alerts ?? []}
        canMarkRead={user?.role === 'student' || user?.role === 'parent'}
        busyId={busyId}
        onMarkRead={markRead}
      />
    </div>
  )
}

export default AlertsTab
