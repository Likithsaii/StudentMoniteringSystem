import { useState } from 'react'
import { ApproveModal, RejectModal } from '../components/approvals/ReviewModals'
import Badge from '../components/ui/Badge'
import SegmentedControl, { type SegmentOption } from '../components/ui/SegmentedControl'
import Table, { type Column } from '../components/ui/Table'
import { useFetch } from '../hooks/useFetch'
import type { User } from '../types'
import { formatDate, formatDateTime } from '../utils/format'
import { buildQuery } from '../utils/query'
import { ROLE_LABEL, ROLE_TONE } from '../utils/ui'
import '../styles/pages.css'
import { useToast } from '../context/ToastContext'

type View = 'pending' | 'rejected'
type Review = { kind: 'approve' | 'reject'; user: User } | null

const VIEW_OPTIONS: readonly SegmentOption<View>[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'rejected', label: 'Rejected' },
]

const PAGE_SIZE = 20

const detailsOf = (u: User): string => {
  const d = u.signupDetails
  return u.role === 'student' && d ? `Class ${d.class}-${d.section} · born ${formatDate(d.dateOfBirth)}` : '—'
}

const ApprovalsPage = () => {
  const [view, setView] = useState<View>('pending')
  const [page, setPage] = useState(1)
  const [review, setReview] = useState<Review>(null)
  const { notify } = useToast()

  const list = useFetch<User[]>(`/users${buildQuery({ status: view, page, limit: PAGE_SIZE })}`)

  const changeView = (next: View) => {
    setView(next)
    setPage(1)
  }

  const onDone = (message: string) => {
    setReview(null)
    notify(message)
    list.refetch()
  }

  const columns: Column<User>[] = [
    { key: 'name', header: 'Name' },
    { key: 'email', header: 'Email' },
    { key: 'role', header: 'Requested role', render: (u) => <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Badge> },
    { key: 'details', header: 'Details', render: detailsOf },
    {
      key: 'createdAt',
      header: view === 'pending' ? 'Requested' : 'Rejected',
      render: (u) => formatDateTime(view === 'pending' ? u.createdAt : (u.reviewedAt ?? u.updatedAt)),
    },
  ]
  if (view === 'pending') {
    columns.push({
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (u) => (
        <div className="row-actions">
          <button
            type="button"
            className="btn-primary btn-sm"
            onClick={() => setReview({ kind: 'approve', user: u })}
            aria-label={`Approve ${u.name}`}
          >
            Approve
          </button>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => setReview({ kind: 'reject', user: u })}
            aria-label={`Reject ${u.name}`}
          >
            Reject
          </button>
        </div>
      ),
    })
  }

  const total = list.pagination?.total

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h1 className="page__title">Approvals</h1>
          <p className="page__subtitle" role="status">
            {view === 'pending'
              ? total === undefined
                ? 'Sign-up requests waiting for review'
                : total === 0
                  ? 'No requests are waiting for review.'
                  : `${total} request${total === 1 ? '' : 's'} waiting for review, oldest first`
              : 'Requests that were turned down. People can sign up again with the same email.'}
          </p>
        </div>
        <SegmentedControl name="approvals-view" ariaLabel="Show" options={VIEW_OPTIONS} value={view} onChange={changeView} />
      </header>
      {list.error && (
        <p className="banner banner--error" role="alert">
          {list.error}
        </p>
      )}

      <Table
        caption={view === 'pending' ? 'Pending sign-up requests' : 'Rejected sign-up requests'}
        columns={columns}
        rows={list.data ?? []}
        getRowKey={(u) => u._id}
        loading={list.loading && !list.data}
        emptyMessage={view === 'pending' ? 'No requests are waiting for review' : 'No rejected requests'}
        pagination={list.pagination}
        onPageChange={setPage}
      />

      {review?.kind === 'approve' && <ApproveModal user={review.user} onClose={() => setReview(null)} onDone={onDone} />}
      {review?.kind === 'reject' && <RejectModal user={review.user} onClose={() => setReview(null)} onDone={onDone} />}
    </div>
  )
}

export default ApprovalsPage
