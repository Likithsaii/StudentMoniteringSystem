import { Request, Response } from 'express'
import { Attendance } from '../models/Attendance.model'
import { sendSuccess, AppError } from '../utils/response.utils'
import { PaginationMeta } from '../types'

export const listAttendance = async (req: Request, res: Response): Promise<void> => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1)
  const limit = Math.min(200, parseInt(req.query.limit as string) || 50)
  const skip = (page - 1) * limit

  const filter: Record<string, unknown> = {}
  if (req.query.classId) filter.classId = req.query.classId
  if (req.query.date) filter.date = new Date(req.query.date as string)
  if (req.query.status) filter.status = req.query.status

  const [records, total] = await Promise.all([
    Attendance.find(filter)
      .populate('studentId', 'studentId')
      .sort({ date: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Attendance.countDocuments(filter),
  ])

  const pagination: PaginationMeta = { total, page, limit, pages: Math.ceil(total / limit) }
  sendSuccess(res, records, undefined, 200, pagination)
}

export const markAttendance = async (req: Request, res: Response): Promise<void> => {
  const { studentId, classId, date, status, subject, notes } = req.body as {
    studentId: string
    classId: string
    date: string
    status: string
    subject?: string
    notes?: string
  }

  const record = await Attendance.create({
    studentId,
    classId,
    date: new Date(date),
    status: status as import('../types').AttendanceStatus,
    subject,
    notes,
    markedBy: req.user!.userId,
  })

  sendSuccess(res, record, 'Attendance marked', 201)
}

export const bulkMarkAttendance = async (req: Request, res: Response): Promise<void> => {
  const { classId, date, subject, records } = req.body as {
    classId: string
    date: string
    subject?: string
    records: { studentId: string; status: string; notes?: string }[]
  }

  const docs = records.map((r) => ({
    studentId: r.studentId,
    classId,
    date: new Date(date),
    status: r.status,
    subject,
    notes: r.notes,
    markedBy: req.user!.userId,
  }))

  // insertMany with ordered:false continues on duplicate errors (re-marking same day)
  const result = await Attendance.insertMany(docs, { ordered: false })
  sendSuccess(res, result, `${result.length} records saved`, 201)
}

export const updateAttendance = async (req: Request, res: Response): Promise<void> => {
  const record = await Attendance.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  })
  if (!record) throw new AppError('Attendance record not found', 404)
  sendSuccess(res, record, 'Record updated')
}

export const getStudentAttendanceSummary = async (req: Request, res: Response): Promise<void> => {
  const { studentId } = req.params

  const summary = await Attendance.aggregate([
    { $match: { studentId: studentId } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ])

  sendSuccess(res, summary)
}
