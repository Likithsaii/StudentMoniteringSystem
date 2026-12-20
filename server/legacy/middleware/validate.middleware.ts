import { Request, Response, NextFunction } from 'express'
import { ZodSchema } from 'zod'
import { AppError } from '../utils/response.utils'

type Target = 'body' | 'query' | 'params'

/**
 * Zod schema validation middleware.
 * Throws a 422 AppError with field-level messages on failure.
 * Replaces the request target with the parsed (typed + coerced) data on success.
 */
export const validate = (schema: ZodSchema, target: Target = 'body') => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[target])

    if (!result.success) {
      const message = result.error.issues
        .map((issue) => `${issue.path.join('.') || 'value'}: ${issue.message}`)
        .join('; ')
      throw new AppError(message, 422)
    }

    // Attach validated data back to the request
    req[target] = result.data
    next()
  }
}
