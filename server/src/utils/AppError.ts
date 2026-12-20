/**
 * Operational error: an expected failure (bad input, not found, forbidden)
 * that is safe to show to the client. Anything that is not an AppError is
 * treated as a bug and returned as a generic 500.
 */
export class AppError extends Error {
  public readonly statusCode: number
  public readonly code?: string
  public readonly isOperational = true

  constructor(message: string, statusCode = 500, code?: string) {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.code = code
    Error.captureStackTrace(this, this.constructor)
  }
}
