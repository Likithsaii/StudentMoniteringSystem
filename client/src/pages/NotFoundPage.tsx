import { Link, useLocation } from 'react-router-dom'
import '../styles/pages.css'

const NotFoundPage = () => {
  const { pathname } = useLocation()

  return (
    <main className="status-page">
      <p className="status-page__code" aria-hidden="true">
        404
      </p>
      <h1 className="status-page__title">Page not found</h1>
      <p className="status-page__text">
        There is no page at <code>{pathname}</code>. It may have moved, or the link may be wrong.
      </p>
      <Link to="/dashboard" className="btn-primary">
        Back to dashboard
      </Link>
    </main>
  )
}

export default NotFoundPage
