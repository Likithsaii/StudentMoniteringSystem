import { ErrorRequestHandler } from 'express'
import { JsonWebTokenError } from 'jsonwebtoken'
import mongoose from 'mongoose'
import { ZodError } from 'zod'
import { env } from '../config/env'
import { AppError } from '../utils/AppError'

const send = (
  res: Parameters<ErrorRequestHandler>[2],
  status: number,
  error: string,
  code?: string
) => {
  res.status(status).json({ success: false, error, ...(code && { code }) })
}

const hasMongoCode = (err: unknown, code: number): err is { code: number; keyValue?: object } =>
  typeof err === 'object' && err !== null && (err as { code?: unknown }).code === code

/** Must be registered last. Express identifies error handlers by their 4 parameters. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) return send(res, err.statusCode, err.message, err.code)

  // Controllers parse query strings with Zod directly, so bad input lands here
  if (err instanceof ZodError) {
    const message = err.issues
      .map((i) => `${i.path.join('.') || 'query'}: ${i.message}`)
      .join('; ')
    return send(res, 422, message, 'VALIDATION_ERROR')
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const message = Object.values(err.errors)
      .map((e) => e.message)
      .join('; ')
    return send(res, 422, message, 'VALIDATION_ERROR')
  }

  if (err instanceof mongoose.Error.CastError) {
    return send(res, 400, `Invalid value for ${err.path}`, 'BAD_REQUEST')
  }

  if (hasMongoCode(err, 11000)) {
    const fields = Object.keys(err.keyValue ?? {}).join(', ')
    return send(res, 409, `Duplicate value${fields ? ` for ${fields}` : ''}`, 'DUPLICATE')
  }

  if (err instanceof JsonWebTokenError) {
    return send(res, 401, 'Invalid or expired token', 'TOKEN_INVALID')
  }

  // Errors raised by Express itself (malformed JSON, body too large) carry a 4xx status.
  const status = (err as { status?: unknown }).status
  if (typeof status === 'number' && status >= 400 && status < 500) {
    const message = status === 413 ? 'Request body too large' : 'Malformed request'
    return send(res, status, message, 'BAD_REQUEST')
  }

  console.error('Unhandled error:', err)
  send(
    res,
    500,
    env.NODE_ENV === 'production' ? 'Internal server error' : String(err?.message ?? err),
    'INTERNAL_ERROR'
  )
}
