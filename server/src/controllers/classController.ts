import { NextFunction, Request, Response } from 'express'
import { ClassAssignment } from '../models/ClassAssignment'
import type { CreateAssignmentInput } from '../models/ClassAssignment'
import { Course } from '../models/Course'
import { Student } from '../models/Student'
import { User } from '../models/User'
import { AppError } from '../utils/AppError'
import { getUser, parseId } from '../utils/http'
import { assertActiveTeacher } from './courseController'

interface ClassSummary {
  class: string
  section: string
  /** Active students in this class (they are enrolled in all of its courses). */
  students: number
  courses: { _id: string; name: string; code: string; description: string; teacherId: string | null; teacherName: string | null }[]
  teachers: { assignmentId: string; teacherId: string; name: string; email: string }[]
  /** Whether the requesting user may add a course to this class. */
  canAddCourse: boolean
}

const keyOf = (c: { class: string; section: string }) => `${c.class}|${c.section}`
const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true })

type NamedRef = { _id: { toString(): string }; name?: string; email?: string } | null

/**
 * Every class (class + section) known from students, courses or teacher assignments.
 * Admins see all of them. Teachers see the classes they are assigned to or teach a course in.
 */
export const listClasses = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const [studentCounts, courses, assignments] = await Promise.all([
      Student.aggregate<{ _id: { class: string; section: string }; count: number }>([
        { $match: { isActive: true } },
        { $group: { _id: { class: '$class', section: '$section' }, count: { $sum: 1 } } },
      ]),
      Course.find({}).populate('teacherId', 'name').sort({ code: 1 }),
      ClassAssignment.find({}).populate('teacherId', 'name email').sort({ createdAt: 1 }),
    ])

    const classes = new Map<string, ClassSummary>()
    const entry = (c: { class: string; section: string }): ClassSummary => {
      const key = keyOf(c)
      let found = classes.get(key)
      if (!found) {
        found = { class: c.class, section: c.section, students: 0, courses: [], teachers: [], canAddCourse: user.role === 'admin' }
        classes.set(key, found)
      }
      return found
    }

    for (const s of studentCounts) entry(s._id).students = s.count
    for (const c of courses) {
      const teacher = c.teacherId as unknown as NamedRef
      entry(c).courses.push({
        _id: c._id.toString(),
        name: c.name,
        code: c.code,
        description: c.description ?? '',
        teacherId: teacher?._id.toString() ?? null,
        teacherName: teacher?.name ?? null,
      })
    }
    for (const a of assignments) {
      const teacher = a.teacherId as unknown as NamedRef
      if (!teacher) continue // the teacher account was removed
      entry(a).teachers.push({
        assignmentId: a._id.toString(),
        teacherId: teacher._id.toString(),
        name: teacher.name ?? 'Unknown',
        email: teacher.email ?? '',
      })
    }

    let result = [...classes.values()]
    if (user.role === 'teacher') {
      const assigned = new Set(assignments.filter((a) => (a.teacherId as unknown as NamedRef)?._id.toString() === user.userId).map(keyOf))
      const teaches = new Set(courses.filter((c) => (c.teacherId as unknown as NamedRef)?._id.toString() === user.userId).map(keyOf))
      result = result
        .filter((c) => assigned.has(keyOf(c)) || teaches.has(keyOf(c)))
        .map((c) => ({ ...c, canAddCourse: assigned.has(keyOf(c)) }))
    }

    result.sort((a, b) => natural(a.class, b.class) || natural(a.section, b.section))
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

export const createAssignment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const admin = getUser(req)
    const body = req.body as CreateAssignmentInput
    await assertActiveTeacher(body.teacherId)

    if (await ClassAssignment.exists({ teacherId: body.teacherId, class: body.class, section: body.section })) {
      const teacher = await User.findById(body.teacherId).select('name')
      throw new AppError(`${teacher?.name ?? 'This teacher'} is already assigned to ${body.class}-${body.section}`, 409, 'ALREADY_ASSIGNED')
    }

    const assignment = await ClassAssignment.create({ ...body, assignedBy: admin.userId })
    res.status(201).json({ success: true, data: { assignment } })
  } catch (err) {
    next(err)
  }
}

/** Removing an assignment does not touch courses: the teacher keeps teaching any course they already have. */
export const deleteAssignment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await ClassAssignment.findByIdAndDelete(parseId(req.params.id, 'assignment id'))
    if (!deleted) throw new AppError('Assignment not found', 404, 'NOT_FOUND')
    res.json({ success: true, message: 'Teacher removed from the class' })
  } catch (err) {
    next(err)
  }
}
