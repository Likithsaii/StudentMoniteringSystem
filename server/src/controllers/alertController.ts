import { NextFunction, Request, Response } from 'express'
import { Types } from 'mongoose'
import { z } from 'zod'
import { ALERT_TYPES, Alert } from '../models/Alert'
import type { CreateAlertInput, GenerateAlertsInput } from '../models/Alert'
import { Student } from '../models/Student'
import { Filter, findAccessibleStudent, studentScope } from '../services/accessScope'
import { generateAlerts } from '../services/alertService'
import { AppError } from '../utils/AppError'
import { getUser, parseId } from '../utils/http'
import { boolString, buildPagination, paginationQuery } from '../utils/query'
import { objectIdSchema } from '../utils/zod'

const listQuery = paginationQuery.extend({
  isRead: boolString.optional(),
  type: z.enum(ALERT_TYPES).optional(),
  studentId: objectIdSchema.optional(),
})

/** Ids of the active students this user may see alerts for. */
const visibleStudentIds = async (req: Request): Promise<Types.ObjectId[]> => {
  const where: Filter = { $and: [await studentScope(getUser(req)), { isActive: true }] }
  return (await Student.distinct('_id', where)) as Types.ObjectId[]
}

/** Students and parents see their own (or their children's) alerts. Staff see their scope. */
export const listAlerts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const q = listQuery.parse(req.query)
    const ids = await visibleStudentIds(req)

    const where: Filter = { studentId: { $in: ids } }
    if (q.studentId) {
      // Narrowing to a student outside the visible set yields an empty list, not an error
      where.studentId = { $in: ids.filter((id) => id.toString() === q.studentId) }
    }
    if (q.isRead !== undefined) where.isRead = q.isRead
    if (q.type) where.type = q.type

    const [alerts, total, unread] = await Promise.all([
      Alert.find(where)
        .populate({
          path: 'studentId',
          select: 'rollNumber userId',
          populate: { path: 'userId', select: 'name' },
        })
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit),
      Alert.countDocuments(where),
      Alert.countDocuments({ studentId: { $in: ids }, isRead: false }),
    ])

    res.json({
      success: true,
      data: { alerts, unreadCount: unread },
      pagination: buildPagination(total, q.page, q.limit),
    })
  } catch (err) {
    next(err)
  }
}

export const markAlertRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const alert = await Alert.findById(parseId(req.params.id, 'alert id'))
    const ids = await visibleStudentIds(req)

    // Same 404 for "missing" and "not yours", so alert ids cannot be probed
    if (!alert || !ids.some((id) => id.equals(alert.studentId))) {
      throw new AppError('Alert not found', 404, 'NOT_FOUND')
    }

    alert.isRead = true
    await alert.save()
    res.json({ success: true, data: { alert } })
  } catch (err) {
    next(err)
  }
}

/** A teacher or admin raises an alert by hand, e.g. about behaviour. Teachers only for their students. */
export const createAlert = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const body = req.body as CreateAlertInput
    const student = await findAccessibleStudent(user, body.studentId)
    if (!student.isActive) throw new AppError('This student is deactivated', 422, 'STUDENT_INACTIVE')

    const alert = await Alert.create({ ...body, triggeredBy: user.userId })
    res.status(201).json({ success: true, data: { alert } })
  } catch (err) {
    next(err)
  }
}

export const generateAlertsHandler = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { courseId } = req.body as GenerateAlertsInput
    const result = await generateAlerts(getUser(req), courseId)
    res.status(result.alertsCreated > 0 ? 201 : 200).json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}
