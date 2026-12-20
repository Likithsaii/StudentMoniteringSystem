import { useAuth } from './useAuth'
import { Role } from '../types'

/**
 * Returns a hasRole() helper that components use to conditionally
 * render UI based on the current user's role.
 *
 * Usage:
 *   const { hasRole } = useRBAC()
 *   {hasRole(Role.ADMIN) && <AdminPanel />}
 */
export const useRBAC = () => {
  const { user } = useAuth()

  const hasRole = (...roles: Role[]): boolean => {
    if (!user) return false
    return roles.includes(user.role as Role)
  }

  return { hasRole, role: user?.role }
}
