import { Response } from 'express'
import { ApiResponse, PaginationMeta } from '../types'

export const sendSuccess = <T>(
  res: Response,
  data: T,
  message?: string,
  statusCode = 200,
  pagination?: PaginationMeta
): void => {
  const body: ApiResponse<T> = { success: true, data, pagination }
  if (message) body.message = message
  res.status(statusCode).json(body)
}

export const sendError = (
  res: Response,
  error: string,
  statusCode = 500
): void => {
  res.status(statusCode).json({ success: false, error } satisfies ApiResponse)
}

/**
 * Operational errors (predictable, user-facing).
 * Non-operational errors bubble as unhandled and get a generic 500.
 */
export class AppError extends Error {
  public readonly statusCode: number
  public readonly isOperational = true

  constructor(message: string, statusCode: number) {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    Error.captureStackTrace(this, this.constructor)
  }
}
