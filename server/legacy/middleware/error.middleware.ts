import { Request, Response, NextFunction } from 'express'
import { AppError } from '../utils/response.utils'
import { env } from '../config/env'

/**
 * Global error handler — must be registered LAST via app.use().
 * The 4-argument signature is what Express uses to identify error handlers.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // Known operational errors
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ success: false, error: err.message })
    return
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    res.status(422).json({ success: false, error: err.message })
    return
  }

  // MongoDB duplicate key
  if ('code' in err && (err as { code: unknown }).code === 11000) {
    res.status(409).json({ success: false, error: 'Duplicate entry — record already exists' })
    return
  }

  // JWT errors (should be caught in middleware, this is a safety net)
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    res.status(401).json({ success: false, error: 'Invalid or expired token' })
    return
  }

  // Unknown errors — never leak internals in production
  console.error('[Unhandled Error]', err)
  res.status(500).json({
    success: false,
    error: env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  })
}
