import { RequestHandler } from 'express'
import { ZodType } from 'zod'
import { AppError } from '../utils/AppError'

/**
 * Validates req.body against a Zod schema and replaces it with the parsed
 * result, so controllers receive trimmed, coerced and typed data.
 */
export const validate =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    // Express 5 leaves req.body undefined when a request has no body
    const result = schema.safeParse(req.body ?? {})
    if (!result.success) {
      const message = result.error.issues
        .map((i) => `${i.path.join('.') || 'body'}: ${i.message}`)
        .join('; ')
      throw new AppError(message, 422, 'VALIDATION_ERROR')
    }
    req.body = result.data
    next()
  }
