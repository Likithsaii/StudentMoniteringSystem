import { Types } from 'mongoose'
import { Alert, AlertType, IAlert } from '../models/Alert'
import { Student } from '../models/Student'
import { JwtPayload } from '../types'
import { Filter, enrolledFilter, loadCourseForUser, studentName, studentScope } from './accessScope'
import {
  ATTENDANCE_THRESHOLD,
  GRADE_THRESHOLD,
  attendanceByStudent,
  gradesByStudent,
} from './statsService'

/** Fewer attendance records than this are too little evidence to flag a student. */
export const MIN_ATTENDANCE_RECORDS = 5

export interface GenerateResult {
  studentsChecked: number
  alertsCreated: number
  /** Students who already have an unread alert of the same type. */
  alertsSkipped: number
  alerts: IAlert[]
}

/**
 * Flags students whose attendance is below 75% or whose average grade is below 40%.
 * Safe to run repeatedly: a student with an unread alert of the same type is skipped.
 */
export const generateAlerts = async (
  user: JwtPayload,
  courseId?: string
): Promise<GenerateResult> => {
  // Which students? One course's class, or everyone this user is allowed to see.
  let studentFilter: Filter
  let recordFilter: Filter = {}
  if (courseId) {
    const course = await loadCourseForUser(courseId, user)
    studentFilter = enrolledFilter(course)
    recordFilter = { courseId: course._id }
  } else {
    studentFilter = { $and: [await studentScope(user), { isActive: true }] }
  }

  const students = await Student.find(studentFilter).populate('userId', 'name')
  const ids: Types.ObjectId[] = students.map((s) => s._id)
  if (ids.length === 0) return { studentsChecked: 0, alertsCreated: 0, alertsSkipped: 0, alerts: [] }

  const match: Filter = { studentId: { $in: ids }, ...recordFilter }
  const [attendance, grades, open] = await Promise.all([
    attendanceByStudent(match),
    gradesByStudent(match),
    Alert.find({
      studentId: { $in: ids },
      isRead: false,
      type: { $in: ['low-attendance', 'low-grade'] },
    }).select('studentId type'),
  ])

  const hasOpenAlert = new Set(open.map((a) => `${a.studentId.toString()}:${a.type}`))
  const toCreate: { studentId: Types.ObjectId; type: AlertType; message: string; triggeredBy: string }[] = []
  let skipped = 0

  const flag = (studentId: Types.ObjectId, type: AlertType, message: string) => {
    if (hasOpenAlert.has(`${studentId.toString()}:${type}`)) {
      skipped++
      return
    }
    toCreate.push({ studentId, type, message, triggeredBy: user.userId })
  }

  for (const s of students) {
    const key = s._id.toString()
    const label = `${studentName(s)} (${s.rollNumber})`

    const att = attendance.get(key)
    if (att && att.total >= MIN_ATTENDANCE_RECORDS && att.percentage < ATTENDANCE_THRESHOLD) {
      flag(
        s._id,
        'low-attendance',
        `${label} has ${att.percentage}% attendance over ${att.total} sessions, below the ${ATTENDANCE_THRESHOLD}% minimum.`
      )
    }

    const grade = grades.get(key)
    if (grade && grade.average < GRADE_THRESHOLD) {
      flag(
        s._id,
        'low-grade',
        `${label} has an average grade of ${grade.average}% across ${grade.count} assessments, below the ${GRADE_THRESHOLD}% minimum.`
      )
    }
  }

  const alerts = toCreate.length > 0 ? await Alert.insertMany(toCreate) : []
  return {
    studentsChecked: students.length,
    alertsCreated: alerts.length,
    alertsSkipped: skipped,
    alerts: alerts as unknown as IAlert[],
  }
}
