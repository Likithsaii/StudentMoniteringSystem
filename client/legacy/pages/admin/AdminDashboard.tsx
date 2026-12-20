import { useAuth } from '../../hooks/useAuth'
import '../../styles/dashboard.css'

const AdminDashboard = () => {
  const { user, logout } = useAuth()

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>Admin Dashboard</h1>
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
            <h3>Total Students</h3>
            <p className="stat-value">—</p>
          </div>
          <div className="stat-card">
            <h3>Total Teachers</h3>
            <p className="stat-value">—</p>
          </div>
          <div className="stat-card">
            <h3>Active Classes</h3>
            <p className="stat-value">—</p>
          </div>
          <div className="stat-card">
            <h3>Today's Attendance</h3>
            <p className="stat-value">—</p>
          </div>
        </section>

        <section className="dashboard-section">
          <h2>Quick Actions</h2>
          <div className="action-grid">
            <button className="action-btn">Manage Users</button>
            <button className="action-btn">Manage Classes</button>
            <button className="action-btn">View Reports</button>
            <button className="action-btn">Announcements</button>
          </div>
        </section>
      </main>
    </div>
  )
}

export default AdminDashboard
