import { Outlet } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useExperience } from '../../hooks/useExperience'
import Navbar from './Navbar'
import Sidebar from './Sidebar'

const Layout = () => {
  const { user } = useAuth()
  useExperience(user?.role)

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Navbar />
      <div className="app-body">
        <Sidebar />
        <main id="main-content" className="app-main">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default Layout
