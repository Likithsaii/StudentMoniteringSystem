// Pure, deterministic demo data. No database access here, so it can be tested on its own.
import type { AlertType } from '../models/Alert'
import type { AttendanceStatus } from '../models/Attendance'
import type { ExamType } from '../models/Grade'
import { ATTENDANCE_THRESHOLD, GRADE_THRESHOLD } from '../services/statsService'

export const DEMO_PASSWORD = 'Demo@1234'
export const SCHOOL_DAYS = 30

/** Small seeded PRNG (mulberry32): the same seed always produces the same demo data. */
export const createRng = (seed: number) => {
  let a = seed >>> 0
  return (): number => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export type Rng = ReturnType<typeof createRng>

/** How a demo student tends to behave, so the dashboards and alerts have something to show. */
export type Profile = 'strong' | 'average' | 'low-attendance' | 'low-grade'

export interface SeedUser {
  key: string
  name: string
  email: string
  role: 'admin' | 'teacher' | 'student' | 'parent'
}

export interface SeedStudent {
  key: string
  userKey: string
  parentKey: string
  rollNumber: string
  class: string
  section: string
  dateOfBirth: string
  address: string
  profile: Profile
}

export interface SeedCourse {
  key: string
  name: string
  code: string
  teacherKey: string
  class: string
  section: string
  description: string
}

export const USERS: readonly SeedUser[] = [
  { key: 'admin', name: 'Asha Menon', email: 'admin@school.demo', role: 'admin' },
  { key: 't1', name: 'Vikram Iyer', email: 'vikram.iyer@school.demo', role: 'teacher' },
  { key: 't2', name: 'Neha Kapoor', email: 'neha.kapoor@school.demo', role: 'teacher' },
  { key: 'p1', name: 'Rajesh Sharma', email: 'rajesh.sharma@parent.demo', role: 'parent' },
  { key: 'p2', name: 'Sunita Verma', email: 'sunita.verma@parent.demo', role: 'parent' },
  { key: 'u1', name: 'Aarav Sharma', email: 'aarav.sharma@student.demo', role: 'student' },
  { key: 'u2', name: 'Diya Sharma', email: 'diya.sharma@student.demo', role: 'student' },
  { key: 'u3', name: 'Kabir Verma', email: 'kabir.verma@student.demo', role: 'student' },
  { key: 'u4', name: 'Ananya Verma', email: 'ananya.verma@student.demo', role: 'student' },
  { key: 'u5', name: 'Rohan Verma', email: 'rohan.verma@student.demo', role: 'student' },
]

export const STUDENTS: readonly SeedStudent[] = [
  { key: 's1', userKey: 'u1', parentKey: 'p1', rollNumber: '10A-01', class: '10', section: 'A', dateOfBirth: '2010-04-12', address: '12 Lake Road, Pune', profile: 'strong' },
  { key: 's2', userKey: 'u2', parentKey: 'p1', rollNumber: '10A-02', class: '10', section: 'A', dateOfBirth: '2010-09-03', address: '12 Lake Road, Pune', profile: 'low-attendance' },
  { key: 's3', userKey: 'u3', parentKey: 'p2', rollNumber: '10A-03', class: '10', section: 'A', dateOfBirth: '2010-01-27', address: '8 Hill View, Pune', profile: 'average' },
  { key: 's4', userKey: 'u4', parentKey: 'p2', rollNumber: '9B-01', class: '9', section: 'B', dateOfBirth: '2011-06-18', address: '8 Hill View, Pune', profile: 'low-grade' },
  { key: 's5', userKey: 'u5', parentKey: 'p2', rollNumber: '9B-02', class: '9', section: 'B', dateOfBirth: '2011-11-30', address: '8 Hill View, Pune', profile: 'average' },
]

export const COURSES: readonly SeedCourse[] = [
  { key: 'c1', name: 'Mathematics', code: 'MTH-10A', teacherKey: 't1', class: '10', section: 'A', description: 'Algebra, geometry and statistics.' },
  { key: 'c2', name: 'Science', code: 'SCI-10A', teacherKey: 't2', class: '10', section: 'A', description: 'Physics, chemistry and biology.' },
  { key: 'c3', name: 'English', code: 'ENG-9B', teacherKey: 't1', class: '9', section: 'B', description: 'Reading, writing and grammar.' },
]

/** Each teacher is assigned to every class they teach a course in, so they can add more courses there. */
export const ASSIGNMENTS: readonly { teacherKey: string; class: string; section: string }[] = [
  ...new Map(COURSES.map((c) => [`${c.teacherKey}|${c.class}|${c.section}`, { teacherKey: c.teacherKey, class: c.class, section: c.section }])).values(),
]

/** The same class+section rule the API uses: a student is enrolled when the course is for their class. */
export const enrolledStudents = (course: SeedCourse): SeedStudent[] =>
  STUDENTS.filter((s) => s.class === course.class && s.section === course.section)

/** The last `count` weekdays before `today`, oldest first, each at UTC midnight. */
export const schoolDays = (today: Date, count = SCHOOL_DAYS): Date[] => {
  const days: Date[] = []
  const cursor = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))
  while (days.length < count) {
    cursor.setUTCDate(cursor.getUTCDate() - 1)
    const weekday = cursor.getUTCDay()
    if (weekday !== 0 && weekday !== 6) days.push(new Date(cursor))
  }
  return days.reverse()
}

const STATUS_ODDS: Record<Profile, { present: number; late: number }> = {
  strong: { present: 0.95, late: 0.04 },
  average: { present: 0.85, late: 0.08 },
  'low-attendance': { present: 0.5, late: 0.1 },
  'low-grade': { present: 0.88, late: 0.06 },
}

export const pickStatus = (rng: Rng, profile: Profile): AttendanceStatus => {
  const r = rng()
  const odds = STATUS_ODDS[profile]
  if (r < odds.present) return 'present'
  if (r < odds.present + odds.late) return 'late'
  return 'absent'
}

const SCORE_RANGE: Record<Profile, [number, number]> = {
  strong: [0.85, 0.98],
  average: [0.6, 0.8],
  'low-attendance': [0.55, 0.75],
  'low-grade': [0.2, 0.36],
}

/** Whole-number marks inside the profile's range, never above maxMarks. */
export const pickMarks = (rng: Rng, profile: Profile, maxMarks: number): number => {
  const [lo, hi] = SCORE_RANGE[profile]
  return Math.min(maxMarks, Math.round((lo + rng() * (hi - lo)) * maxMarks))
}

export const EXAMS: readonly { examType: ExamType; maxMarks: number; daysAgoIndex: number }[] = [
  // daysAgoIndex is an index into schoolDays(): when the grade is dated
  { examType: 'midterm', maxMarks: 100, daysAgoIndex: 14 },
  { examType: 'assignment', maxMarks: 50, daysAgoIndex: 24 },
]

export interface PlannedAttendance {
  studentKey: string
  courseKey: string
  date: Date
  status: AttendanceStatus
}

export interface PlannedGrade {
  studentKey: string
  courseKey: string
  examType: ExamType
  marks: number
  maxMarks: number
  createdAt: Date
}

export interface PlannedAlert {
  studentKey: string
  type: AlertType
  message: string
  isRead: boolean
  triggeredByKey: string
  createdAt: Date
}

export interface SeedPlan {
  days: Date[]
  attendance: PlannedAttendance[]
  grades: PlannedGrade[]
  alerts: PlannedAlert[]
  stats: Map<string, { attendance: number; average: number }>
}

const round1 = (n: number) => Math.round(n * 10) / 10

export const buildPlan = (today: Date, seed = 20240601): SeedPlan => {
  const rng = createRng(seed)
  const days = schoolDays(today)
  const attendance: PlannedAttendance[] = []
  const grades: PlannedGrade[] = []

  for (const course of COURSES) {
    for (const student of enrolledStudents(course)) {
      for (const date of days) {
        attendance.push({ studentKey: student.key, courseKey: course.key, date, status: pickStatus(rng, student.profile) })
      }
      for (const exam of EXAMS) {
        const createdAt = new Date(days[exam.daysAgoIndex].getTime() + 10 * 60 * 60 * 1000) // 10:00 UTC
        grades.push({
          studentKey: student.key,
          courseKey: course.key,
          examType: exam.examType,
          marks: pickMarks(rng, student.profile, exam.maxMarks),
          maxMarks: exam.maxMarks,
          createdAt,
        })
      }
    }
  }

  // Per-student figures, computed the same way as the API (late counts as attended)
  const stats = new Map<string, { attendance: number; average: number }>()
  for (const s of STUDENTS) {
    const att = attendance.filter((a) => a.studentKey === s.key)
    const attended = att.filter((a) => a.status !== 'absent').length
    const gs = grades.filter((g) => g.studentKey === s.key)
    const average = gs.reduce((sum, g) => sum + (g.marks / g.maxMarks) * 100, 0) / gs.length
    stats.set(s.key, { attendance: round1((attended / att.length) * 100), average: round1(average) })
  }

  // Exactly two alerts per student: one unread about their weakest area, one older note that was read
  const lastDay = days[days.length - 1]
  const teacherOf = (s: SeedStudent) => COURSES.find((c) => c.class === s.class && c.section === s.section)!.teacherKey
  const alerts: PlannedAlert[] = []
  for (const s of STUDENTS) {
    const { attendance: att, average } = stats.get(s.key)!
    const name = USERS.find((u) => u.key === s.userKey)!.name
    const teacher = teacherOf(s)

    let first: Pick<PlannedAlert, 'type' | 'message'>
    if (att < ATTENDANCE_THRESHOLD) {
      first = { type: 'low-attendance', message: `${name} (${s.rollNumber}) has ${att}% attendance over the last ${days.length} school days, below the ${ATTENDANCE_THRESHOLD}% minimum.` }
    } else if (average < GRADE_THRESHOLD) {
      first = { type: 'low-grade', message: `${name} (${s.rollNumber}) has an average grade of ${average}%, below the ${GRADE_THRESHOLD}% minimum.` }
    } else {
      first = { type: 'behaviour', message: `${name} has shown consistent effort and good participation in class this month.` }
    }

    alerts.push({ studentKey: s.key, ...first, isRead: false, triggeredByKey: teacher, createdAt: new Date(lastDay.getTime() + 15 * 60 * 60 * 1000) })
    alerts.push({
      studentKey: s.key,
      type: 'behaviour',
      message: `${name} was reminded to bring the required materials to class.`,
      isRead: true,
      triggeredByKey: teacher,
      createdAt: new Date(days[10].getTime() + 11 * 60 * 60 * 1000),
    })
  }

  return { days, attendance, grades, alerts, stats }
}
