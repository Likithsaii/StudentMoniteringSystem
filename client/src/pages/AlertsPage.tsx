import { useEffect, useState } from 'react'
import api, { getErrorMessage } from '../api/axios'
import Badge from '../components/ui/Badge'
import SegmentedControl, { type SegmentOption } from '../components/ui/SegmentedControl'
import { SkeletonGroup, SkeletonList } from '../components/ui/Skeleton'
import { useAuth } from '../hooks/useAuth'
import { useFetch } from '../hooks/useFetch'
import NewAlertModal from '../components/alerts/NewAlertModal'
import {
  ALERT_TYPES,
  type Alert,
  type AlertType,
  type AlertsData,
  type GenerateAlertsResult,
  type Pagination,
  type Student,
  type User,
} from '../types'
import { formatDateTime } from '../utils/format'
import { buildQuery } from '../utils/query'
import { refObject } from '../utils/refs'
import { ALERT_LABEL, ALERT_TONE } from '../utils/ui'
import '../styles/pages.css'
import { useToast } from '../context/ToastContext'

type View = 'all' | 'unread'

const VIEW_OPTIONS: readonly SegmentOption<View>[] = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
]

const PAGE_SIZE = 10

/** "Asha Rao · 10A-01" when the server populated the student, otherwise null. */
const studentLabel = (alert: Alert): string | null => {
  const student = refObject<Student>(alert.studentId)
  if (!student) return null
  const name = refObject<User>(student.userId)?.name
  return name ? `${name} · ${student.rollNumber}` : student.rollNumber
}

interface AlertCardProps {
  alert: Alert
  showStudent: boolean
  busy: boolean
  /** Students and parents acknowledge alerts; staff only review them. */
  canMarkRead: boolean
  onMarkRead: (id: string) => void
}

const AlertCard = ({ alert, showStudent, busy, canMarkRead, onMarkRead }: AlertCardProps) => {
  const who = showStudent ? studentLabel(alert) : null
  const body = (
    <>
      <span className="alert-card__head">
        <Badge tone={ALERT_TONE[alert.type]}>{ALERT_LABEL[alert.type]}</Badge>
        <Badge tone={alert.isRead ? 'neutral' : 'info'}>{alert.isRead ? 'Read' : 'Unread'}</Badge>
        {who && <span className="alert-card__student">{who}</span>}
        <time className="alert-card__time" dateTime={alert.createdAt}>
          {formatDateTime(alert.createdAt)}
        </time>
      </span>
      <span className="alert-card__message">{alert.message}</span>
      {!alert.isRead && canMarkRead && (
        <span className="alert-card__hint" aria-hidden="true">
          {busy ? 'Marking as read…' : 'Click to mark as read'}
        </span>
      )}
    </>
  )

  if (alert.isRead || !canMarkRead) {
    return <article className={`alert-card${alert.isRead ? '' : ' alert-card--flagged'}`}>{body}</article>
  }

  // The whole unread card is one button: a big click target that keyboard users can also reach
  return (
    <button
      type="button"
      className="alert-card alert-card--unread"
      onClick={() => onMarkRead(alert._id)}
      disabled={busy}
      aria-label={`${ALERT_LABEL[alert.type]} alert${who ? ` for ${who}` : ''}: ${alert.message}. Mark as read`}
    >
      {body}
    </button>
  )
}

const AlertsPage = () => {
  const { user } = useAuth()
  const isStaff = user?.role === 'admin' || user?.role === 'teacher'
  const [checking, setChecking] = useState(false)
  const [creating, setCreating] = useState(false)
  const { notify } = useToast()
  const [view, setView] = useState<View>('all')
  const [type, setType] = useState<AlertType | ''>('')
  const [page, setPage] = useState(1)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const { data, loading, error, pagination, refetch } = useFetch<AlertsData>(
    `/alerts${buildQuery({ page, limit: PAGE_SIZE, isRead: view === 'unread' ? 'false' : '', type })}`
  )

  // Marking the last unread alert on a page read can leave that page empty: step back one page
  useEffect(() => {
    if (!loading && data && data.alerts.length === 0 && page > 1) setPage((p) => p - 1)
  }, [loading, data, page])

  const changeView = (next: View) => {
    setView(next)
    setPage(1)
  }
  const changeType = (next: AlertType | '') => {
    setType(next)
    setPage(1)
  }

  const markRead = async (id: string) => {
    setBusyId(id)
    setActionError(null)
    try {
      await api.put(`/alerts/${id}/read`)
      refetch()
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const runCheck = async () => {
    setChecking(true)
    setActionError(null)
    try {
      const res = await api.post<{ data: GenerateAlertsResult }>('/alerts/generate', {})
      const { studentsChecked, alertsCreated, alertsSkipped } = res.data.data
      notify(
        `Checked ${studentsChecked} student${studentsChecked === 1 ? '' : 's'}: ` +
          `${alertsCreated} new alert${alertsCreated === 1 ? '' : 's'}` +
          (alertsSkipped > 0 ? `, ${alertsSkipped} already flagged and not yet read` : '') +
          '.'
      )
      refetch()
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setChecking(false)
    }
  }

  const alerts = data?.alerts ?? []
  const filtered = view === 'unread' || type !== ''

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h1 className="page__title">Alerts</h1>
          {data && (
            <p className="page__subtitle" role="status">
              {isStaff
                ? `${data.unreadCount} not yet read by ${user?.role === 'admin' ? 'students or parents' : 'your students or their parents'}`
                : data.unreadCount === 0
                  ? 'You are all caught up.'
                  : `${data.unreadCount} unread`}
            </p>
          )}
        </div>
        {isStaff && (
          <div className="row-actions">
            <button type="button" className="btn-secondary" onClick={runCheck} disabled={checking}>
              {checking ? 'Checking…' : 'Run at-risk check'}
            </button>
            <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
              New alert
            </button>
          </div>
        )}
      </header>

      {isStaff && (
        <p className="form-hint">
          The at-risk check flags students below 75% attendance (with at least 5 sessions) or below a 40% average grade.
        </p>
      )}

      <div className="toolbar">
        <SegmentedControl name="alert-view" ariaLabel="Show" options={VIEW_OPTIONS} value={view} onChange={changeView} />
        <div className="toolbar__filter">
          <label htmlFor="alert-type">Type</label>
          <select id="alert-type" value={type} onChange={(e) => changeType(e.target.value as AlertType | '')}>
            <option value="">All types</option>
            {ALERT_TYPES.map((t) => (
              <option key={t} value={t}>
                {ALERT_LABEL[t]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {(error || actionError) && (
        <p className="banner banner--error" role="alert">
          {error ?? actionError}
        </p>
      )}

      {loading && !data ? (
        <SkeletonGroup label="Loading alerts">
          <SkeletonList items={4} />
        </SkeletonGroup>
      ) : alerts.length === 0 ? (
        <p className="empty-note">{filtered ? 'No alerts match this filter.' : 'No alerts yet.'}</p>
      ) : (
        <ul className={`alert-cards${loading ? ' is-refreshing' : ''}`} aria-busy={loading || undefined}>
          {alerts.map((alert) => (
            <li key={alert._id}>
              <AlertCard
                alert={alert}
                showStudent={user?.role !== 'student'}
                busy={busyId === alert._id}
                canMarkRead={!isStaff}
                onMarkRead={markRead}
              />
            </li>
          ))}
        </ul>
      )}

      <PageNav pagination={pagination} onPageChange={setPage} />

      {creating && (
        <NewAlertModal
          onClose={() => setCreating(false)}
          onDone={(message) => {
            setCreating(false)
            notify(message)
            refetch()
          }}
        />
      )}
    </div>
  )
}

const PageNav = ({ pagination, onPageChange }: { pagination: Pagination | null; onPageChange: (p: number) => void }) => {
  if (!pagination || pagination.pages <= 1) return null
  return (
    <nav className="table__pagination table__pagination--bare" aria-label="Pagination">
      <span className="table__pagination-info">
        Page {pagination.page} of {pagination.pages} · {pagination.total} alerts
      </span>
      <button type="button" className="btn-secondary" disabled={pagination.page <= 1} onClick={() => onPageChange(pagination.page - 1)}>
        Previous
      </button>
      <button
        type="button"
        className="btn-secondary"
        disabled={pagination.page >= pagination.pages}
        onClick={() => onPageChange(pagination.page + 1)}
      >
        Next
      </button>
    </nav>
  )
}

export default AlertsPage
