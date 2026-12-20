import { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import { Student } from '../models/Student'
import type { EnrollStudentInput, UpdateStudentInput } from '../models/Student'
import { APPROVED_FILTER, User } from '../models/User'
import { Filter, findAccessibleStudent, studentScope } from '../services/accessScope'
import { AppError } from '../utils/AppError'
import { getUser, parseId } from '../utils/http'
import { RANGE_ERROR, boolString, buildPagination, dateRangeShape, isValidRange, paginationQuery } from '../utils/query'
import { escapeRegex } from '../utils/regex'
import { buildReportCard } from '../services/reportCardService'

const listQuery = paginationQuery.extend({
  class: z.string().trim().min(1).optional(),
  section: z
    .string()
    .trim()
    .min(1)
    .transform((v) => v.toUpperCase())
    .optional(),
  isActive: boolString.optional(),
  /** Matches roll number or student name, case-insensitive. */
  search: z.string().trim().min(1).max(100).optional(),
})

export const assertActiveParent = async (parentId: string): Promise<void> => {
  const parent = await User.exists({ _id: parentId, role: 'parent', isActive: true, ...APPROVED_FILTER })
  if (!parent) throw new AppError('parentId must reference an active parent account', 422, 'INVALID_PARENT')
}

export const listStudents = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const q = listQuery.parse(req.query)

    const filter: Filter = {
      // Only admins may look at deactivated students
      isActive: user.role === 'admin' ? (q.isActive ?? true) : true,
    }
    if (q.class) filter.class = q.class
    if (q.section) filter.section = q.section
    if (q.search) {
      // Names live on the User document, so find matching users first, then match their students
      const pattern = new RegExp(escapeRegex(q.search), 'i')
      const userIds = await User.distinct('_id', { role: 'student', name: pattern })
      filter.$or = [{ rollNumber: pattern }, { userId: { $in: userIds } }]
    }
    const where: Filter = { $and: [await studentScope(user), filter] }

    const [students, total] = await Promise.all([
      Student.find(where)
        .populate('userId', 'name email')
        .sort({ class: 1, section: 1, rollNumber: 1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit),
      Student.countDocuments(where),
    ])

    res.json({ success: true, data: students, pagination: buildPagination(total, q.page, q.limit) })
  } catch (err) {
    next(err)
  }
}

const naturalSort = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true })

/** Class and section values that exist among the students this user may see, for filter dropdowns. */
export const getStudentFilters = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const where: Filter = { $and: [await studentScope(getUser(req)), { isActive: true }] }
    const [classes, sections] = await Promise.all([
      Student.distinct('class', where) as Promise<string[]>,
      Student.distinct('section', where) as Promise<string[]>,
    ])
    res.json({ success: true, data: { classes: classes.sort(naturalSort), sections: sections.sort(naturalSort) } })
  } catch (err) {
    next(err)
  }
}

const reportCardQuery = z.object(dateRangeShape).refine(isValidRange, RANGE_ERROR)

/** Printable report card. `/students/me/report-card` (no :id) is the signed-in student's own. */
export const getReportCard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const range = reportCardQuery.parse(req.query)

    const student =
      req.params.id === undefined
        ? await Student.findOne({ userId: user.userId, isActive: true })
        : await findAccessibleStudent(user, parseId(req.params.id, 'student id'))
    if (!student) throw new AppError('Student profile not found', 404, 'NOT_FOUND')

    res.json({ success: true, data: await buildReportCard(student, range) })
  } catch (err) {
    next(err)
  }
}

/** The logged-in student's own profile, so the client can learn its studentId. */
export const getMyStudent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const student = await Student.findOne({ userId: user.userId, isActive: true }).populate(
      'parentId',
      'name email'
    )
    if (!student) throw new AppError('Student profile not found', 404, 'NOT_FOUND')
    res.json({ success: true, data: { student } })
  } catch (err) {
    next(err)
  }
}

export const getStudent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const student = await findAccessibleStudent(user, parseId(req.params.id, 'student id'))
    await student.populate([
      { path: 'userId', select: 'name email' },
      { path: 'parentId', select: 'name email' },
    ])
    res.json({ success: true, data: { student } })
  } catch (err) {
    next(err)
  }
}

export const createStudent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name, email, password, parentId, ...profile } = req.body as EnrollStudentInput

    if (parentId) await assertActiveParent(parentId)
    if (await User.exists({ email })) throw new AppError('Email is already registered', 409, 'EMAIL_TAKEN')

    const user = await User.create({ name, email, password, role: 'student' })
    try {
      const student = await Student.create({ ...profile, parentId, userId: user._id })
      res.status(201).json({ success: true, data: { student, user } })
    } catch (err) {
      // No multi-document transaction, so undo the account by hand. Otherwise a failed profile
      // (for example a duplicate roll number) would leave an orphan login behind.
      await User.deleteOne({ _id: user._id })
      throw err
    }
  } catch (err) {
    next(err)
  }
}

export const updateStudent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = parseId(req.params.id, 'student id')
    const body = req.body as UpdateStudentInput
    if (Object.keys(body).length === 0) throw new AppError('No fields to update', 422, 'VALIDATION_ERROR')
    const { name, parentId, ...profile } = body
    if (parentId) await assertActiveParent(parentId)

    // Section is stored uppercase; do it here as update queries are not guaranteed to run setters
    if (profile.section) profile.section = profile.section.toUpperCase()
    const update: Record<string, unknown> = { $set: { ...profile, ...(parentId && { parentId }) } }
    if (parentId === null) update.$unset = { parentId: '' }

    const student = await Student.findByIdAndUpdate(id, update, { returnDocument: 'after', runValidators: true })
    if (!student) throw new AppError('Student not found', 404, 'NOT_FOUND')

    // The login follows the profile: renaming and (re)activating apply to the User account too
    const userChanges: Record<string, unknown> = {}
    if (name) userChanges.name = name
    if (profile.isActive !== undefined) userChanges.isActive = profile.isActive
    if (Object.keys(userChanges).length > 0) await User.findByIdAndUpdate(student.userId, userChanges, { runValidators: true })

    await student.populate([
      { path: 'userId', select: 'name email' },
      { path: 'parentId', select: 'name email' },
    ])
    res.json({ success: true, data: { student } })
  } catch (err) {
    next(err)
  }
}

/** Soft delete: history stays intact and the student's login stops working. */
export const deleteStudent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const student = await Student.findByIdAndUpdate(
      parseId(req.params.id, 'student id'),
      { isActive: false },
      { returnDocument: 'after' }
    )
    if (!student) throw new AppError('Student not found', 404, 'NOT_FOUND')
    await User.findByIdAndUpdate(student.userId, { isActive: false })
    res.json({ success: true, message: 'Student deactivated' })
  } catch (err) {
    next(err)
  }
}
