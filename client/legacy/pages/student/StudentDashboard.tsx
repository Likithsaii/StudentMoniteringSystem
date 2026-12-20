import { useAuth } from '../../hooks/useAuth'
import '../../styles/dashboard.css'

const StudentDashboard = () => {
  const { user, logout } = useAuth()

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>My Dashboard</h1>
        <div className="header-actions">
          <span className="user-greeting">Welcome, {user?.firstName}</span>
          <button className="btn-secondary" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="dashboard-content">
        <section className="stats-grid">
          <div className="stat-card">
            <h3>Attendance Rate</h3>
            <p className="stat-value">—%</p>
          </div>
          <div className="stat-card">
            <h3>Average Grade</h3>
            <p className="stat-value">—%</p>
          </div>
        </section>

        <section className="dashboard-section">
          <h2>My Subjects</h2>
          <p className="placeholder-text">Your enrolled subjects will appear here.</p>
        </section>
      </main>
    </div>
  )
}

export default StudentDashboard
