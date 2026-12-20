import { Types } from 'mongoose'
import { Alert } from '../models/Alert'
import { Course, ICourse } from '../models/Course'
import { GradeLetter, Grade, computeGradeLetter } from '../models/Grade'
import { Student } from '../models/Student'
import { JwtPayload } from '../types'
import { AppError } from '../utils/AppError'
import { Filter, loadCourseForUser, studentName, studentScope } from './accessScope'
import {
  ATTENDANCE_THRESHOLD,
  GRADE_THRESHOLD,
  attendanceByStudent,
  dateRangeFilter,
  gradesByStudent,
} from './statsService'

export const REPORT_TYPES = ['attendance', 'grades', 'performance'] as const
export type ReportType = (typeof REPORT_TYPES)[number]

export interface ReportFilters {
  class?: string
  section?: string
  courseId?: string
  from?: Date
  to?: Date
}

export interface AttendanceReportRow {
  studentId: string
  rollNumber: string
  name: string
  class: string
  section: string
  total: number
  present: number
  late: number
  absent: number
  percentage: number | null
}

export interface GradeReportRow {
  courseId: string
  course: string
  code: string
  class: string
  section: string
  examType: string
  count: number
  average: number
  highest: number
  lowest: number
  /** Grades below the 40% minimum. */
  failing: number
}

export interface PerformanceReportRow {
  studentId: string
  rollNumber: string
  name: string
  class: string
  section: string
  attendancePercentage: number | null
  averageGrade: number | null
  gradeLetter: GradeLetter | null
  unreadAlerts: number
  atRisk: boolean
}

export type ReportResult =
  | { type: 'attendance'; rows: AttendanceReportRow[] }
  | { type: 'grades'; rows: GradeReportRow[] }
  | { type: 'performance'; rows: PerformanceReportRow[] }

/** Most rows a report returns. Enough for a school-level export without unbounded responses. */
const MAX_ROWS = 2000

/**
 * The courses a report may draw records from: one specific course (checked for ownership),
 * all of a teacher's courses, or everything for an admin (null = no restriction).
 */
const courseScope = async (user: JwtPayload, courseId?: string): Promise<ICourse[] | null> => {
  if (courseId) return [await loadCourseForUser(courseId, user)]
  if (user.role === 'teacher') return Course.find({ teacherId: user.userId })
  return null
}

/** Students visible to the user, narrowed by class/section and, for a single course, its roster. */
const scopedStudents = async (user: JwtPayload, f: ReportFilters, courses: ICourse[] | null) => {
  const conditions: Filter[] = [await studentScope(user), { isActive: true }]
  if (f.class) conditions.push({ class: f.class })
  if (f.section) conditions.push({ section: f.section.toUpperCase() })
  if (f.courseId && courses?.[0]) conditions.push({ class: courses[0].class, section: courses[0].section })

  return Student.find({ $and: conditions })
    .populate('userId', 'name')
    .sort({ class: 1, section: 1, rollNumber: 1 })
    .limit(MAX_ROWS)
}

const recordMatch = (ids: Types.ObjectId[], courses: ICourse[] | null, extra: Filter = {}): Filter => ({
  studentId: { $in: ids },
  ...(courses && { courseId: { $in: courses.map((c) => c._id) } }),
  ...extra,
})

const attendanceReport = async (user: JwtPayload, f: ReportFilters): Promise<AttendanceReportRow[]> => {
  const courses = await courseScope(user, f.courseId)
  const students = await scopedStudents(user, f, courses)
  const stats = await attendanceByStudent(
    recordMatch(students.map((s) => s._id), courses, dateRangeFilter(f.from, f.to))
  )

  return students.map((s) => {
    const st = stats.get(s._id.toString())
    return {
      studentId: s._id.toString(),
      rollNumber: s.rollNumber,
      name: studentName(s),
      class: s.class,
      section: s.section,
      total: st?.total ?? 0,
      present: st?.present ?? 0,
      late: st?.late ?? 0,
      absent: st?.absent ?? 0,
      percentage: st?.percentage ?? null,
    }
  })
}

const gradeReport = async (user: JwtPayload, f: ReportFilters): Promise<GradeReportRow[]> => {
  let courses = await courseScope(user, f.courseId)
  if (courses === null) courses = await Course.find({})
  courses = courses.filter(
    (c) => (!f.class || c.class === f.class) && (!f.section || c.section === f.section.toUpperCase())
  )
  if (courses.length === 0) return []

  const match: Filter = { courseId: { $in: courses.map((c) => c._id) } }
  if (f.from || f.to) {
    match.createdAt = { ...(f.from && { $gte: f.from }), ...(f.to && { $lte: endOfDay(f.to) }) }
  }

  const pct = { $multiply: [{ $divide: ['$marks', '$maxMarks'] }, 100] }
  const rows = await Grade.aggregate<{
    _id: { courseId: Types.ObjectId; examType: string }
    count: number
    average: number
    highest: number
    lowest: number
    failing: number
  }>([
    { $match: match },
    { $addFields: { pct } },
    {
      $group: {
        _id: { courseId: '$courseId', examType: '$examType' },
        count: { $sum: 1 },
        average: { $avg: '$pct' },
        highest: { $max: '$pct' },
        lowest: { $min: '$pct' },
        failing: { $sum: { $cond: [{ $lt: ['$pct', GRADE_THRESHOLD] }, 1, 0] } },
      },
    },
  ])

  const byId = new Map(courses.map((c) => [c._id.toString(), c]))
  const round1 = (n: number) => Math.round(n * 10) / 10
  return rows
    .map((r) => {
      const c = byId.get(r._id.courseId.toString())!
      return {
        courseId: c._id.toString(),
        course: c.name,
        code: c.code,
        class: c.class,
        section: c.section,
        examType: r._id.examType,
        count: r.count,
        average: round1(r.average),
        highest: round1(r.highest),
        lowest: round1(r.lowest),
        failing: r.failing,
      }
    })
    .sort((a, b) => a.course.localeCompare(b.course) || a.examType.localeCompare(b.examType))
}

const performanceReport = async (user: JwtPayload, f: ReportFilters): Promise<PerformanceReportRow[]> => {
  const courses = await courseScope(user, f.courseId)
  const students = await scopedStudents(user, f, courses)
  const ids = students.map((s) => s._id)

  const gradeDates: Filter =
    f.from || f.to ? { createdAt: { ...(f.from && { $gte: f.from }), ...(f.to && { $lte: endOfDay(f.to) }) } } : {}

  const [attendance, grades, unread] = await Promise.all([
    attendanceByStudent(recordMatch(ids, courses, dateRangeFilter(f.from, f.to))),
    gradesByStudent(recordMatch(ids, courses, gradeDates)),
    Alert.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { studentId: { $in: ids }, isRead: false } },
      { $group: { _id: '$studentId', count: { $sum: 1 } } },
    ]),
  ])
  const unreadBy = new Map(unread.map((u) => [u._id.toString(), u.count]))

  return students.map((s) => {
    const key = s._id.toString()
    const att = attendance.get(key)?.percentage ?? null
    const avg = grades.get(key)?.average ?? null
    return {
      studentId: key,
      rollNumber: s.rollNumber,
      name: studentName(s),
      class: s.class,
      section: s.section,
      attendancePercentage: att,
      averageGrade: avg,
      gradeLetter: avg === null ? null : computeGradeLetter(avg, 100),
      unreadAlerts: unreadBy.get(key) ?? 0,
      atRisk: (att !== null && att < ATTENDANCE_THRESHOLD) || (avg !== null && avg < GRADE_THRESHOLD),
    }
  })
}

/** "to" is a calendar day, so a grade created at 15:00 on that day must still be included. */
const endOfDay = (d: Date): Date => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999))

export const buildReport = async (type: ReportType, user: JwtPayload, f: ReportFilters): Promise<ReportResult> => {
  if (user.role !== 'admin' && user.role !== 'teacher') {
    throw new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN')
  }
  switch (type) {
    case 'attendance':
      return { type, rows: await attendanceReport(user, f) }
    case 'grades':
      return { type, rows: await gradeReport(user, f) }
    case 'performance':
      return { type, rows: await performanceReport(user, f) }
  }
}
