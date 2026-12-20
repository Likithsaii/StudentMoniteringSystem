import { Request, Response, NextFunction } from 'express'
import { verifyAccessToken } from '../utils/jwt.utils'
import { AppError } from '../utils/response.utils'

/**
 * Verifies the Bearer token and attaches the decoded payload to req.user.
 * Express v5 propagates thrown errors from async handlers automatically.
 */
export const authenticate = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization

  if (!authHeader?.startsWith('Bearer ')) {
    throw new AppError('Authentication token required', 401)
  }

  const token = authHeader.split(' ')[1]

  try {
    req.user = verifyAccessToken(token)
    next()
  } catch {
    throw new AppError('Invalid or expired access token', 401)
  }
}
