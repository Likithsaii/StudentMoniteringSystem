import { Request } from 'express'
import { JwtPayload } from '../types'
import { AppError } from './AppError'
import { objectIdSchema } from './zod'

/** Returns the authenticated user. Routes call verifyToken first, so this is a safety net. */
export const getUser = (req: Request): JwtPayload => {
  if (!req.user) throw new AppError('Authentication required', 401, 'AUTH_REQUIRED')
  return req.user
}

/** Validates a route parameter as an ObjectId and returns it. */
export const parseId = (value: unknown, label = 'id'): string => {
  const result = objectIdSchema.safeParse(value)
  if (!result.success) throw new AppError(`Invalid ${label}`, 400, 'BAD_REQUEST')
  return result.data
}
