import { Link } from 'react-router-dom'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { AtRiskStudent, TeacherCourseRow, TeacherDashboardData } from '../../types'
import { formatShortDate } from '../../utils/format'
import { CHART_COLORS } from '../../utils/ui'
import Badge from '../ui/Badge'
import ChartCard from './ChartCard'
import StatCard from './StatCard'

// ─── Courses breakdown table ──────────────────────────────────────────────────

const CoursesTable = ({ courses }: { courses: TeacherCourseRow[] }) => {
  if (courses.length === 0) {
    return <ChartCard title="My courses" empty emptyMessage="You have no courses assigned yet." emptyHint="Ask an administrator to assign you to a class on the Classes page." />
  }
  return (
    <section className="chart-card" aria-labelledby="courses-title">
      <h2 id="courses-title" className="chart-card__title">
        My courses — today's snapshot
      </h2>
      <div className="table-wrap">
        <table className="table records-table">
          <thead>
            <tr>
              <th>Course</th>
              <th>Class</th>
              <th className="col-num">Students</th>
              <th className="col-num">Marked / Total</th>
              <th className="col-num">Present</th>
              <th className="col-num">Late</th>
              <th className="col-num">Absent</th>
              <th className="col-num">Status</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => {
              const markedCount = c.presentToday + c.lateToday + c.absentToday
              return (
                <tr key={c.courseId}>
                  <td>
                    <span className="course-name">{c.name}</span>
                    <span className="course-code">{c.code}</span>
                  </td>
                  <td>
                    {c.class}-{c.section}
                  </td>
                  <td className="col-num">{c.studentCount}</td>
                  {/* Marked / Total — shows partial marking if teacher only marked some students */}
                  <td className="col-num">
                    {c.markedToday ? (
                      <span className={markedCount < c.studentCount ? 'col-warn' : ''}>
                        {markedCount} / {c.studentCount}
                      </span>
                    ) : (
                      <span className="col-dash">—</span>
                    )}
                  </td>
                  {/* Present: only use badge when value > 0 */}
                  <td className="col-num">
                    {c.markedToday ? (
                      c.presentToday > 0 ? (
                        <Badge tone="success">{c.presentToday}</Badge>
                      ) : (
                        <span>0</span>
                      )
                    ) : (
                      <span className="col-dash">—</span>
                    )}
                  </td>
                  <td className="col-num">
                    {c.markedToday ? (
                      c.lateToday > 0 ? (
                        <Badge tone="warning">{c.lateToday}</Badge>
                      ) : (
                        <span>0</span>
                      )
                    ) : (
                      <span className="col-dash">—</span>
                    )}
                  </td>
                  <td className="col-num">
                    {c.markedToday ? (
                      c.absentToday > 0 ? (
                        <Badge tone="danger">{c.absentToday}</Badge>
                      ) : (
                        <span>0</span>
                      )
                    ) : (
                      <span className="col-dash">—</span>
                    )}
                  </td>
                  <td className="col-num">
                    {c.markedToday ? (
                      markedCount < c.studentCount ? (
                        <Badge tone="warning">Partial</Badge>
                      ) : (
                        <Badge tone="success">Done</Badge>
                      )
                    ) : (
                      <Badge tone="neutral">Pending</Badge>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// ─── At-risk students ─────────────────────────────────────────────────────────

const AtRiskPanel = ({ students }: { students: AtRiskStudent[] }) => (
  <section className="chart-card" aria-labelledby="teacher-at-risk-title">
    <div className="chart-card__header">
      <h2 id="teacher-at-risk-title" className="chart-card__title">
        Students needing attention
        {students.length > 0 && <span className="chart-card__badge">{students.length}</span>}
      </h2>
    </div>
    {students.length === 0 ? (
      <p className="chart-card__empty">All your students are above the thresholds. 🎉</p>
    ) : (
      <div className="table-wrap">
        <table className="table records-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Roll no.</th>
              <th className="col-num">Attendance</th>
              <th className="col-num">Avg grade</th>
              <th>Issues</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => {
              const lowAtt = s.attendancePct !== null && s.attendancePct < 75
              const lowGrade = s.avgGrade !== null && s.avgGrade < 40
              return (
                <tr key={s.studentId}>
                  <td>
                    <Link to={`/students/${s.studentId}`} className="table-link">
                      {s.name}
                    </Link>
                  </td>
                  <td>{s.rollNumber}</td>
                  <td className="col-num">
                    <Badge tone={lowAtt ? 'danger' : 'success'}>
                      {s.attendancePct === null ? '—' : `${s.attendancePct}%`}
                    </Badge>
                  </td>
                  <td className="col-num">
                    <Badge tone={lowGrade ? 'danger' : 'success'}>
                      {s.avgGrade === null ? '—' : `${s.avgGrade}%`}
                    </Badge>
                  </td>
                  <td className="issue-tags">
                    {lowAtt && <Badge tone="warning">Low attendance</Badge>}
                    {lowGrade && <Badge tone="danger">Low grade</Badge>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )}
  </section>
)

// ─── Main view ────────────────────────────────────────────────────────────────

const TeacherView = ({ data }: { data: TeacherDashboardData }) => {
  const { stats, attendanceTrend, courses, atRiskStudents } = data

  return (
    <>
      {/* Stat cards */}
      <div className="stat-grid">
        <StatCard label="My courses" value={stats.myCourses} />
        <StatCard
          label="Today's attendance"
          value={stats.myCourses === 0 ? '—' : stats.markedToday ? 'All marked' : 'Pending'}
          hint={
            stats.myCourses === 0
              ? undefined
              : `${stats.coursesMarkedToday} of ${stats.myCourses} courses marked`
          }
          tone={stats.myCourses === 0 ? 'default' : stats.markedToday ? 'success' : 'warning'}
        />
        <StatCard
          label="Pending grades"
          value={stats.pendingGrades}
          hint="Students with no grade recorded yet"
          tone={stats.pendingGrades > 0 ? 'warning' : 'default'}
        />
      </div>

      {/* Attendance trend chart */}
      <div className="chart-grid chart-grid--single">
        <ChartCard
          title="Attendance trend — last 30 days"
          empty={attendanceTrend.length === 0}
          emptyMessage="No attendance recorded in the last 30 days"
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={attendanceTrend} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                stroke={CHART_COLORS.axis}
                fontSize={12}
                minTickGap={24}
              />
              <YAxis domain={[0, 100]} unit="%" stroke={CHART_COLORS.axis} fontSize={12} />
              <Tooltip
                labelFormatter={(label) => formatShortDate(String(label))}
                formatter={(value) => [`${value}%`, 'Attendance']}
              />
              <Line
                type="monotone"
                dataKey="percentage"
                stroke={CHART_COLORS.primary}
                strokeWidth={2}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Courses breakdown */}
      <CoursesTable courses={courses} />

      {/* At-risk students */}
      <AtRiskPanel students={atRiskStudents} />
    </>
  )
}

export default TeacherView
