import { z } from 'zod'

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export const buildPagination = (total: number, page: number, limit: number) => ({
  total,
  page,
  limit,
  pages: Math.ceil(total / limit),
})

/** Query strings are text, so `?isActive=false` arrives as the string "false". */
export const boolString = z.enum(['true', 'false']).transform((v) => v === 'true')

/** Spread into an object schema, then call isValidRange in a refine on the result. */
export const dateRangeShape = {
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
}

export const isValidRange = (q: { from?: Date; to?: Date }): boolean =>
  !q.from || !q.to || q.from <= q.to

export const RANGE_ERROR = { message: '"from" must not be after "to"', path: ['from'] }
