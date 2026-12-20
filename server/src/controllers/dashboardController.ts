import { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import {
  DashboardData,
  adminDashboard,
  parentDashboard,
  studentDashboard,
  teacherDashboard,
} from '../services/dashboardService'
import { getUser } from '../utils/http'
import { objectIdSchema } from '../utils/zod'

// Only parents use this: it picks which of their children to show
const querySchema = z.object({ studentId: objectIdSchema.optional() })

/** One endpoint, one payload shape per role. The `role` field tells the client which. */
export const getDashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const { studentId } = querySchema.parse(req.query)

    let data: DashboardData
    switch (user.role) {
      case 'admin':
        data = await adminDashboard()
        break
      case 'teacher':
        data = await teacherDashboard(user.userId)
        break
      case 'student':
        data = await studentDashboard(user.userId)
        break
      case 'parent':
        data = await parentDashboard(user.userId, studentId)
        break
    }

    res.json({ success: true, data })
  } catch (err) {
    next(err)
  }
}
