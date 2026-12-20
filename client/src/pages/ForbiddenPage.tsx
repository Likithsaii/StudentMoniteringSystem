import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { ROLE_LABEL } from '../utils/ui'
import '../styles/pages.css'

/** Shown inside the app shell when a logged-in user opens a page their role may not see. */
const ForbiddenPage = () => {
  const { user } = useAuth()

  return (
    <div className="status-page status-page--inline">
      <p className="status-page__code" aria-hidden="true">
        403
      </p>
      <h1 className="status-page__title">You do not have access to this page</h1>
      <p className="status-page__text">
        {user ? `Your account (${ROLE_LABEL[user.role]}) is not allowed to open it.` : 'Your account is not allowed to open it.'}{' '}
        If you think this is a mistake, contact the school administrator.
      </p>
      <Link to="/dashboard" className="btn-primary">
        Back to dashboard
      </Link>
    </div>
  )
}

export default ForbiddenPage
