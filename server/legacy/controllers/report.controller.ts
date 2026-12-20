import { Request, Response } from 'express'
import { Attendance } from '../models/Attendance.model'
import { Grade } from '../models/Grade.model'
import { Student } from '../models/Student.model'
import { sendSuccess } from '../utils/response.utils'

export const getAttendanceReport = async (req: Request, res: Response): Promise<void> => {
  const { from, to, classId } = req.query as Record<string, string>

  const matchStage: Record<string, unknown> = {}
  if (classId) matchStage.classId = classId
  if (from || to) {
    matchStage.date = {}
    if (from) (matchStage.date as Record<string, Date>).$gte = new Date(from)
    if (to) (matchStage.date as Record<string, Date>).$lte = new Date(to)
  }

  const report = await Attendance.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ])

  sendSuccess(res, report)
}

export const getAcademicReport = async (req: Request, res: Response): Promise<void> => {
  const { classId, subject, term } = req.query as Record<string, string>

  const matchStage: Record<string, unknown> = {}
  if (classId) matchStage.classId = classId
  if (subject) matchStage.subject = subject
  if (term) matchStage.term = term

  const report = await Grade.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: '$subject',
        avgPercentage: { $avg: '$percentage' },
        minPercentage: { $min: '$percentage' },
        maxPercentage: { $max: '$percentage' },
        totalAssessments: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ])

  sendSuccess(res, report)
}

export const getClassReport = async (req: Request, res: Response): Promise<void> => {
  const { id: classId } = req.params
  const { term } = req.query as Record<string, string>

  const [studentCount, gradeReport, attendanceSummary] = await Promise.all([
    Student.countDocuments({ classId }),
    Grade.aggregate([
      { $match: { classId, ...(term ? { term } : {}) } },
      {
        $group: {
          _id: '$subject',
          avgPercentage: { $avg: '$percentage' },
          count: { $sum: 1 },
        },
      },
    ]),
    Attendance.aggregate([
      { $match: { classId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ])

  sendSuccess(res, { studentCount, gradeReport, attendanceSummary })
}
