import { ClassAssignment } from '../models/ClassAssignment'
import { Course, ICourse } from '../models/Course'
import { IStudent, Student } from '../models/Student'
import { JwtPayload } from '../types'
import { AppError } from '../utils/AppError'

export type Filter = Record<string, unknown>

/**
 * Mongo filter for the students a user is allowed to see:
 *   admin   -> everyone
 *   teacher -> students in a class/section they are assigned to, or that a course of theirs is for
 *   student -> themselves
 *   parent  -> their children
 * Every student-related endpoint goes through this one function, so the rule lives in one place.
 */
export const studentScope = async (user: JwtPayload): Promise<Filter> => {
  switch (user.role) {
    case 'admin':
      return {}
    case 'teacher': {
      const [courses, assignments] = await Promise.all([
        Course.find({ teacherId: user.userId }).select('class section'),
        ClassAssignment.find({ teacherId: user.userId }).select('class section'),
      ])
      const seen = new Set<string>()
      const pairs: Filter[] = []
      for (const c of [...courses, ...assignments]) {
        const key = `${c.class}|${c.section}`
        if (!seen.has(key)) {
          seen.add(key)
          pairs.push({ class: c.class, section: c.section })
        }
      }
      return pairs.length > 0 ? { $or: pairs } : { _id: { $in: [] } }
    }
    case 'student':
      return { userId: user.userId }
    case 'parent':
      return { parentId: user.userId }
  }
}

/** Loads a student only if the user may see them. Not-visible and missing both return 404. */
export const findAccessibleStudent = async (
  user: JwtPayload,
  studentId: string
): Promise<IStudent> => {
  const conditions: Filter[] = [{ _id: studentId }, await studentScope(user)]
  if (user.role !== 'admin') conditions.push({ isActive: true })

  const student = await Student.findOne({ $and: conditions })
  if (!student) throw new AppError('Student not found', 404, 'NOT_FOUND')
  return student
}

/** Loads a course for an admin, or for the teacher who teaches it. */
export const loadCourseForUser = async (courseId: string, user: JwtPayload): Promise<ICourse> => {
  if (user.role !== 'admin' && user.role !== 'teacher') {
    throw new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN')
  }
  const course = await Course.findById(courseId)
  if (!course) throw new AppError('Course not found', 404, 'NOT_FOUND')
  if (user.role === 'teacher' && !course.teacherId.equals(user.userId)) {
    throw new AppError('You do not teach this course', 403, 'FORBIDDEN')
  }
  return course
}

/**
 * Students are enrolled in a course when they share its class and section.
 * There is no separate enrolment collection, so this is the single definition of "enrolled".
 */
export const enrolledFilter = (course: ICourse): Filter => ({
  class: course.class,
  section: course.section,
  isActive: true,
})

/** Display name of a student whose `userId` was populated with `name`. */
export const studentName = (student: IStudent): string =>
  (student.userId as unknown as { name?: string } | null)?.name ?? 'Unknown'
