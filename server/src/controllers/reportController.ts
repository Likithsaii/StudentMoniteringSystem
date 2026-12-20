import { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import { REPORT_TYPES, buildReport } from '../services/reportService'
import { getUser } from '../utils/http'
import { RANGE_ERROR, dateRangeShape, isValidRange } from '../utils/query'
import { objectIdSchema } from '../utils/zod'

const paramsSchema = z.object({ type: z.enum(REPORT_TYPES) })

const querySchema = z
  .object({
    class: z.string().trim().min(1).max(20).optional(),
    section: z.string().trim().min(1).max(10).optional(),
    courseId: objectIdSchema.optional(),
    ...dateRangeShape,
  })
  .refine(isValidRange, RANGE_ERROR)

export const getReport = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { type } = paramsSchema.parse(req.params)
    const filters = querySchema.parse(req.query)
    const report = await buildReport(type, getUser(req), filters)
    res.json({ success: true, data: report })
  } catch (err) {
    next(err)
  }
}
