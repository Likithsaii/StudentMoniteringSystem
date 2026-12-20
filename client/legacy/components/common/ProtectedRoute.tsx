import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import LoadingSpinner from './LoadingSpinner'

interface Props {
  /** If provided, only these roles can access this route */
  allowedRoles?: string[]
  redirectTo?: string
}

/**
 * Wraps private routes. Redirects to /login if unauthenticated.
 * Optionally enforces role-level access.
 */
const ProtectedRoute = ({
  allowedRoles,
  redirectTo = '/login',
}: Props) => {
  const { isAuthenticated, isLoading, user } = useAuth()

  if (isLoading) return <LoadingSpinner />

  if (!isAuthenticated) return <Navigate to={redirectTo} replace />

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />
  }

  return <Outlet />
}

export default ProtectedRoute
