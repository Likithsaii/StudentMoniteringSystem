import { Request, Response, NextFunction } from 'express'
import { Role } from '../types'
import { AppError } from '../utils/response.utils'

/**
 * Role-based access control factory.
 *
 * Usage:
 *   router.get('/admin-only', authenticate, requireRole(Role.ADMIN), handler)
 *   router.get('/staff',      authenticate, requireRole(Role.ADMIN, Role.TEACHER), handler)
 */
export const requireRole = (...roles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError('Not authenticated', 401)
    }
    if (!roles.includes(req.user.role as Role)) {
      throw new AppError(
        `Access denied. Requires one of: ${roles.join(', ')}`,
        403
      )
    }
    next()
  }
}
