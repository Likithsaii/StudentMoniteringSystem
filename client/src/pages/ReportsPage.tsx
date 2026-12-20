import { useMemo, useState, type ReactNode } from 'react'
import Badge from '../components/ui/Badge'
import Table, { type Column } from '../components/ui/Table'
import { useFetch } from '../hooks/useFetch'
import type {
  AttendanceReportRow,
  Course,
  GradeReportRow,
  PerformanceReportRow,
  ReportResult,
  ReportType,
  StudentFilters,
} from '../types'
import { toCsv, downloadCsv, safeFileName, type CsvColumn } from '../utils/csv'
import { formatPercent } from '../utils/format'
import { letterFor } from '../utils/grades'
import { buildQuery } from '../utils/query'
import { EXAM_LABEL, GRADE_TONE } from '../utils/ui'
import '../styles/pages.css'

const PREVIEW_PAGE_SIZE = 25

/** One definition per column feeds both the on-screen table and the CSV, so they always match. */
interface ReportColumn<T> {
  key: string
  header: string
  csv: (row: T) => string | number | null
  render?: (row: T) => ReactNode
  align?: 'left' | 'center' | 'right'
}

const pctBadge = (value: number | null, threshold: number): ReactNode =>
  value === null ? '—' : <Badge tone={value < threshold ? 'danger' : 'success'}>{formatPercent(value)}</Badge>

const ATTENDANCE_COLUMNS: ReportColumn<AttendanceReportRow>[] = [
  { key: 'rollNumber', header: 'Roll no.', csv: (r) => r.rollNumber },
  { key: 'name', header: 'Student', csv: (r) => r.name },
  { key: 'class', header: 'Class', csv: (r) => `${r.class}-${r.section}` },
  { key: 'total', header: 'Sessions', align: 'right', csv: (r) => r.total },
  { key: 'present', header: 'Present', align: 'right', csv: (r) => r.present },
  { key: 'late', header: 'Late', align: 'right', csv: (r) => r.late },
  { key: 'absent', header: 'Absent', align: 'right', csv: (r) => r.absent },
  { key: 'percentage', header: 'Attendance %', align: 'right', csv: (r) => r.percentage, render: (r) => pctBadge(r.percentage, 75) },
]

const GRADE_COLUMNS: ReportColumn<GradeReportRow>[] = [
  { key: 'course', header: 'Course', csv: (r) => r.course },
  { key: 'code', header: 'Code', csv: (r) => r.code },
  { key: 'class', header: 'Class', csv: (r) => `${r.class}-${r.section}` },
  { key: 'examType', header: 'Exam', csv: (r) => EXAM_LABEL[r.examType], render: (r) => EXAM_LABEL[r.examType] },
  { key: 'count', header: 'Grades', align: 'right', csv: (r) => r.count },
  {
    key: 'average',
    header: 'Average %',
    align: 'right',
    csv: (r) => r.average,
    render: (r) => <Badge tone={GRADE_TONE[letterFor(r.average)]}>{formatPercent(r.average)}</Badge>,
  },
  { key: 'highest', header: 'Highest %', align: 'right', csv: (r) => r.highest },
  { key: 'lowest', header: 'Lowest %', align: 'right', csv: (r) => r.lowest },
  { key: 'failing', header: 'Below 40%', align: 'right', csv: (r) => r.failing },
]

const PERFORMANCE_COLUMNS: ReportColumn<PerformanceReportRow>[] = [
  { key: 'rollNumber', header: 'Roll no.', csv: (r) => r.rollNumber },
  { key: 'name', header: 'Student', csv: (r) => r.name },
  { key: 'class', header: 'Class', csv: (r) => `${r.class}-${r.section}` },
  {
    key: 'attendance',
    header: 'Attendance %',
    align: 'right',
    csv: (r) => r.attendancePercentage,
    render: (r) => pctBadge(r.attendancePercentage, 75),
  },
  { key: 'average', header: 'Average grade %', align: 'right', csv: (r) => r.averageGrade, render: (r) => pctBadge(r.averageGrade, 40) },
  {
    key: 'letter',
    header: 'Grade',
    align: 'center',
    csv: (r) => r.gradeLetter,
    render: (r) => (r.gradeLetter ? <Badge tone={GRADE_TONE[r.gradeLetter]}>{r.gradeLetter}</Badge> : '—'),
  },
  { key: 'unread', header: 'Unread alerts', align: 'right', csv: (r) => r.unreadAlerts },
  {
    key: 'status',
    header: 'Status',
    csv: (r) => (r.atRisk ? 'At risk' : 'On track'),
    render: (r) => <Badge tone={r.atRisk ? 'danger' : 'success'}>{r.atRisk ? 'At risk' : 'On track'}</Badge>,
  },
]

const REPORTS: Record<ReportType, { label: string; description: string }> = {
  attendance: { label: 'Attendance Summary', description: 'Sessions and attendance percentage per student.' },
  grades: { label: 'Grade Summary', description: 'Average, highest and lowest marks per course and exam type.' },
  performance: { label: 'Student Performance', description: 'Attendance and grades side by side, with students at risk flagged.' },
}

/** Pairs a report's rows with its columns so the generic code below stays fully typed. */
type Prepared<T> = { rows: T[]; columns: ReportColumn<T>[]; getKey: (row: T) => string }

/** Checked against the concrete row type, then widened once for the generic table/CSV code. */
const typed = <T,>(rows: T[], columns: ReportColumn<T>[], getKey: (row: T) => string): Prepared<object> =>
  ({ rows, columns, getKey }) as unknown as Prepared<object>

const prepare = (report: ReportResult): Prepared<object> => {
  switch (report.type) {
    case 'attendance':
      return typed(report.rows, ATTENDANCE_COLUMNS, (r) => r.studentId)
    case 'grades':
      return typed(report.rows, GRADE_COLUMNS, (r) => `${r.courseId}:${r.examType}`)
    case 'performance':
      return typed(report.rows, PERFORMANCE_COLUMNS, (r) => r.studentId)
  }
}

const ReportsPage = () => {
  const [type, setType] = useState<ReportType>('attendance')
  const [cls, setCls] = useState('')
  const [section, setSection] = useState('')
  const [courseId, setCourseId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)

  const filters = useFetch<StudentFilters>('/students/filters')
  const courses = useFetch<Course[]>('/courses?limit=100')

  const rangeError = from && to && from > to ? '"From" must be on or before "To".' : null
  const url = rangeError ? null : `/reports/${type}${buildQuery({ class: cls, section, courseId, from, to })}`
  const report = useFetch<ReportResult>(url)

  // Ignore a response for a different report type while the new one loads
  const current = report.data && report.data.type === type ? report.data : null
  const prepared = useMemo(() => (current ? prepare(current) : null), [current])

  const update = (setter: (v: string) => void) => (value: string) => {
    setter(value)
    setPage(1)
  }

  const exportCsv = () => {
    if (!prepared) return
    const csvColumns: CsvColumn<object>[] = prepared.columns.map((c) => ({ header: c.header, value: c.csv }))
    const course = courses.data?.find((c) => c._id === courseId)
    const parts = [
      REPORTS[type].label,
      cls && `class-${cls}`,
      section && `section-${section}`,
      course?.code,
      from && `from-${from}`,
      to && `to-${to}`,
    ].filter(Boolean)
    downloadCsv(safeFileName(parts.join('_')), toCsv(csvColumns, prepared.rows))
  }

  const rows = prepared?.rows ?? []
  const pages = Math.max(1, Math.ceil(rows.length / PREVIEW_PAGE_SIZE))
  const safePage = Math.min(page, pages)
  const visible = rows.slice((safePage - 1) * PREVIEW_PAGE_SIZE, safePage * PREVIEW_PAGE_SIZE)
  const tableColumns: Column<object>[] = (prepared?.columns ?? []).map((c) => ({
    key: c.key,
    header: c.header,
    align: c.align,
    render: c.render ?? ((row) => {
      const v = c.csv(row)
      return v === null || v === '' ? '—' : v
    }),
  }))

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h1 className="page__title">Reports</h1>
          <p className="page__subtitle">{REPORTS[type].description}</p>
        </div>
        <button type="button" className="btn-primary" onClick={exportCsv} disabled={!prepared || rows.length === 0 || report.loading}>
          Export CSV
        </button>
      </header>

      <div className="toolbar">
        <div className="toolbar__filter toolbar__filter--grow">
          <label htmlFor="report-type">Report</label>
          <select id="report-type" value={type} onChange={(e) => update((v) => setType(v as ReportType))(e.target.value)}>
            {(Object.keys(REPORTS) as ReportType[]).map((t) => (
              <option key={t} value={t}>
                {REPORTS[t].label}
              </option>
            ))}
          </select>
        </div>

        <div className="toolbar__filter">
          <label htmlFor="report-class">Class</label>
          <select id="report-class" value={cls} onChange={(e) => update(setCls)(e.target.value)}>
            <option value="">All classes</option>
            {filters.data?.classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="toolbar__filter">
          <label htmlFor="report-section">Section</label>
          <select id="report-section" value={section} onChange={(e) => update(setSection)(e.target.value)}>
            <option value="">All sections</option>
            {filters.data?.sections.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="toolbar__filter toolbar__filter--grow">
          <label htmlFor="report-course">Course</label>
          <select id="report-course" value={courseId} onChange={(e) => update(setCourseId)(e.target.value)}>
            <option value="">All courses</option>
            {courses.data?.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} ({c.code}) · {c.class}-{c.section}
              </option>
            ))}
          </select>
        </div>

        <div className="toolbar__filter">
          <label htmlFor="report-from">From</label>
          <input
            id="report-from"
            type="date"
            value={from}
            max={to || undefined}
            aria-invalid={rangeError ? true : undefined}
            onChange={(e) => update(setFrom)(e.target.value)}
          />
        </div>

        <div className="toolbar__filter">
          <label htmlFor="report-to">To</label>
          <input
            id="report-to"
            type="date"
            value={to}
            min={from || undefined}
            aria-invalid={rangeError ? true : undefined}
            onChange={(e) => update(setTo)(e.target.value)}
          />
        </div>
      </div>

      {rangeError && (
        <p className="banner banner--error" role="alert">
          {rangeError}
        </p>
      )}
      {report.error && (
        <p className="banner banner--error" role="alert">
          {report.error}
        </p>
      )}

      {!rangeError && (
        <section className="stack" aria-label="Report preview">
          {prepared && (
            <p className="empty-note" role="status">
              {rows.length} {rows.length === 1 ? 'row' : 'rows'}
              {rows.length > PREVIEW_PAGE_SIZE && ` · preview shows ${PREVIEW_PAGE_SIZE} per page, Export CSV includes all`}
            </p>
          )}
          <Table
            caption={`${REPORTS[type].label} preview`}
            columns={tableColumns.length ? tableColumns : [{ key: 'loading', header: '' }]}
            rows={visible}
            getRowKey={(row) => prepared!.getKey(row)}
            loading={report.loading && !current}
            skeletonRows={8}
            emptyMessage="No data matches these filters"
            pagination={{ total: rows.length, page: safePage, limit: PREVIEW_PAGE_SIZE, pages }}
            onPageChange={setPage}
          />
        </section>
      )}
    </div>
  )
}

export default ReportsPage
