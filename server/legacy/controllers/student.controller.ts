import { Request, Response } from 'express'
import { Student } from '../models/Student.model'
import { Attendance } from '../models/Attendance.model'
import { Grade } from '../models/Grade.model'
import { sendSuccess, AppError } from '../utils/response.utils'
import { PaginationMeta, Role } from '../types'
import { CreateStudentDto, UpdateStudentDto } from '../schemas/student.schema'

export const listStudents = async (req: Request, res: Response): Promise<void> => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1)
  const limit = Math.min(100, parseInt(req.query.limit as string) || 20)
  const skip = (page - 1) * limit

  const filter: Record<string, unknown> = {}
  if (req.query.classId) filter.classId = req.query.classId
  if (req.query.academicYear) filter.academicYear = req.query.academicYear

  const [students, total] = await Promise.all([
    Student.find(filter)
      .populate('userId', 'firstName lastName email')
      .populate('classId', 'name grade section')
      .skip(skip)
      .limit(limit)
      .lean(),
    Student.countDocuments(filter),
  ])

  const pagination: PaginationMeta = {
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
  }

  sendSuccess(res, students, undefined, 200, pagination)
}

export const createStudent = async (req: Request, res: Response): Promise<void> => {
  const data = req.body as CreateStudentDto

  const existing = await Student.findOne({ userId: data.userId }).lean()
  if (existing) throw new AppError('Profile already exists for this user', 409)

  const count = await Student.countDocuments({})
  const studentId = `STU-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`

  const student = await Student.create({ ...data, studentId })
  sendSuccess(res, student, 'Student enrolled', 201)
}

export const getStudent = async (req: Request, res: Response): Promise<void> => {
  const student = await Student.findById(req.params.id)
    .populate('userId', 'firstName lastName email phone')
    .populate('classId', 'name grade section academicYear')

  if (!student) throw new AppError('Student not found', 404)

  // Ownership check: students can only view themselves, parents only their child
  const { role, userId } = req.user!
  if (role === Role.STUDENT && String(student.userId) !== userId) {
    throw new AppError('Access denied', 403)
  }
  if (role === Role.PARENT && !student.parentIds.map(String).includes(userId)) {
    throw new AppError('Access denied', 403)
  }

  sendSuccess(res, student)
}

export const updateStudent = async (req: Request, res: Response): Promise<void> => {
  const data = req.body as UpdateStudentDto
  const student = await Student.findByIdAndUpdate(req.params.id, data, {
    new: true,
    runValidators: true,
  })
  if (!student) throw new AppError('Student not found', 404)
  sendSuccess(res, student, 'Student updated')
}

export const deleteStudent = async (req: Request, res: Response): Promise<void> => {
  const student = await Student.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  )
  if (!student) throw new AppError('Student not found', 404)
  sendSuccess(res, null, 'Student record deactivated')
}

export const getStudentAttendance = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params
  const { from, to, subject } = req.query as Record<string, string>

  const filter: Record<string, unknown> = { studentId: id }
  if (from || to) {
    filter.date = {}
    if (from) (filter.date as Record<string, Date>).$gte = new Date(from)
    if (to) (filter.date as Record<string, Date>).$lte = new Date(to)
  }
  if (subject) filter.subject = subject

  const records = await Attendance.find(filter)
    .sort({ date: -1 })
    .populate('classId', 'name grade')
    .lean()

  sendSuccess(res, records)
}

export const getStudentGrades = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params
  const { term, subject, academicYear } = req.query as Record<string, string>

  const filter: Record<string, unknown> = { studentId: id }
  if (term) filter.term = term
  if (subject) filter.subject = subject
  if (academicYear) filter.academicYear = academicYear

  const grades = await Grade.find(filter)
    .sort({ gradedAt: -1 })
    .lean()

  sendSuccess(res, grades)
}
