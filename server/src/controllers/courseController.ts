import { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import { Attendance } from '../models/Attendance'
import { ClassAssignment } from '../models/ClassAssignment'
import { Course } from '../models/Course'
import type { CreateCourseInput, UpdateCourseInput } from '../models/Course'
import { Grade } from '../models/Grade'
import { Student } from '../models/Student'
import { APPROVED_FILTER, User } from '../models/User'
import { Filter, enrolledFilter, loadCourseForUser } from '../services/accessScope'
import { AppError } from '../utils/AppError'
import { getUser, parseId } from '../utils/http'
import { buildPagination, paginationQuery } from '../utils/query'
import { objectIdSchema } from '../utils/zod'

const listQuery = paginationQuery.extend({
  class: z.string().trim().min(1).optional(),
  section: z
    .string()
    .trim()
    .min(1)
    .transform((v) => v.toUpperCase())
    .optional(),
  teacherId: objectIdSchema.optional(),
})

export const assertActiveTeacher = async (teacherId: string): Promise<void> => {
  const teacher = await User.exists({ _id: teacherId, role: 'teacher', isActive: true, ...APPROVED_FILTER })
  if (!teacher) throw new AppError('teacherId must reference an active teacher account', 422, 'INVALID_TEACHER')
}

export const listCourses = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const q = listQuery.parse(req.query)

    const where: Filter = {}
    if (q.class) where.class = q.class
    if (q.section) where.section = q.section
    // A teacher only ever sees their own courses, whatever filter they pass
    if (user.role === 'teacher') where.teacherId = user.userId
    else if (q.teacherId) where.teacherId = q.teacherId

    const [courses, total] = await Promise.all([
      Course.find(where)
        .populate('teacherId', 'name email')
        .sort({ class: 1, section: 1, code: 1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit),
      Course.countDocuments(where),
    ])

    res.json({ success: true, data: courses, pagination: buildPagination(total, q.page, q.limit) })
  } catch (err) {
    next(err)
  }
}

export const getCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const course = await loadCourseForUser(parseId(req.params.id, 'course id'), getUser(req))
    await course.populate('teacherId', 'name email')
    res.json({ success: true, data: { course } })
  } catch (err) {
    next(err)
  }
}

/**
 * Admin: adds a course to any class and picks its teacher.
 * Teacher: adds a course only to a class they are assigned to, and always teaches it themselves.
 */
export const createCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const body = req.body as CreateCourseInput
    const section = body.section.toUpperCase()

    let teacherId: string
    if (user.role === 'teacher') {
      if (body.teacherId && body.teacherId !== user.userId) {
        throw new AppError('Teachers can only add courses they teach themselves', 403, 'FORBIDDEN')
      }
      const assigned = await ClassAssignment.exists({ teacherId: user.userId, class: body.class, section })
      if (!assigned) {
        throw new AppError(`You are not assigned to class ${body.class}-${section}`, 403, 'NOT_ASSIGNED')
      }
      teacherId = user.userId
    } else {
      if (!body.teacherId) throw new AppError('teacherId: Choose a teacher for the course', 422, 'VALIDATION_ERROR')
      await assertActiveTeacher(body.teacherId)
      teacherId = body.teacherId
    }

    const course = await Course.create({ ...body, section, teacherId })
    res.status(201).json({ success: true, data: { course } })
  } catch (err) {
    next(err)
  }
}

export const updateCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = parseId(req.params.id, 'course id')
    const body = req.body as UpdateCourseInput
    if (Object.keys(body).length === 0) throw new AppError('No fields to update', 422, 'VALIDATION_ERROR')
    if (body.teacherId) await assertActiveTeacher(body.teacherId)
    if (body.section) body.section = body.section.toUpperCase()

    const course = await Course.findByIdAndUpdate(id, body, { returnDocument: 'after', runValidators: true })
    if (!course) throw new AppError('Course not found', 404, 'NOT_FOUND')
    res.json({ success: true, data: { course } })
  } catch (err) {
    next(err)
  }
}

/** Hard delete, but only while nothing references the course. */
export const deleteCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = parseId(req.params.id, 'course id')
    const [hasAttendance, hasGrades] = await Promise.all([
      Attendance.exists({ courseId: id }),
      Grade.exists({ courseId: id }),
    ])
    if (hasAttendance || hasGrades) {
      throw new AppError(
        'This course has attendance or grade records and cannot be deleted',
        409,
        'COURSE_IN_USE'
      )
    }

    const result = await Course.deleteOne({ _id: id })
    if (result.deletedCount === 0) throw new AppError('Course not found', 404, 'NOT_FOUND')
    res.json({ success: true, message: 'Course deleted' })
  } catch (err) {
    next(err)
  }
}

export const getCourseStudents = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const course = await loadCourseForUser(parseId(req.params.id, 'course id'), getUser(req))
    const q = paginationQuery.parse(req.query)
    const where = enrolledFilter(course)

    const [students, total] = await Promise.all([
      Student.find(where)
        .populate('userId', 'name email')
        .sort({ rollNumber: 1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit),
      Student.countDocuments(where),
    ])

    res.json({ success: true, data: students, pagination: buildPagination(total, q.page, q.limit) })
  } catch (err) {
    next(err)
  }
}
