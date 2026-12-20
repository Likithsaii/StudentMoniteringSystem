import { Request, Response } from 'express'
import { Grade } from '../models/Grade.model'
import { sendSuccess, AppError } from '../utils/response.utils'
import { PaginationMeta } from '../types'

export const listGrades = async (req: Request, res: Response): Promise<void> => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1)
  const limit = Math.min(100, parseInt(req.query.limit as string) || 20)
  const skip = (page - 1) * limit

  const filter: Record<string, unknown> = {}
  if (req.query.classId) filter.classId = req.query.classId
  if (req.query.subject) filter.subject = req.query.subject
  if (req.query.term) filter.term = req.query.term

  const [grades, total] = await Promise.all([
    Grade.find(filter).sort({ gradedAt: -1 }).skip(skip).limit(limit).lean(),
    Grade.countDocuments(filter),
  ])

  const pagination: PaginationMeta = { total, page, limit, pages: Math.ceil(total / limit) }
  sendSuccess(res, grades, undefined, 200, pagination)
}

export const addGrade = async (req: Request, res: Response): Promise<void> => {
  const grade = await Grade.create({
    ...req.body,
    gradedBy: req.user!.userId,
  })
  sendSuccess(res, grade, 'Grade added', 201)
}

export const updateGrade = async (req: Request, res: Response): Promise<void> => {
  const grade = await Grade.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  })
  if (!grade) throw new AppError('Grade record not found', 404)
  sendSuccess(res, grade, 'Grade updated')
}

export const deleteGrade = async (req: Request, res: Response): Promise<void> => {
  const grade = await Grade.findByIdAndDelete(req.params.id)
  if (!grade) throw new AppError('Grade record not found', 404)
  sendSuccess(res, null, 'Grade deleted')
}

export const getStudentGrades = async (req: Request, res: Response): Promise<void> => {
  const { studentId } = req.params
  const { term, subject, academicYear } = req.query as Record<string, string>

  const filter: Record<string, unknown> = { studentId }
  if (term) filter.term = term
  if (subject) filter.subject = subject
  if (academicYear) filter.academicYear = academicYear

  const grades = await Grade.find(filter).sort({ gradedAt: -1 }).lean()
  sendSuccess(res, grades)
}
