import { Link } from 'react-router-dom'
import type { CourseAttendanceDetail, CourseGradeDetail, ParentDashboardData } from '../../types'
import { formatDate } from '../../utils/format'
import { EXAM_LABEL, GRADE_TONE, STATUS_TONE } from '../../utils/ui'
import Badge from '../ui/Badge'
import AlertList from './AlertList'

// ─── Status badge (accessible: symbol + word + colour) ───────────────────────

type Level = 'good' | 'ok' | 'bad' | 'none'
const LEVEL_WORD: Record<Level, string> = { good: 'Good', ok: 'Could be better', bad: 'Needs attention', none: 'No records yet' }
const LEVEL_MARK: Record<Level, string> = { good: '✔', ok: '!', bad: '▲', none: '–' }
const attendanceLevel = (v: number | null): Level => (v === null ? 'none' : v >= 75 ? 'good' : 'bad')
const gradeLevel = (v: number | null): Level => (v === null ? 'none' : v >= 60 ? 'good' : v >= 40 ? 'ok' : 'bad')

const Status = ({ level }: { level: Level }) => (
  <span className={`status status--${level}`}>
    <span aria-hidden="true">{LEVEL_MARK[level]}</span> {LEVEL_WORD[level]}
  </span>
)

// ─── Grades per course ────────────────────────────────────────────────────────

const GradesSection = ({ gradeDetails }: { gradeDetails: CourseGradeDetail[] }) => {
  if (gradeDetails.length === 0) return null

  return (
    <section className="simple-card" aria-labelledby="parent-grades-detail">
      <h3 id="parent-grades-detail" className="simple-card__heading">
        Grades by exam
      </h3>
      <div className="grade-courses grade-courses--parent">
        {gradeDetails.map((course) => (
          <div key={course.courseId} className="grade-course-parent">
            <div className="grade-course-parent__header">
              <strong>{course.courseName}</strong>
              <span className="grade-course-parent__code">{course.courseCode}</span>
              {course.average !== null && (
                <Badge tone={course.average >= 60 ? 'success' : course.average >= 40 ? 'warning' : 'danger'}>
                  Average: {course.average}%
                </Badge>
              )}
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>Exam</th>
                  <th>Marks</th>
                  <th>Score</th>
                  <th>Grade</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {course.exams.map((exam, i) => (
                  <tr key={i}>
                    <td data-label="Exam">
                      {EXAM_LABEL[exam.examType as keyof typeof EXAM_LABEL] ?? exam.examType}
                    </td>
                    <td data-label="Marks">
                      {exam.marks} / {exam.maxMarks}
                    </td>
                    <td data-label="Score">
                      <Badge
                        tone={
                          exam.percentage >= 60 ? 'success' : exam.percentage >= 40 ? 'warning' : 'danger'
                        }
                      >
                        {exam.percentage}%
                      </Badge>
                    </td>
                    <td data-label="Grade">
                      <Badge tone={GRADE_TONE[exam.gradeLetter as keyof typeof GRADE_TONE] ?? 'neutral'}>
                        {exam.gradeLetter}
                      </Badge>
                    </td>
                    <td data-label="Date">{formatDate(exam.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </section>
  )
}

// ─── Attendance per course ────────────────────────────────────────────────────

const AttendanceSection = ({ attendanceByCourse }: { attendanceByCourse: CourseAttendanceDetail[] }) => {
  if (attendanceByCourse.length === 0) return null

  return (
    <section className="simple-card" aria-labelledby="parent-att-detail">
      <h3 id="parent-att-detail" className="simple-card__heading">
        Attendance by course
      </h3>
      <ul className="att-course-list">
        {attendanceByCourse.map((row) => {
          const noRecords = row.total === 0
          const level = noRecords ? 'none' : attendanceLevel(row.percentage)
          return (
            <li key={row.courseId} className="att-course-item">
              <div className="att-course-item__row">
                <span className="att-course-item__name">{row.courseName}</span>
                <Status level={level} />
                {!noRecords && <strong>{row.percentage}%</strong>}
              </div>
              <div className="meter__track" aria-hidden="true">
                <div
                  className={`meter__fill meter__fill--${level}`}
                  style={{ width: `${noRecords ? 0 : Math.max(0, Math.min(100, row.percentage))}%` }}
                />
              </div>
              {noRecords ? (
                <p className="att-course-item__total">Attendance has not been marked for this course yet.</p>
              ) : (
              <div className="att-course-item__counts">
                <span>
                  <Badge tone={STATUS_TONE['present']}>{row.present} present</Badge>
                </span>
                {row.late > 0 && (
                  <span>
                    <Badge tone={STATUS_TONE['late']}>{row.late} late</Badge>
                  </span>
                )}
                <span>
                  <Badge tone={STATUS_TONE['absent']}>{row.absent} absent</Badge>
                </span>
                <span className="att-course-item__total">of {row.total} days</span>
              </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// ─── Marks by subject meter list ─────────────────────────────────────────────

const SubjectMeters = ({ gradesBySubject }: { gradesBySubject: ParentDashboardData['gradesBySubject'] }) => {
  if (gradesBySubject.length === 0) return null
  return (
    <section className="simple-card" aria-labelledby="parent-subjects">
      <h3 id="parent-subjects" className="simple-card__heading">
        Marks by subject
      </h3>
      <ul className="meter-list">
        {gradesBySubject.map((g) => (
          <li key={g.subject} className="meter">
            <div className="meter__row">
              <span>{g.subject}</span>
              <strong>{g.average}%</strong>
            </div>
            <div className="meter__track" aria-hidden="true">
              <div
                className={`meter__fill meter__fill--${gradeLevel(g.average)}`}
                style={{ width: `${Math.max(0, Math.min(100, g.average))}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

// ─── Main view ────────────────────────────────────────────────────────────────

interface ParentViewProps {
  data: ParentDashboardData
  onSelectChild: (studentId: string) => void
}

const ParentView = ({ data, onSelectChild }: ParentViewProps) => {
  if (data.children.length === 0) {
    return (
      <p className="dashboard-note">
        No student is linked to your account yet. Ask the school administrator to link your child.
      </p>
    )
  }

  const child = data.children.find((c) => c.studentId === data.selectedStudentId) ?? data.children[0]
  const { attendancePercentage: att, averageGrade: avg, unreadAlerts } = data.stats

  return (
    <>
      {/* Child selector — only shown when there are multiple children */}
      {data.children.length > 1 && (
        <div role="group" aria-label="Choose a child" className="child-picker">
          {data.children.map((c) => (
            <button
              key={c.studentId}
              type="button"
              className="child-picker__btn"
              aria-pressed={c.studentId === child.studentId}
              onClick={() => onSelectChild(c.studentId)}
            >
              {c.name}
              <span className="child-picker__meta">
                Class {c.class}-{c.section}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Child profile card */}
      <section className="simple-card" aria-labelledby="parent-child-name">
        <h2 id="parent-child-name" className="simple-card__title">
          {child.name}
        </h2>
        <p className="simple-card__meta">
          Class {child.class}-{child.section} · Roll number {child.rollNumber}
        </p>
      </section>

      {/* Summary cards */}
      <div className="simple-grid">
        <section className="simple-card" aria-labelledby="parent-att">
          <h3 id="parent-att" className="simple-card__heading">
            Attendance
          </h3>
          <Status level={attendanceLevel(att)} />
          <p className="simple-card__sentence">
            {att === null
              ? 'No attendance has been recorded yet.'
              : `${child.name} was present on ${att}% of school days.`}
          </p>
        </section>

        <section className="simple-card" aria-labelledby="parent-marks">
          <h3 id="parent-marks" className="simple-card__heading">
            Marks
          </h3>
          <Status level={gradeLevel(avg)} />
          <p className="simple-card__sentence">
            {avg === null ? 'No marks have been entered yet.' : `The average mark is ${avg}%.`}
          </p>
        </section>

        <section className="simple-card" aria-labelledby="parent-alerts-card">
          <h3 id="parent-alerts-card" className="simple-card__heading">
            Alerts
          </h3>
          <Status level={unreadAlerts > 0 ? 'bad' : 'good'} />
          <p className="simple-card__sentence">
            {unreadAlerts > 0
              ? `You have ${unreadAlerts} new ${unreadAlerts === 1 ? 'alert' : 'alerts'} from school.`
              : 'There are no new alerts.'}
          </p>
        </section>
      </div>

      {/* Quick-action links */}
      {data.selectedStudentId && (
        <div className="big-actions">
          <Link to={`/students/${data.selectedStudentId}`} className="big-action">
            See full profile
          </Link>
          <Link to={`/students/${data.selectedStudentId}/report-card`} className="big-action">
            Open report card
          </Link>
        </div>
      )}

      {/* Subject meter bars */}
      <SubjectMeters gradesBySubject={data.gradesBySubject} />

      {/* Detailed grades per course */}
      <GradesSection gradeDetails={data.gradeDetails} />

      {/* Attendance detail per course */}
      <AttendanceSection attendanceByCourse={data.attendanceByCourse} />

      {/* Alert list */}
      <AlertList alerts={data.alerts} />
    </>
  )
}

export default ParentView
