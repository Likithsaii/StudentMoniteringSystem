import { useState } from 'react'
import { useFetch } from '../../hooks/useFetch'
import type { Attendance, AttendanceHistory, Course } from '../../types'
import { formatDate, formatPercent } from '../../utils/format'
import { buildQuery } from '../../utils/query'
import { refObject } from '../../utils/refs'
import { STATUS_TONE } from '../../utils/ui'
import StatCard from '../dashboard/StatCard'
import Badge from '../ui/Badge'
import Table, { type Column } from '../ui/Table'
import AttendanceCalendar from './AttendanceCalendar'

const PAGE_SIZE = 10

const columns: Column<Attendance>[] = [
  { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
  { key: 'course', header: 'Course', render: (r) => refObject<Course>(r.courseId)?.name ?? '—' },
  {
    key: 'status',
    header: 'Status',
    render: (r) => <Badge tone={STATUS_TONE[r.status]}>{r.status[0].toUpperCase() + r.status.slice(1)}</Badge>,
  },
  { key: 'remarks', header: 'Remarks', secondary: true },
]

const AttendanceTab = ({ studentId }: { studentId: string }) => {
  const [page, setPage] = useState(1)
  const { data, loading, error, pagination } = useFetch<AttendanceHistory>(
    `/attendance/student/${studentId}${buildQuery({ page, limit: PAGE_SIZE })}`
  )

  const summary = data?.summary ?? null
  const low = summary !== null && summary.percentage < 75

  return (
    <div className="stack">
      {error && (
        <p className="banner banner--error" role="alert">
          {error}
        </p>
      )}

      <div className="stat-grid">
        <StatCard
          label="Attendance"
          value={formatPercent(summary?.percentage)}
          tone={low ? 'warning' : 'default'}
          hint={low ? 'Below the 75% minimum' : undefined}
        />
        <StatCard label="Present" value={summary?.present ?? '—'} tone="success" />
        <StatCard label="Late" value={summary?.late ?? '—'} />
        <StatCard label="Absent" value={summary?.absent ?? '—'} tone={summary && summary.absent > 0 ? 'danger' : 'default'} />
      </div>

      <AttendanceCalendar studentId={studentId} />

      <section>
        <h3 className="section-title">All records</h3>
        <Table
          caption="Attendance records"
          columns={columns}
          rows={data?.records ?? []}
          getRowKey={(r) => r._id}
          loading={loading && !data}
          emptyMessage="No attendance has been recorded for this student yet"
          pagination={pagination}
          onPageChange={setPage}
        />
      </section>
    </div>
  )
}

export default AttendanceTab
