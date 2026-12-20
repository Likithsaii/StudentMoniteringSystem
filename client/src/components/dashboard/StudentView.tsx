import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useAuth } from '../../hooks/useAuth'
import type { CourseAttendanceDetail, CourseGradeDetail, StudentStats, SubjectAverage } from '../../types'
import { getAchievements, getEncouragement } from '../../utils/achievements'
import { formatDate } from '../../utils/format'
import { CHART_COLORS, EXAM_LABEL, GRADE_TONE, STATUS_TONE, subjectColor } from '../../utils/ui'
import Badge from '../ui/Badge'
import ChartCard from './ChartCard'
import ProgressRing from './ProgressRing'

// --- Grade records table ----------------------------------------------------

const GradeRecords = ({ gradeDetails }: { gradeDetails: CourseGradeDetail[] }) => {
  if (gradeDetails.length === 0) {
    return (
      <section className="chart-card" aria-labelledby="grades-records-title">
        <h2 id="grades-records-title" className="chart-card__title">
          My grades
        </h2>
        <p className="chart-card__empty">No grades have been entered yet. Check back after your first exam.</p>
      </section>
    )
  }

  return (
    <section className="chart-card" aria-labelledby="grades-records-title">
      <h2 id="grades-records-title" className="chart-card__title">
        My grades
      </h2>
      <div className="grade-courses">
        {gradeDetails.map((course) => (
          <div key={course.courseId} className="grade-course">
            <div className="grade-course__header">
              <span className="grade-course__name">{course.courseName}</span>
              <span className="grade-course__code">{course.courseCode}</span>
              {course.average !== null && (
                <Badge tone={course.average >= 60 ? 'success' : course.average >= 40 ? 'warning' : 'danger'}>
                  Avg {course.average}%
                </Badge>
              )}
            </div>
            <div className="table-wrap">
              <table className="table records-table">
                <thead>
                  <tr>
                    <th>Exam</th>
                    <th className="col-num">Marks</th>
                    <th className="col-num">Out of</th>
                    <th className="col-num">Score</th>
                    <th className="col-num">Grade</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {course.exams.map((exam, i) => (
                    <tr key={i}>
                      <td>{EXAM_LABEL[exam.examType as keyof typeof EXAM_LABEL] ?? exam.examType}</td>
                      <td className="col-num">{exam.marks}</td>
                      <td className="col-num">{exam.maxMarks}</td>
                      <td className="col-num">
                        <Badge
                          tone={
                            exam.percentage >= 60
                              ? 'success'
                              : exam.percentage >= 40
                                ? 'warning'
                                : 'danger'
                          }
                        >
                          {exam.percentage}%
                        </Badge>
                      </td>
                      <td className="col-num">
                        <Badge tone={GRADE_TONE[exam.gradeLetter as keyof typeof GRADE_TONE] ?? 'neutral'}>
                          {exam.gradeLetter}
                        </Badge>
                      </td>
                      <td>{formatDate(exam.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

// --- Attendance by course ---------------------------------------------------

const AttendanceRecords = ({ attendanceByCourse }: { attendanceByCourse: CourseAttendanceDetail[] }) => {
  if (attendanceByCourse.length === 0) {
    return (
      <section className="chart-card" aria-labelledby="att-records-title">
        <h2 id="att-records-title" className="chart-card__title">
          Attendance by course
        </h2>
        <p className="chart-card__empty">No attendance records yet.</p>
      </section>
    )
  }

  return (
    <section className="chart-card" aria-labelledby="att-records-title">
      <h2 id="att-records-title" className="chart-card__title">
        Attendance by course
      </h2>
      <div className="table-wrap">
        <table className="table records-table">
          <thead>
            <tr>
              <th>Course</th>
              <th className="col-num">Total days</th>
              <th className="col-num">Present</th>
              <th className="col-num">Late</th>
              <th className="col-num">Absent</th>
              <th className="col-num">Attendance %</th>
            </tr>
          </thead>
          <tbody>
            {attendanceByCourse.map((row) => (
              <tr key={row.courseId}>
                <td>{row.courseName}</td>
                <td className="col-num">{row.total}</td>
                <td className="col-num">
                  <Badge tone={STATUS_TONE['present']}>{row.present}</Badge>
                </td>
                <td className="col-num">
                  {row.late > 0 ? <Badge tone={STATUS_TONE['late']}>{row.late}</Badge> : <span>0</span>}
                </td>
                <td className="col-num">
                  {row.absent > 0 ? <Badge tone={STATUS_TONE['absent']}>{row.absent}</Badge> : <span>0</span>}
                </td>
                <td className="col-num">
                  {row.total === 0 ? (
                    <span className="muted">No records yet</span>
                  ) : (
                    <Badge tone={row.percentage >= 75 ? 'success' : 'danger'}>{row.percentage}%</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// --- Main view --------------------------------------------------------------

interface StudentViewProps {
  stats: StudentStats
  gradesBySubject: readonly SubjectAverage[]
  gradeDetails: CourseGradeDetail[]
  attendanceByCourse: CourseAttendanceDetail[]
}

/** The student's own dashboard: friendly greeting, progress rings, badges, a colourful chart and the records. */
const StudentView = ({ stats, gradesBySubject, gradeDetails, attendanceByCourse }: StudentViewProps) => {
  const { user } = useAuth()
  const firstName = user?.name.split(' ')[0] ?? 'there'
  const achievements = getAchievements(stats)

  return (
    <>
      {/* Welcome hero */}
      <section className="hero" aria-label="Welcome">
        <span className="hero__emoji" aria-hidden="true">
          👋
        </span>
        <div>
          <h2 className="hero__title">Hi {firstName}!</h2>
          <p className="hero__text">{getEncouragement(stats)}</p>
        </div>
      </section>

      {/* Progress tiles */}
      <div className="tile-grid">
        <article className="tile tile--sun">
          <ProgressRing value={stats.attendancePercentage} label="Attendance" color="#f59e0b" />
          {stats.attendancePercentage !== null && stats.attendancePercentage < 75 && (
            <p className="tile__hint">Goal is 75%. You're almost there!</p>
          )}
        </article>
        <article className="tile tile--sky">
          <ProgressRing value={stats.averageGrade} label="Average grade" color="#0ea5e9" />
        </article>
        <article className="tile tile--coral">
          <p className="tile__big" aria-hidden="true">
            {stats.unreadAlerts > 0 ? '🔔' : '🎉'}
          </p>
          <p className="tile__value">{stats.unreadAlerts}</p>
          <p className="tile__label">Unread alerts</p>
        </article>
      </div>

      {/* Badges */}
      <section className="chart-card badges" aria-labelledby="badges-title">
        <h2 id="badges-title" className="chart-card__title">
          My badges
        </h2>
        {achievements.length === 0 ? (
          <p className="chart-card__empty">Badges show up here as you do well. Keep going!</p>
        ) : (
          <ul className="badge-list">
            {achievements.map((a) => (
              <li key={a.id} className="badge-card">
                <span className="badge-card__emoji" aria-hidden="true">
                  {a.emoji}
                </span>
                <span className="badge-card__title">{a.title}</span>
                <span className="badge-card__desc">{a.description}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Grades by subject chart */}
      <div className="chart-grid chart-grid--single">
        <ChartCard
          title="My marks by subject"
          empty={gradesBySubject.length === 0}
          emptyMessage="No grades yet"
          emptyHint="Your marks will show up here after your first exam."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={[...gradesBySubject]} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
              <XAxis dataKey="subject" stroke={CHART_COLORS.axis} fontSize={12} />
              <YAxis domain={[0, 100]} unit="%" stroke={CHART_COLORS.axis} fontSize={12} />
              <Tooltip formatter={(value) => [`${value}%`, 'Average']} />
              <Bar dataKey="average" radius={[10, 10, 0, 0]}>
                {gradesBySubject.map((g) => (
                  <Cell key={g.subject} fill={subjectColor(g.subject)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Full grade records */}
      <GradeRecords gradeDetails={gradeDetails} />

      {/* Attendance by course */}
      <AttendanceRecords attendanceByCourse={attendanceByCourse} />
    </>
  )
}

export default StudentView
