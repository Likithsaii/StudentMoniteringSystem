import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import ForbiddenPage from '../pages/ForbiddenPage'
import type { Role } from '../types'
import Loader from './ui/Loader'

interface ProtectedRouteProps {
  /** When set, only these roles may pass. Omit to allow any logged-in user. */
  allowedRoles?: readonly Role[]
}

/** Layout route: renders the nested routes only if the user is logged in (and allowed). */
const ProtectedRoute = ({ allowedRoles }: ProtectedRouteProps) => {
  const { user, loading } = useAuth()
  const location = useLocation()

  // Wait for the session check, otherwise a logged-in user is bounced to /login on refresh
  if (loading) return <Loader fullPage />

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />

  // Wrong role: say so clearly (the API would answer 403 too) instead of silently redirecting
  if (allowedRoles && !allowedRoles.includes(user.role)) return <ForbiddenPage />

  return <Outlet />
}

export default ProtectedRoute
