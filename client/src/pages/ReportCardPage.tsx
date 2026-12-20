import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { SkeletonGroup, SkeletonProfile, SkeletonTable } from '../components/ui/Skeleton'
import { useAuth } from '../hooks/useAuth'
import { useFetch } from '../hooks/useFetch'
import type { ReportCard } from '../types'
import { formatDate, formatDateTime, formatPercent } from '../utils/format'
import { buildQuery } from '../utils/query'
import { ALERT_LABEL, EXAM_LABEL } from '../utils/ui'
import '../styles/report-card.css'

/**
 * A report card laid out for paper: the browser's Print dialog prints it or saves it as PDF.
 * `/students/:id/report-card` for staff and parents, `/report-card` for a student's own.
 */
const ReportCardPage = () => {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const rangeError = from && to && from > to ? '"From" must be on or before "To".' : null
  const base = id ? `/students/${id}/report-card` : '/students/me/report-card'
  const { data, loading, error } = useFetch<ReportCard>(rangeError ? null : `${base}${buildQuery({ from, to })}`)

  const back = id && user?.role !== 'student' ? { to: `/students/${id}`, label: '← Back to student' } : { to: '/dashboard', label: '← Back to dashboard' }
  const low = (value: number | null, threshold: number) => value !== null && value < threshold

  return (
    <div className="report-page">
      <div className="report-toolbar" role="region" aria-label="Report card options">
        <Link to={back.to} className="back-link">
          {back.label}
        </Link>
        <div className="report-toolbar__filters">
          <label>
            From
            <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-invalid={rangeError ? true : undefined} />
          </label>
          <label>
            To
            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-invalid={rangeError ? true : undefined} />
          </label>
          {(from || to) && (
            <button type="button" className="btn-secondary btn-sm" onClick={() => { setFrom(''); setTo('') }}>
              Whole record
            </button>
          )}
        </div>
        <button type="button" className="btn-primary" onClick={() => window.print()} disabled={!data || loading}>
          Print / Save as PDF
        </button>
      </div>

      {rangeError && (
        <p className="banner banner--error report-toolbar__msg" role="alert">
          {rangeError}
        </p>
      )}
      {error && (
        <p className="banner banner--error report-toolbar__msg" role="alert">
          {error}
        </p>
      )}

      {loading && !data && (
        <div className="report-sheet">
          <SkeletonGroup label="Loading report card">
            <SkeletonProfile />
            <SkeletonTable rows={4} columns={5} label="Loading courses" />
          </SkeletonGroup>
        </div>
      )}

      {data && (
        <article className={`report-sheet${loading ? ' is-refreshing' : ''}`} aria-label={`Report card for ${data.student.name}`}>
          <header className="report-head">
            <div>
              <p className="report-head__school">Student Monitoring System</p>
              <h1 className="report-head__title">Student Report Card</h1>
            </div>
            <p className="report-head__period">
              {data.period.from || data.period.to
                ? `${data.period.from ? formatDate(data.period.from) : 'Start'} to ${data.period.to ? formatDate(data.period.to) : 'today'}`
                : 'Whole record to date'}
            </p>
          </header>

          <dl className="report-info">
            <div><dt>Student</dt><dd>{data.student.name}</dd></div>
            <div><dt>Roll number</dt><dd>{data.student.rollNumber}</dd></div>
            <div><dt>Class</dt><dd>{data.student.class}-{data.student.section}</dd></div>
            <div><dt>Date of birth</dt><dd>{formatDate(data.student.dateOfBirth)}</dd></div>
            <div><dt>Parent / guardian</dt><dd>{data.student.parentName ?? '—'}</dd></div>
            <div><dt>Admitted</dt><dd>{formatDate(data.student.admissionDate)}</dd></div>
          </dl>

          <section className="report-summary" aria-label="Summary">
            <div className={`report-summary__item${low(data.overall.attendance?.percentage ?? null, data.thresholds.attendance) ? ' is-low' : ''}`}>
              <span className="report-summary__label">Attendance</span>
              <span className="report-summary__value">{formatPercent(data.overall.attendance?.percentage)}</span>
              <span className="report-summary__hint">
                {data.overall.attendance ? `${data.overall.attendance.present + data.overall.attendance.late} of ${data.overall.attendance.total} sessions` : 'No sessions recorded'}
              </span>
            </div>
            <div className={`report-summary__item${low(data.overall.average, data.thresholds.grade) ? ' is-low' : ''}`}>
              <span className="report-summary__label">Average</span>
              <span className="report-summary__value">{formatPercent(data.overall.average)}</span>
              <span className="report-summary__hint">{data.overall.assessments} assessments</span>
            </div>
            <div className="report-summary__item">
              <span className="report-summary__label">Overall grade</span>
              <span className="report-summary__value">{data.overall.gradeLetter ?? '—'}</span>
              <span className="report-summary__hint">A ≥ 90 · B ≥ 80 · C ≥ 70 · D ≥ 60</span>
            </div>
          </section>

          <section aria-labelledby="rc-courses">
            <h2 id="rc-courses" className="report-section-title">Subjects</h2>
            {data.courses.length === 0 ? (
              <p className="empty-note">No courses for this class yet.</p>
            ) : (
              <table className="report-table">
                <thead>
                  <tr>
                    <th scope="col">Subject</th>
                    <th scope="col">Teacher</th>
                    <th scope="col">Attendance</th>
                    <th scope="col">Assessments</th>
                    <th scope="col" className="num">Average</th>
                    <th scope="col" className="num">Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {data.courses.map((c) => (
                    <tr key={c.courseId}>
                      <th scope="row">
                        {c.name}
                        <span className="report-table__code">{c.code}</span>
                      </th>
                      <td>{c.teacher ?? '—'}</td>
                      <td className={low(c.attendance?.percentage ?? null, data.thresholds.attendance) ? 'is-low' : undefined}>
                        {c.attendance ? (
                          <>
                            {formatPercent(c.attendance.percentage)}
                            <span className="report-table__sub">
                              {c.attendance.present} P · {c.attendance.late} L · {c.attendance.absent} A
                            </span>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {c.grades.length === 0 ? (
                          '—'
                        ) : (
                          <ul className="report-table__grades">
                            {c.grades.map((g, i) => (
                              <li key={i}>
                                {EXAM_LABEL[g.examType]}: {g.marks}/{g.maxMarks} ({g.gradeLetter})
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className={`num${low(c.average, data.thresholds.grade) ? ' is-low' : ''}`}>{formatPercent(c.average)}</td>
                      <td className="num report-table__letter">{c.gradeLetter ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section aria-labelledby="rc-notes">
            <h2 id="rc-notes" className="report-section-title">Notes and alerts</h2>
            {data.alerts.recent.length === 0 ? (
              <p className="empty-note">No alerts have been raised for this student.</p>
            ) : (
              <ul className="report-notes">
                {data.alerts.recent.map((a, i) => (
                  <li key={i}>
                    <strong>{ALERT_LABEL[a.type]}</strong> · {formatDate(a.createdAt)}: {a.message}
                  </li>
                ))}
              </ul>
            )}
            {data.alerts.total > data.alerts.recent.length && (
              <p className="report-footnote">Showing the latest {data.alerts.recent.length} of {data.alerts.total} alerts.</p>
            )}
          </section>

          <footer className="report-foot">
            <div className="report-signatures">
              <span>Class teacher</span>
              <span>Principal</span>
              <span>Parent / guardian</span>
            </div>
            <p className="report-footnote">
              Highlighted values are below the school minimums ({data.thresholds.attendance}% attendance,{' '}
              {data.thresholds.grade}% average). Attendance counts present and late. Generated {formatDateTime(data.generatedAt)}.
            </p>
          </footer>
        </article>
      )}
    </div>
  )
}

export default ReportCardPage
