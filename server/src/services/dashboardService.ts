import { Types } from 'mongoose'
import { Alert, IAlert } from '../models/Alert'
import { Attendance, toUtcDay } from '../models/Attendance'
import { Course } from '../models/Course'
import { GRADE_LETTERS, Grade, GradeLetter } from '../models/Grade'
import { Student } from '../models/Student'
import { APPROVED_FILTER, User } from '../models/User'
import { AppError } from '../utils/AppError'
import { studentName } from './accessScope'
import { ATTENDANCE_THRESHOLD, GRADE_THRESHOLD, attendanceByStudent, gradesByStudent } from './statsService'

// ─── Shared record shapes ─────────────────────────────────────────────────────

export interface AtRiskStudent {
  studentId: string
  name: string
  rollNumber: string
  class: string
  section: string
  attendancePct: number | null
  avgGrade: number | null
}

export interface TeacherCourseRow {
  courseId: string
  name: string
  code: string
  class: string
  section: string
  studentCount: number
  markedToday: boolean
  presentToday: number
  lateToday: number
  absentToday: number
}

export interface ExamRecord {
  examType: string
  marks: number
  maxMarks: number
  percentage: number
  gradeLetter: string
  createdAt: string
}

export interface CourseGradeDetail {
  courseId: string
  courseName: string
  courseCode: string
  exams: ExamRecord[]
  average: number | null
}

export interface CourseAttendanceDetail {
  courseId: string
  courseName: string
  total: number
  present: number
  late: number
  absent: number
  percentage: number
}

// ─── Response shapes (mirrored in client/src/types) ──────────────────────────

export interface StudentStatsBlock {
  attendancePercentage: number | null
  averageGrade: number | null
  unreadAlerts: number
}

export interface SubjectAverage {
  subject: string
  average: number
}

export interface AdminDashboardData {
  role: 'admin'
  stats: {
    totalStudents: number
    totalTeachers: number
    totalCourses: number
    activeAlerts: number
    pendingApprovals: number
  }
  attendanceByClass: { class: string; percentage: number; total: number }[]
  gradeDistribution: { letter: GradeLetter; count: number }[]
  atRiskStudents: AtRiskStudent[]
  recentAlerts: IAlert[]
}

export interface TeacherDashboardData {
  role: 'teacher'
  stats: { myCourses: number; coursesMarkedToday: number; markedToday: boolean; pendingGrades: number }
  attendanceTrend: { date: string; percentage: number }[]
  courses: TeacherCourseRow[]
  atRiskStudents: AtRiskStudent[]
}

export interface StudentDashboardData {
  role: 'student'
  hasProfile: boolean
  stats: StudentStatsBlock
  gradesBySubject: SubjectAverage[]
  gradeDetails: CourseGradeDetail[]
  attendanceByCourse: CourseAttendanceDetail[]
}

export interface ParentChild {
  studentId: string
  name: string
  rollNumber: string
  class: string
  section: string
}

export interface ParentDashboardData {
  role: 'parent'
  children: ParentChild[]
  selectedStudentId: string | null
  stats: StudentStatsBlock
  gradesBySubject: SubjectAverage[]
  gradeDetails: CourseGradeDetail[]
  attendanceByCourse: CourseAttendanceDetail[]
  alerts: IAlert[]
}

export type DashboardData =
  | AdminDashboardData
  | TeacherDashboardData
  | StudentDashboardData
  | ParentDashboardData

// ─── Helpers ─────────────────────────────────────────────────────────────────

type Filter = Record<string, unknown>

const round1 = (n: number): number => Math.round(n * 10) / 10
const pct = (attended: number, total: number): number => (total === 0 ? 0 : round1((attended / total) * 100))

const attendedSum = { $sum: { $cond: [{ $in: ['$status', ['present', 'late']] }, 1, 0] } }
const countStatus = (s: string) => ({ $sum: { $cond: [{ $eq: ['$status', s] }, 1, 0] } })

const DAY_MS = 24 * 60 * 60 * 1000
const TREND_DAYS = 30

const emptyStats: StudentStatsBlock = { attendancePercentage: null, averageGrade: null, unreadAlerts: 0 }

/** Students whose attendance OR average grade is below the threshold. */
const computeAtRiskStudents = async (studentFilter: Filter, limit = 10): Promise<AtRiskStudent[]> => {
  const students = await Student.find({ isActive: true, ...studentFilter })
    .populate<{ userId: { name: string } | null }>('userId', 'name')
    .limit(60)
    .lean()

  if (students.length === 0) return []

  const ids = students.map((s) => s._id as Types.ObjectId)
  const [attStats, gradeStats] = await Promise.all([
    attendanceByStudent({ studentId: { $in: ids } }),
    gradesByStudent({ studentId: { $in: ids } }),
  ])

  const risks: AtRiskStudent[] = []
  for (const s of students) {
    const key = (s._id as Types.ObjectId).toString()
    const att = attStats.get(key)?.percentage ?? null
    const avg = gradeStats.get(key)?.average ?? null
    if ((att !== null && att < ATTENDANCE_THRESHOLD) || (avg !== null && avg < GRADE_THRESHOLD)) {
      risks.push({
        studentId: key,
        name: (s.userId as unknown as { name?: string } | null)?.name ?? 'Unknown',
        rollNumber: s.rollNumber,
        class: s.class,
        section: s.section,
        attendancePct: att,
        avgGrade: avg,
      })
    }
  }
  return risks.slice(0, limit)
}

/** Full grade and attendance breakdown for one student — used by both student and parent dashboards. */
const studentDetailedMetrics = async (
  studentId: Types.ObjectId,
  studentClass: string,
  studentSection: string
): Promise<{ gradeDetails: CourseGradeDetail[]; attendanceByCourse: CourseAttendanceDetail[] }> => {
  const [rawGrades, attByCourse] = await Promise.all([
    Grade.find({ studentId })
      .populate<{ courseId: { _id: Types.ObjectId; name: string; code: string } | null }>('courseId', 'name code')
      .sort({ createdAt: 1 }),
    // Start from Course so every course the student is enrolled in appears, even with zero records.
    // Starting from Attendance silently drops courses where no attendance has been marked yet.
    Course.aggregate<{
      _id: Types.ObjectId
      name: string
      total: number
      present: number
      late: number
      absent: number
    }>([
      { $match: { class: studentClass, section: studentSection } },
      {
        $lookup: {
          from: Attendance.collection.name,
          let: { cid: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [{ $eq: ['$courseId', '$$cid'] }, { $eq: ['$studentId', studentId] }],
                },
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                present: countStatus('present'),
                late: countStatus('late'),
                absent: countStatus('absent'),
              },
            },
          ],
          as: 'attStats',
        },
      },
      {
        $project: {
          name: 1,
          total: { $ifNull: [{ $arrayElemAt: ['$attStats.total', 0] }, 0] },
          present: { $ifNull: [{ $arrayElemAt: ['$attStats.present', 0] }, 0] },
          late: { $ifNull: [{ $arrayElemAt: ['$attStats.late', 0] }, 0] },
          absent: { $ifNull: [{ $arrayElemAt: ['$attStats.absent', 0] }, 0] },
        },
      },
      { $sort: { name: 1 } },
    ]),
  ])

  // Group grades by course
  const courseMap = new Map<string, CourseGradeDetail>()
  for (const g of rawGrades) {
    const course = g.courseId as { _id: Types.ObjectId; name: string; code: string } | null
    if (!course) continue
    const key = course._id.toString()
    if (!courseMap.has(key)) {
      courseMap.set(key, { courseId: key, courseName: course.name, courseCode: course.code, exams: [], average: null })
    }
    const detail = courseMap.get(key)!
    detail.exams.push({
      examType: g.examType,
      marks: g.marks,
      maxMarks: g.maxMarks,
      percentage: round1((g.marks / g.maxMarks) * 100),
      gradeLetter: g.gradeLetter,
      createdAt: g.createdAt.toISOString(),
    })
  }
  for (const [, detail] of courseMap) {
    if (detail.exams.length > 0) {
      detail.average = round1(detail.exams.reduce((s, e) => s + e.percentage, 0) / detail.exams.length)
    }
  }

  return {
    gradeDetails: Array.from(courseMap.values()).sort((a, b) => a.courseName.localeCompare(b.courseName)),
    attendanceByCourse: attByCourse.map((r) => ({
      courseId: r._id.toString(),
      courseName: r.name,
      total: r.total,
      present: r.present,
      late: r.late,
      absent: r.absent,
      percentage: pct(r.present + r.late, r.total),
    })),
  }
}

// ─── Admin ───────────────────────────────────────────────────────────────────

export const adminDashboard = async (): Promise<AdminDashboardData> => {
  const [
    totalStudents,
    totalTeachers,
    totalCourses,
    activeAlerts,
    pendingApprovals,
    byClass,
    letters,
    atRiskStudents,
    recentAlerts,
  ] = await Promise.all([
    Student.countDocuments({ isActive: true }),
    User.countDocuments({ role: 'teacher', isActive: true, ...APPROVED_FILTER }),
    Course.countDocuments({}),
    Alert.countDocuments({ isRead: false }),
    User.countDocuments({ status: 'pending' }),
    // Start from Student so EVERY enrolled class appears — even those with no courses or no
    // attendance yet. Starting from Course or Attendance silently drops any class that
    // hasn't had a course set up or any attendance marked.
    Student.aggregate<{ _id: { class: string; section: string }; total: number; attended: number }>([
      // 1. All distinct class+section combos that have at least one active student
      { $match: { isActive: true } },
      {
        $group: {
          _id: { class: '$class', section: '$section' },
        },
      },
      // 2. Find every course for this class+section
      {
        $lookup: {
          from: Course.collection.name,
          let: { cls: '$_id.class', sec: '$_id.section' },
          pipeline: [
            {
              $match: {
                $expr: { $and: [{ $eq: ['$class', '$$cls'] }, { $eq: ['$section', '$$sec'] }] },
              },
            },
            { $project: { _id: 1 } },
          ],
          as: 'courses',
        },
      },
      // 3. Sum all attendance records across those courses
      {
        $lookup: {
          from: Attendance.collection.name,
          let: { cids: '$courses._id' },
          pipeline: [
            { $match: { $expr: { $in: ['$courseId', '$$cids'] } } },
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                attended: attendedSum,
              },
            },
          ],
          as: 'attStats',
        },
      },
      // 4. Default to 0 when the class has no courses or no records yet
      {
        $project: {
          total: { $ifNull: [{ $arrayElemAt: ['$attStats.total', 0] }, 0] },
          attended: { $ifNull: [{ $arrayElemAt: ['$attStats.attended', 0] }, 0] },
        },
      },
      { $sort: { '_id.class': 1, '_id.section': 1 } },
    ]),
    Grade.aggregate<{ _id: GradeLetter; count: number }>([
      { $group: { _id: '$gradeLetter', count: { $sum: 1 } } },
    ]),
    computeAtRiskStudents({}),
    Alert.find({ isRead: false }).sort({ createdAt: -1 }).limit(5),
  ])

  const counts = new Map(letters.map((l) => [l._id, l.count]))

  return {
    role: 'admin',
    stats: { totalStudents, totalTeachers, totalCourses, activeAlerts, pendingApprovals },
    attendanceByClass: byClass.map((r) => ({
      class: `${r._id.class}-${r._id.section}`,
      percentage: pct(r.attended, r.total),
      total: r.total,
    })),
    gradeDistribution: GRADE_LETTERS.map((letter) => ({ letter, count: counts.get(letter) ?? 0 })),
    atRiskStudents,
    recentAlerts,
  }
}

// ─── Teacher ─────────────────────────────────────────────────────────────────

export const teacherDashboard = async (userId: string): Promise<TeacherDashboardData> => {
  const coursesDocs = await Course.find({ teacherId: userId }).select('name code class section')
  if (coursesDocs.length === 0) {
    return {
      role: 'teacher',
      stats: { myCourses: 0, coursesMarkedToday: 0, markedToday: false, pendingGrades: 0 },
      attendanceTrend: [],
      courses: [],
      atRiskStudents: [],
    }
  }

  const courseIds = coursesDocs.map((c) => c._id)
  const today = toUtcDay(new Date())
  const since = new Date(today.getTime() - (TREND_DAYS - 1) * DAY_MS)

  const pairKey = (c: { class: string; section: string }) => `${c.class}|${c.section}`
  const pairs = [
    ...new Map(coursesDocs.map((c) => [pairKey(c), { class: c.class, section: c.section }])).values(),
  ]

  const [todayAtt, trend, enrolled, graded, atRiskStudents] = await Promise.all([
    // Per-course today attendance breakdown
    Attendance.aggregate<{ _id: Types.ObjectId; present: number; late: number; absent: number }>([
      { $match: { courseId: { $in: courseIds }, date: today } },
      {
        $group: {
          _id: '$courseId',
          present: countStatus('present'),
          late: countStatus('late'),
          absent: countStatus('absent'),
        },
      },
    ]),
    Attendance.aggregate<{ _id: Date; total: number; attended: number }>([
      { $match: { courseId: { $in: courseIds }, date: { $gte: since } } },
      { $group: { _id: '$date', total: { $sum: 1 }, attended: attendedSum } },
      { $sort: { _id: 1 } },
    ]),
    Student.aggregate<{ _id: { class: string; section: string }; count: number }>([
      { $match: { isActive: true, $or: pairs } },
      { $group: { _id: { class: '$class', section: '$section' }, count: { $sum: 1 } } },
    ]),
    Grade.aggregate<{ _id: Types.ObjectId; graded: number }>([
      { $match: { courseId: { $in: courseIds } } },
      { $group: { _id: { courseId: '$courseId', studentId: '$studentId' } } },
      { $group: { _id: '$_id.courseId', graded: { $sum: 1 } } },
    ]),
    computeAtRiskStudents({ $or: pairs }),
  ])

  const todayMap = new Map(todayAtt.map((r) => [r._id.toString(), r]))
  const enrolledByPair = new Map(enrolled.map((e) => [pairKey(e._id), e.count]))
  const gradedByCourse = new Map(graded.map((g) => [g._id.toString(), g.graded]))

  let pendingGrades = 0
  for (const c of coursesDocs) {
    const students = enrolledByPair.get(pairKey(c)) ?? 0
    pendingGrades += Math.max(0, students - (gradedByCourse.get(c._id.toString()) ?? 0))
  }

  const courses: TeacherCourseRow[] = coursesDocs.map((c) => {
    const todayCourse = todayMap.get(c._id.toString())
    return {
      courseId: c._id.toString(),
      name: c.name,
      code: c.code,
      class: c.class,
      section: c.section,
      studentCount: enrolledByPair.get(pairKey(c)) ?? 0,
      markedToday: Boolean(todayCourse),
      presentToday: todayCourse?.present ?? 0,
      lateToday: todayCourse?.late ?? 0,
      absentToday: todayCourse?.absent ?? 0,
    }
  })

  return {
    role: 'teacher',
    stats: {
      myCourses: coursesDocs.length,
      coursesMarkedToday: todayAtt.length,
      markedToday: todayAtt.length === coursesDocs.length,
      pendingGrades,
    },
    attendanceTrend: trend.map((d) => ({
      date: d._id.toISOString().slice(0, 10),
      percentage: pct(d.attended, d.total),
    })),
    courses,
    atRiskStudents,
  }
}

// ─── Student and parent ──────────────────────────────────────────────────────

const studentMetrics = async (
  studentId: Types.ObjectId,
  studentClass: string,
  studentSection: string
): Promise<{
  stats: StudentStatsBlock
  gradesBySubject: SubjectAverage[]
  gradeDetails: CourseGradeDetail[]
  attendanceByCourse: CourseAttendanceDetail[]
}> => {
  const key = studentId.toString()
  const [attendance, grades, unreadAlerts, bySubject, detailed] = await Promise.all([
    attendanceByStudent({ studentId }),
    gradesByStudent({ studentId }),
    Alert.countDocuments({ studentId, isRead: false }),
    Grade.aggregate<SubjectAverage>([
      { $match: { studentId } },
      {
        $group: {
          _id: '$courseId',
          average: { $avg: { $multiply: [{ $divide: ['$marks', '$maxMarks'] }, 100] } },
        },
      },
      { $lookup: { from: Course.collection.name, localField: '_id', foreignField: '_id', as: 'course' } },
      { $unwind: '$course' },
      { $project: { _id: 0, subject: '$course.name', average: { $round: ['$average', 1] } } },
      { $sort: { subject: 1 } },
    ]),
    studentDetailedMetrics(studentId, studentClass, studentSection),
  ])

  return {
    stats: {
      attendancePercentage: attendance.get(key)?.percentage ?? null,
      averageGrade: grades.get(key)?.average ?? null,
      unreadAlerts,
    },
    gradesBySubject: bySubject,
    ...detailed,
  }
}

export const studentDashboard = async (userId: string): Promise<StudentDashboardData> => {
  const student = await Student.findOne({ userId, isActive: true })
  if (!student) {
    return {
      role: 'student',
      hasProfile: false,
      stats: emptyStats,
      gradesBySubject: [],
      gradeDetails: [],
      attendanceByCourse: [],
    }
  }
  const metrics = await studentMetrics(student._id, student.class, student.section)
  return { role: 'student', hasProfile: true, ...metrics }
}

export const parentDashboard = async (
  userId: string,
  requestedStudentId?: string
): Promise<ParentDashboardData> => {
  const children = await Student.find({ parentId: userId, isActive: true })
    .populate('userId', 'name')
    .sort({ rollNumber: 1 })

  const list: ParentChild[] = children.map((c) => ({
    studentId: c._id.toString(),
    name: studentName(c),
    rollNumber: c.rollNumber,
    class: c.class,
    section: c.section,
  }))

  if (children.length === 0) {
    return {
      role: 'parent',
      children: [],
      selectedStudentId: null,
      stats: emptyStats,
      gradesBySubject: [],
      gradeDetails: [],
      attendanceByCourse: [],
      alerts: [],
    }
  }

  const selected = requestedStudentId
    ? children.find((c) => c._id.toString() === requestedStudentId)
    : children[0]
  if (!selected) throw new AppError('Student not found', 404, 'NOT_FOUND')

  const [metrics, alerts] = await Promise.all([
    studentMetrics(selected._id, selected.class, selected.section),
    Alert.find({ studentId: selected._id }).sort({ isRead: 1, createdAt: -1 }).limit(10),
  ])

  return {
    role: 'parent',
    children: list,
    selectedStudentId: selected._id.toString(),
    ...metrics,
    alerts,
  }
}
