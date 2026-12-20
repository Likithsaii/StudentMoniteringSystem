import { useAuth } from '../../hooks/useAuth'
import '../../styles/dashboard.css'

const ParentDashboard = () => {
  const { user, logout } = useAuth()

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>Parent Dashboard</h1>
        <div className="header-actions">
          <span className="user-greeting">Welcome, {user?.firstName}</span>
          <button className="btn-secondary" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="dashboard-content">
        <section className="dashboard-section">
          <h2>My Children</h2>
          <p className="placeholder-text">Your children's profiles will appear here.</p>
        </section>

        <section className="dashboard-section">
          <h2>Recent Activity</h2>
          <p className="placeholder-text">Attendance and grade updates will appear here.</p>
        </section>
      </main>
    </div>
  )
}

export default ParentDashboard
