import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { AdminDashboardData, AtRiskStudent } from '../../types'
import { ALERT_LABEL, ALERT_TONE, CHART_COLORS, GRADE_COLORS } from '../../utils/ui'
import Badge from '../ui/Badge'
import ChartCard from './ChartCard'
import StatCard from './StatCard'

// ─── At-risk table ────────────────────────────────────────────────────────────

const riskTone = (val: number | null, threshold: number) =>
  val === null ? 'neutral' : val < threshold ? 'danger' : 'success'

const AtRiskTable = ({ students }: { students: AtRiskStudent[] }) => {
  if (students.length === 0) {
    return (
      <ChartCard title="Students needing attention" empty emptyMessage="All students are above the thresholds. 🎉" />
    )
  }
  return (
    <section className="chart-card" aria-labelledby="at-risk-title">
      <h2 id="at-risk-title" className="chart-card__title">
        Students needing attention
        <span className="chart-card__badge">{students.length}</span>
      </h2>
      <div className="table-wrap">
        <table className="table records-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Roll no.</th>
              <th>Class</th>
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
                  <td>
                    {s.class}-{s.section}
                  </td>
                  <td className="col-num">
                    <Badge tone={riskTone(s.attendancePct, 75)}>
                      {s.attendancePct === null ? '—' : `${s.attendancePct}%`}
                    </Badge>
                  </td>
                  <td className="col-num">
                    <Badge tone={riskTone(s.avgGrade, 40)}>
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
    </section>
  )
}

// ─── Recent alerts ────────────────────────────────────────────────────────────

const RecentAlertsPanel = ({ alerts }: { alerts: AdminDashboardData['recentAlerts'] }) => (
  <section className="chart-card" aria-labelledby="recent-alerts-title">
    <div className="chart-card__header">
      <h2 id="recent-alerts-title" className="chart-card__title">
        Recent unread alerts
      </h2>
      <Link to="/alerts" className="chart-card__link">
        View all
      </Link>
    </div>
    {alerts.length === 0 ? (
      <p className="chart-card__empty">No unread alerts right now.</p>
    ) : (
      <ul className="dash-alert-list">
        {alerts.map((a) => (
          <li key={String(a._id)} className="dash-alert-item">
            <div className="dash-alert-item__head">
              <Badge tone={ALERT_TONE[a.type]}>{ALERT_LABEL[a.type]}</Badge>
              <time className="dash-alert-item__time" dateTime={String(a.createdAt)}>
                {new Date(a.createdAt).toLocaleDateString(undefined, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </time>
            </div>
            <p className="dash-alert-item__message">{a.message}</p>
          </li>
        ))}
      </ul>
    )}
  </section>
)

// ─── Main view ────────────────────────────────────────────────────────────────

const AdminView = ({ data }: { data: AdminDashboardData }) => {
  const { stats, attendanceByClass, gradeDistribution, atRiskStudents, recentAlerts } = data
  const gradedTotal = gradeDistribution.reduce((sum, g) => sum + g.count, 0)

  return (
    <>
      {/* Stat cards */}
      <div className="stat-grid">
        <StatCard label="Total students" value={stats.totalStudents} />
        <StatCard label="Total teachers" value={stats.totalTeachers} />
        <StatCard label="Courses" value={stats.totalCourses} />
        <StatCard
          label="Active alerts"
          value={stats.activeAlerts}
          hint="Unread"
          tone={stats.activeAlerts > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label="Pending approvals"
          value={stats.pendingApprovals}
          hint={stats.pendingApprovals > 0 ? 'Review on the Approvals page' : 'No sign-ups waiting'}
          tone={stats.pendingApprovals > 0 ? 'warning' : 'default'}
        />
      </div>

      {/* Charts */}
      <div className="chart-grid">
        <ChartCard
          title="Attendance by class"
          empty={attendanceByClass.length === 0}
          emptyMessage="No attendance has been recorded yet"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={attendanceByClass} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
              <XAxis dataKey="class" stroke={CHART_COLORS.axis} fontSize={12} />
              <YAxis domain={[0, 100]} unit="%" stroke={CHART_COLORS.axis} fontSize={12} />
              <Tooltip
                formatter={(v) => [`${v}%`, 'Attendance']}
                labelFormatter={(l) => `Class ${l}`}
              />
              <Bar dataKey="percentage" fill={CHART_COLORS.primary} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Grade distribution"
          empty={gradedTotal === 0}
          emptyMessage="No grades have been entered yet"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={gradeDistribution.filter((g) => g.count > 0)}
                dataKey="count"
                nameKey="letter"
                innerRadius="45%"
                outerRadius="75%"
                paddingAngle={2}
              >
                {gradeDistribution
                  .filter((g) => g.count > 0)
                  .map((g) => (
                    <Cell key={g.letter} fill={GRADE_COLORS[g.letter]} />
                  ))}
              </Pie>
              <Tooltip formatter={(value, name) => [value, `Grade ${name}`]} />
              <Legend formatter={(letter) => `Grade ${letter}`} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* At-risk students + recent alerts side by side */}
      <div className="chart-grid">
        <AtRiskTable students={atRiskStudents} />
        <RecentAlertsPanel alerts={recentAlerts} />
      </div>
    </>
  )
}

export default AdminView
