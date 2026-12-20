import { RequestHandler } from 'express'
import { TokenExpiredError } from 'jsonwebtoken'
import { Role } from '../types'
import { AppError } from '../utils/AppError'
import { REFRESH_COOKIE_NAME, clearRefreshCookie } from '../utils/cookies'
import { verifyAccessToken, verifyRefreshToken } from '../utils/jwt'

/** Reads the `Authorization: Bearer <token>` header, verifies it and sets req.user. */
export const verifyToken: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    throw new AppError('Authentication required', 401, 'AUTH_REQUIRED')
  }

  try {
    req.user = verifyAccessToken(header.slice(7).trim())
  } catch (err) {
    // The client uses TOKEN_EXPIRED to decide whether to call /auth/refresh.
    if (err instanceof TokenExpiredError) {
      throw new AppError('Access token expired', 401, 'TOKEN_EXPIRED')
    }
    throw new AppError('Invalid access token', 401, 'TOKEN_INVALID')
  }
  next()
}

/** Allows the request only if req.user has one of the given roles. Use after verifyToken. */
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) throw new AppError('Authentication required', 401, 'AUTH_REQUIRED')
    if (!roles.includes(req.user.role)) {
      throw new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN')
    }
    next()
  }

/** Verifies the refresh token from the httpOnly cookie and sets req.user from its claims. */
export const refreshToken: RequestHandler = (req, res, next) => {
  const token: unknown = req.cookies?.[REFRESH_COOKIE_NAME]
  if (typeof token !== 'string' || token.length === 0) {
    throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING')
  }

  try {
    req.user = verifyRefreshToken(token)
  } catch {
    clearRefreshCookie(res) // do not keep sending a token that can never work
    throw new AppError('Invalid or expired refresh token', 401, 'REFRESH_INVALID')
  }
  next()
}
