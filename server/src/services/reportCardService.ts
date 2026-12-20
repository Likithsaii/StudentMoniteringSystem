import { Types } from 'mongoose'
import { Alert } from '../models/Alert'
import { Attendance } from '../models/Attendance'
import { Course } from '../models/Course'
import { Grade, computeGradeLetter, type ExamType, type GradeLetter } from '../models/Grade'
import type { IStudent } from '../models/Student'
import { Filter } from './accessScope'
import { ATTENDANCE_THRESHOLD, GRADE_THRESHOLD, dateRangeFilter } from './statsService'

interface AttendanceBlock {
  total: number
  present: number
  late: number
  absent: number
  /** (present + late) / total, one decimal. */
  percentage: number
}

export interface ReportCard {
  generatedAt: Date
  period: { from: Date | null; to: Date | null }
  thresholds: { attendance: number; grade: number }
  student: {
    id: string
    name: string
    email: string
    rollNumber: string
    class: string
    section: string
    dateOfBirth: Date
    admissionDate: Date
    parentName: string | null
    isActive: boolean
  }
  courses: {
    courseId: string
    name: string
    code: string
    teacher: string | null
    attendance: AttendanceBlock | null
    grades: { examType: ExamType; marks: number; maxMarks: number; percentage: number; gradeLetter: GradeLetter; remarks: string | null; date: Date }[]
    average: number | null
    gradeLetter: GradeLetter | null
  }[]
  overall: { attendance: AttendanceBlock | null; average: number | null; gradeLetter: GradeLetter | null; assessments: number }
  alerts: { total: number; unread: number; recent: { type: string; message: string; isRead: boolean; createdAt: Date }[] }
}

const round1 = (n: number) => Math.round(n * 10) / 10
const pct = (marks: number, max: number) => round1((marks / max) * 100)
const countStatus = (status: string) => ({ $sum: { $cond: [{ $eq: ['$status', status] }, 1, 0] } })
const toBlock = (r: { total: number; present: number; late: number; absent: number }): AttendanceBlock => ({
  total: r.total,
  present: r.present,
  late: r.late,
  absent: r.absent,
  percentage: r.total === 0 ? 0 : round1(((r.present + r.late) / r.total) * 100),
})
const endOfDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999))

type NamedRef = { name?: string } | null

/**
 * Everything one printed report card needs. Courses are the student's class courses plus any
 * course they have records in (e.g. from before a section change), so no history is hidden.
 */
export const buildReportCard = async (student: IStudent, range: { from?: Date; to?: Date }): Promise<ReportCard> => {
  await student.populate([
    { path: 'userId', select: 'name email' },
    { path: 'parentId', select: 'name' },
  ])
  const sid = student._id

  const gradeMatch: Filter = { studentId: sid }
  if (range.from || range.to) {
    gradeMatch.createdAt = { ...(range.from && { $gte: range.from }), ...(range.to && { $lte: endOfDay(range.to) }) }
  }

  const [attendanceRows, grades, classCourses, alertTotal, alertUnread, recentAlerts] = await Promise.all([
    Attendance.aggregate<{ _id: Types.ObjectId; total: number; present: number; late: number; absent: number }>([
      { $match: { studentId: sid, ...dateRangeFilter(range.from, range.to) } },
      { $group: { _id: '$courseId', total: { $sum: 1 }, present: countStatus('present'), late: countStatus('late'), absent: countStatus('absent') } },
    ]),
    Grade.find(gradeMatch).sort({ createdAt: 1 }),
    Course.find({ class: student.class, section: student.section }).populate('teacherId', 'name'),
    Alert.countDocuments({ studentId: sid }),
    Alert.countDocuments({ studentId: sid, isRead: false }),
    Alert.find({ studentId: sid }).sort({ createdAt: -1 }).limit(5),
  ])

  // Courses outside the current class that still have records for this student
  const known = new Set(classCourses.map((c) => c._id.toString()))
  const extraIds = [
    ...new Set([...attendanceRows.map((r) => r._id.toString()), ...grades.map((g) => g.courseId.toString())]),
  ].filter((id) => !known.has(id))
  const extraCourses = extraIds.length > 0 ? await Course.find({ _id: { $in: extraIds } }).populate('teacherId', 'name') : []

  const attendanceBy = new Map(attendanceRows.map((r) => [r._id.toString(), toBlock(r)]))
  const courses = [...classCourses, ...extraCourses]
    .map((c) => {
      const id = c._id.toString()
      const own = grades.filter((g) => g.courseId.toString() === id)
      const average = own.length ? round1(own.reduce((s, g) => s + (g.marks / g.maxMarks) * 100, 0) / own.length) : null
      return {
        courseId: id,
        name: c.name,
        code: c.code,
        teacher: (c.teacherId as unknown as NamedRef)?.name ?? null,
        attendance: attendanceBy.get(id) ?? null,
        grades: own.map((g) => ({
          examType: g.examType,
          marks: g.marks,
          maxMarks: g.maxMarks,
          percentage: pct(g.marks, g.maxMarks),
          gradeLetter: g.gradeLetter,
          remarks: g.remarks ?? null,
          date: g.createdAt,
        })),
        average,
        gradeLetter: average === null ? null : computeGradeLetter(average, 100),
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))

  const totals = attendanceRows.reduce(
    (t, r) => ({ total: t.total + r.total, present: t.present + r.present, late: t.late + r.late, absent: t.absent + r.absent }),
    { total: 0, present: 0, late: 0, absent: 0 }
  )
  // Same definition as the dashboards: the mean of every assessment's percentage
  const overallAverage = grades.length
    ? round1(grades.reduce((s, g) => s + (g.marks / g.maxMarks) * 100, 0) / grades.length)
    : null

  const account = student.userId as unknown as { name?: string; email?: string } | null
  return {
    generatedAt: new Date(),
    period: { from: range.from ?? null, to: range.to ?? null },
    thresholds: { attendance: ATTENDANCE_THRESHOLD, grade: GRADE_THRESHOLD },
    student: {
      id: sid.toString(),
      name: account?.name ?? 'Unknown',
      email: account?.email ?? '',
      rollNumber: student.rollNumber,
      class: student.class,
      section: student.section,
      dateOfBirth: student.dateOfBirth,
      admissionDate: student.admissionDate,
      parentName: (student.parentId as unknown as NamedRef)?.name ?? null,
      isActive: student.isActive,
    },
    courses,
    overall: {
      attendance: totals.total > 0 ? toBlock(totals) : null,
      average: overallAverage,
      gradeLetter: overallAverage === null ? null : computeGradeLetter(overallAverage, 100),
      assessments: grades.length,
    },
    alerts: {
      total: alertTotal,
      unread: alertUnread,
      recent: recentAlerts.map((a) => ({ type: a.type, message: a.message, isRead: a.isRead, createdAt: a.createdAt })),
    },
  }
}
