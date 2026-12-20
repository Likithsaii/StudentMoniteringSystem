import { NextFunction, Request, Response } from 'express'
import { Types } from 'mongoose'
import { z } from 'zod'
import { Grade } from '../models/Grade'
import type { CreateGradeInput, UpdateGradeInput } from '../models/Grade'
import { EXAM_TYPES } from '../models/Grade'
import { Student } from '../models/Student'
import { Filter, enrolledFilter, findAccessibleStudent, loadCourseForUser } from '../services/accessScope'
import { gradesByStudent } from '../services/statsService'
import { AppError } from '../utils/AppError'
import { getUser, parseId } from '../utils/http'
import { buildPagination, paginationQuery } from '../utils/query'
import { objectIdSchema } from '../utils/zod'

const studentGradesQuery = paginationQuery.extend({
  courseId: objectIdSchema.optional(),
  examType: z.enum(EXAM_TYPES).optional(),
})

const courseGradesQuery = paginationQuery.extend({
  studentId: objectIdSchema.optional(),
  examType: z.enum(EXAM_TYPES).optional(),
})

export const createGrade = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const body = req.body as CreateGradeInput

    const course = await loadCourseForUser(body.courseId, user)
    const enrolled = await Student.exists({ ...enrolledFilter(course), _id: body.studentId })
    if (!enrolled) throw new AppError('Student is not enrolled in this course', 422, 'NOT_ENROLLED')

    // gradeLetter is computed by the model, and gradedBy always comes from the token
    const grade = await Grade.create({ ...body, gradedBy: user.userId })
    res.status(201).json({ success: true, data: { grade } })
  } catch (err) {
    next(err)
  }
}

/** Loads a grade the user may change: admins any, teachers only grades in a course they teach. */
const loadGradeForChange = async (req: Request) => {
  const grade = await Grade.findById(parseId(req.params.id, 'grade id'))
  if (!grade) throw new AppError('Grade not found', 404, 'NOT_FOUND')
  await loadCourseForUser(grade.courseId.toString(), getUser(req)) // 403 for another teacher's course
  return grade
}

/**
 * Corrects a grade. Loaded and saved (not updated in place) so the model's validate hook
 * recomputes the letter and checks marks against maxMarks using the combined old and new values.
 */
export const updateGrade = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const body = req.body as UpdateGradeInput
    if (Object.keys(body).length === 0) throw new AppError('No fields to update', 422, 'VALIDATION_ERROR')

    const grade = await loadGradeForChange(req)
    grade.set(body)
    await grade.save()
    res.json({ success: true, data: { grade } })
  } catch (err) {
    next(err)
  }
}

export const deleteGrade = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const grade = await loadGradeForChange(req)
    await grade.deleteOne()
    res.json({ success: true, message: 'Grade deleted' })
  } catch (err) {
    next(err)
  }
}

export const getStudentGrades = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const student = await findAccessibleStudent(user, parseId(req.params.studentId, 'student id'))
    const q = studentGradesQuery.parse(req.query)

    const match: Filter = { studentId: student._id }
    if (q.courseId) match.courseId = new Types.ObjectId(q.courseId)
    if (q.examType) match.examType = q.examType

    const [grades, total, summary] = await Promise.all([
      Grade.find(match)
        .populate('courseId', 'name code')
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit),
      Grade.countDocuments(match),
      gradesByStudent(match),
    ])

    res.json({
      success: true,
      data: { grades, summary: summary.get(student._id.toString()) ?? null },
      pagination: buildPagination(total, q.page, q.limit),
    })
  } catch (err) {
    next(err)
  }
}

export const getCourseGrades = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const course = await loadCourseForUser(parseId(req.params.courseId, 'course id'), getUser(req))
    const q = courseGradesQuery.parse(req.query)

    const match: Filter = { courseId: course._id }
    if (q.studentId) match.studentId = new Types.ObjectId(q.studentId)
    if (q.examType) match.examType = q.examType

    const [grades, total] = await Promise.all([
      Grade.find(match)
        .populate({
          path: 'studentId',
          select: 'rollNumber userId',
          populate: { path: 'userId', select: 'name' },
        })
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit),
      Grade.countDocuments(match),
    ])

    res.json({ success: true, data: grades, pagination: buildPagination(total, q.page, q.limit) })
  } catch (err) {
    next(err)
  }
}
