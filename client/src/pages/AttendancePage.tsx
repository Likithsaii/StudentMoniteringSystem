import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import api, { getErrorMessage } from '../api/axios'
import Badge from '../components/ui/Badge'
import SegmentedControl, { type SegmentOption } from '../components/ui/SegmentedControl'
import { SkeletonTable } from '../components/ui/Skeleton'
import Table, { type Column } from '../components/ui/Table'
import { useFetch } from '../hooks/useFetch'
import type {
  AttendanceStatus,
  Course,
  CourseAttendanceStats,
  CourseStatsRow,
  DayAttendance,
  Student,
  User,
} from '../types'
import { todayLocalIso } from '../utils/calendar'
import { formatPercent } from '../utils/format'
import { refObject } from '../utils/refs'
import '../styles/pages.css'

const STATUS_OPTIONS: readonly SegmentOption<AttendanceStatus>[] = [
  { value: 'present', label: 'Present', tone: 'success' },
  { value: 'late', label: 'Late', tone: 'warning' },
  { value: 'absent', label: 'Absent', tone: 'danger' },
]

const statsColumns: Column<CourseStatsRow>[] = [
  { key: 'rollNumber', header: 'Roll no.' },
  { key: 'name', header: 'Student' },
  { key: 'total', header: 'Sessions', align: 'right' },
  { key: 'present', header: 'Present', align: 'right' },
  { key: 'late', header: 'Late', align: 'right' },
  { key: 'absent', header: 'Absent', align: 'right' },
  {
    key: 'percentage',
    header: '% present',
    align: 'right',
    render: (r) =>
      r.percentage === null ? (
        '—'
      ) : (
        <Badge tone={r.belowThreshold ? 'danger' : 'success'}>{formatPercent(r.percentage)}</Badge>
      ),
  },
]

type Message = { kind: 'success' | 'error'; text: string }

const AttendancePage = () => {
  const [courseId, setCourseId] = useState('')
  const [date, setDate] = useState(todayLocalIso)
  // The draft remembers which course and date it was built for. The register is only shown when that
  // matches the current selection, so it can never flash defaults or another day's statuses.
  const [draft, setDraft] = useState<{ key: string; statuses: Record<string, AttendanceStatus> }>({
    key: '',
    statuses: {},
  })
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)

  const courses = useFetch<Course[]>('/courses?limit=100')
  const roster = useFetch<Student[]>(courseId ? `/courses/${courseId}/students?limit=100` : null)
  const existing = useFetch<DayAttendance>(courseId && date ? `/attendance/course/${courseId}?date=${date}` : null)
  const stats = useFetch<CourseAttendanceStats>(courseId ? `/attendance/course/${courseId}/stats` : null)

  const selectionKey = `${courseId}|${date}`
  const dataLoaded = Boolean(courseId) && !roster.loading && !existing.loading && !!roster.data && !!existing.data

  // Start the register from what is already saved for this course and date, defaulting to present
  useEffect(() => {
    if (!dataLoaded || !roster.data || !existing.data) return
    const saved = new Map(existing.data.records.map((r) => [r.studentId, r.status]))
    setDraft({
      key: selectionKey,
      statuses: Object.fromEntries(roster.data.map((s) => [s._id, saved.get(s._id) ?? 'present'])),
    })
  }, [dataLoaded, roster.data, existing.data, selectionKey])

  const statuses = draft.statuses
  const setStatuses = (update: (prev: Record<string, AttendanceStatus>) => Record<string, AttendanceStatus>) =>
    setDraft((d) => ({ ...d, statuses: update(d.statuses) }))

  const students = roster.data ?? []
  const alreadyRecorded = (existing.data?.records.length ?? 0) > 0
  // A refetch for the same selection (after saving) keeps the register on screen; a new selection hides it
  const registerReady = draft.key === selectionKey && !!roster.data && !!existing.data

  const counts = students.reduce(
    (acc, s) => {
      acc[statuses[s._id] ?? 'present']++
      return acc
    },
    { present: 0, late: 0, absent: 0 } as Record<AttendanceStatus, number>
  )

  const changeCourse = (id: string) => {
    setCourseId(id)
    setMessage(null)
  }
  const changeDate = (value: string) => {
    setDate(value)
    setMessage(null)
  }
  const markAll = (status: AttendanceStatus) =>
    setStatuses(() => Object.fromEntries(students.map((s) => [s._id, status])))

  const submit = async () => {
    setMessage(null)
    setSubmitting(true)
    try {
      const res = await api.post<{ data: { total: number; created: number; updated: number } }>('/attendance', {
        courseId,
        date,
        records: students.map((s) => ({ studentId: s._id, status: statuses[s._id] ?? 'present' })),
      })
      const { total, created, updated } = res.data.data
      setMessage({
        kind: 'success',
        text: `Attendance saved for ${total} students (${created} new, ${updated} updated).`,
      })
      existing.refetch()
      stats.refetch()
    } catch (err) {
      setMessage({ kind: 'error', text: getErrorMessage(err) })
    } finally {
      setSubmitting(false)
    }
  }

  const statusColumns: Column<Student>[] = [
    { key: 'rollNumber', header: 'Roll no.' },
    { key: 'name', header: 'Student', render: (s) => refObject<User>(s.userId)?.name ?? '—' },
    {
      key: 'status',
      header: 'Attendance',
      render: (s) => (
        <SegmentedControl
          name={`status-${s._id}`}
          ariaLabel={`Attendance for ${refObject<User>(s.userId)?.name ?? s.rollNumber}`}
          options={STATUS_OPTIONS}
          value={statuses[s._id] ?? 'present'}
          onChange={(value) => setStatuses((prev) => ({ ...prev, [s._id]: value }))}
          disabled={submitting}
        />
      ),
    },
  ]

  return (
    <div className="page">
      <header className="page__header">
        <h1 className="page__title">Attendance</h1>
      </header>

      <div className="toolbar">
        <div className="toolbar__filter toolbar__filter--grow">
          <label htmlFor="att-course">Course</label>
          <select id="att-course" value={courseId} onChange={(e) => changeCourse(e.target.value)} disabled={courses.loading}>
            <option value="">{courses.loading ? 'Loading courses…' : 'Select a course'}</option>
            {(courses.data ?? []).map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} ({c.code}) · Class {c.class}-{c.section}
              </option>
            ))}
          </select>
        </div>

        <div className="toolbar__filter">
          <label htmlFor="att-date">Date</label>
          <input
            id="att-date"
            type="date"
            value={date}
            max={todayLocalIso()}
            onChange={(e) => changeDate(e.target.value)}
          />
        </div>
      </div>

      {courses.error && (
        <p className="banner banner--error" role="alert">
          {courses.error}
        </p>
      )}
      {!courses.loading && courses.data?.length === 0 && (
        <p className="empty-note">
          You have no courses yet. Add one on the <Link to="/classes">Classes</Link> page (for a class you are assigned to).
        </p>
      )}

      {!courseId && courses.data && courses.data.length > 0 && (
        <p className="empty-note">Choose a course to take attendance.</p>
      )}

      {courseId && (roster.error || existing.error) && (
        <p className="banner banner--error" role="alert">
          {roster.error ?? existing.error}
        </p>
      )}

      {courseId && !registerReady && !roster.error && !existing.error && (
        <SkeletonTable rows={6} columns={3} label="Loading register" />
      )}

      {registerReady && (
        <section className="register" aria-label="Attendance register">
          {alreadyRecorded && (
            <p className="banner banner--info" role="status">
              Attendance for this date was already recorded. Saving will update it.
            </p>
          )}

          <div className="register__summary">
            <span>
              <strong>{students.length}</strong> students
            </span>
            <Badge tone="success">{counts.present} present</Badge>
            <Badge tone="warning">{counts.late} late</Badge>
            <Badge tone="danger">{counts.absent} absent</Badge>
            <button type="button" className="btn-secondary register__all" onClick={() => markAll('present')} disabled={submitting}>
              Mark all present
            </button>
            <button type="button" className="btn-secondary" onClick={() => markAll('late')} disabled={submitting}>
              Mark all late
            </button>
            <button type="button" className="btn-secondary" onClick={() => markAll('absent')} disabled={submitting}>
              Mark all absent
            </button>
          </div>

          <Table
            caption="Attendance register"
            columns={statusColumns}
            rows={students}
            getRowKey={(s) => s._id}
            emptyMessage="No students are enrolled in this course's class"
          />

          {message && (
            <p className={`banner banner--${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>
              {message.text}
            </p>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={submit}
              disabled={submitting || students.length === 0 || !date}
            >
              {submitting ? 'Saving…' : alreadyRecorded ? 'Update attendance' : 'Submit attendance'}
            </button>
          </div>
        </section>
      )}

      {courseId && (
        <section className="stack" aria-label="Attendance statistics">
          <h2 className="section-title">Attendance statistics</h2>
          {stats.error && (
            <p className="banner banner--error" role="alert">
              {stats.error}
            </p>
          )}
          <Table
            caption="Attendance statistics per student"
            columns={statsColumns}
            rows={stats.data?.students ?? []}
            getRowKey={(r) => r.studentId}
            loading={stats.loading && !stats.data}
            emptyMessage="No students to show"
          />
          {stats.data && <p className="form-hint">Students below {stats.data.threshold}% are highlighted in red.</p>}
        </section>
      )}
    </div>
  )
}

export default AttendancePage
