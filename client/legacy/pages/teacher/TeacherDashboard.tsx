import { useAuth } from '../../hooks/useAuth'
import '../../styles/dashboard.css'

const TeacherDashboard = () => {
  const { user, logout } = useAuth()

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>Teacher Dashboard</h1>
        <div className="header-actions">
          <span className="user-greeting">Welcome, {user?.firstName}</span>
          <button className="btn-secondary" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="dashboard-content">
        <section className="dashboard-section">
          <h2>My Classes</h2>
          <p className="placeholder-text">Your assigned classes will appear here.</p>
        </section>

        <section className="dashboard-section">
          <h2>Quick Actions</h2>
          <div className="action-grid">
            <button className="action-btn">Mark Attendance</button>
            <button className="action-btn">Enter Grades</button>
            <button className="action-btn">Announcements</button>
          </div>
        </section>
      </main>
    </div>
  )
}

export default TeacherDashboard
