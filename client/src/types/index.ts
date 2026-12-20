// Mirrors the server models in server/src/models. Dates arrive as ISO strings because
// JSON has no Date type, and `_id` is the string form of the ObjectId.

export const ROLES = ['admin', 'teacher', 'student', 'parent'] as const
export type Role = (typeof ROLES)[number]

export const ATTENDANCE_STATUSES = ['present', 'absent', 'late'] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

export const EXAM_TYPES = ['midterm', 'final', 'assignment', 'quiz'] as const
export type ExamType = (typeof EXAM_TYPES)[number]

export const GRADE_LETTERS = ['A', 'B', 'C', 'D', 'F'] as const
export type GradeLetter = (typeof GRADE_LETTERS)[number]

export const ALERT_TYPES = ['low-attendance', 'low-grade', 'behaviour'] as const
export type AlertType = (typeof ALERT_TYPES)[number]

export type ISODate = string

export const USER_STATUSES = ['pending', 'approved', 'rejected'] as const
export type UserStatus = (typeof USER_STATUSES)[number]

/** Roles that can be requested at signup (admin accounts cannot). */
export const SIGNUP_ROLES = ['student', 'teacher', 'parent'] as const
export type SignupRole = (typeof SIGNUP_ROLES)[number]

/** A reference field is an id string, or the full document when the server populated it. */
export type Ref<T> = string | T

// ─── Models ──────────────────────────────────────────────────────────────────

export interface User {
  _id: string
  name: string
  email: string
  role: Role
  isActive: boolean
  /** Self-registered accounts are pending until an admin reviews them. */
  status: UserStatus
  /** Class, section and date of birth a student gave at signup. */
  signupDetails?: { class: string; section: string; dateOfBirth: ISODate }
  reviewedAt?: ISODate
  createdAt: ISODate
  updatedAt: ISODate
}

export interface Student {
  _id: string
  userId: Ref<User>
  rollNumber: string
  class: string
  section: string
  parentId?: Ref<User>
  dateOfBirth: ISODate
  address?: string
  admissionDate: ISODate
  isActive: boolean
}

export interface Course {
  _id: string
  name: string
  code: string
  teacherId: Ref<User>
  class: string
  section: string
  description?: string
  createdAt: ISODate
}

export interface Attendance {
  _id: string
  studentId: Ref<Student>
  courseId: Ref<Course>
  date: ISODate
  status: AttendanceStatus
  markedBy: Ref<User>
  remarks?: string
}

export interface Grade {
  _id: string
  studentId: Ref<Student>
  courseId: Ref<Course>
  examType: ExamType
  marks: number
  maxMarks: number
  gradeLetter: GradeLetter
  remarks?: string
  gradedBy: Ref<User>
  createdAt: ISODate
}

export interface Alert {
  _id: string
  studentId: Ref<Student>
  type: AlertType
  message: string
  isRead: boolean
  createdAt: ISODate
  /** Absent when the system raised the alert automatically. */
  triggeredBy?: Ref<User>
}

// ─── API envelope ────────────────────────────────────────────────────────────

export interface Pagination {
  total: number
  page: number
  limit: number
  pages: number
}

export interface ApiSuccess<T> {
  success: true
  data: T
  message?: string
  pagination?: Pagination
}

export interface ApiFailure {
  success: false
  error: string
  /** Machine-readable reason, e.g. TOKEN_EXPIRED or VALIDATION_ERROR. */
  code?: string
}

// ─── Response shapes for the list/detail endpoints ───────────────────────────

export interface AttendanceSummary {
  total: number
  present: number
  late: number
  absent: number
  /** (present + late) / total, one decimal. */
  percentage: number
}

/** GET /attendance/student/:id */
export interface AttendanceHistory {
  records: Attendance[]
  summary: AttendanceSummary | null
}

/** GET /attendance/course/:id?date= */
export interface DayAttendance {
  date: ISODate
  records: { _id: string; studentId: string; status: AttendanceStatus; remarks?: string }[]
}

export interface CourseStatsRow {
  studentId: string
  rollNumber: string
  name: string
  total: number
  present: number
  late: number
  absent: number
  /** Null when the student has no records yet. */
  percentage: number | null
  belowThreshold: boolean
}

/** GET /attendance/course/:id/stats */
export interface CourseAttendanceStats {
  course: { id: string; name: string; code: string }
  threshold: number
  students: CourseStatsRow[]
}

export interface GradeSummary {
  count: number
  average: number
}

/** GET /grades/student/:id */
export interface StudentGrades {
  grades: Grade[]
  summary: GradeSummary | null
}

/** GET /alerts */
export interface AlertsData {
  alerts: Alert[]
  unreadCount: number
}

export interface AttendanceBlock {
  total: number
  present: number
  late: number
  absent: number
  percentage: number
}

/** GET /students/:id/report-card and /students/me/report-card */
export interface ReportCard {
  generatedAt: ISODate
  period: { from: ISODate | null; to: ISODate | null }
  thresholds: { attendance: number; grade: number }
  student: {
    id: string
    name: string
    email: string
    rollNumber: string
    class: string
    section: string
    dateOfBirth: ISODate
    admissionDate: ISODate
    parentName: string | null
    isActive: boolean
  }
  courses: {
    courseId: string
    name: string
    code: string
    teacher: string | null
    attendance: AttendanceBlock | null
    grades: { examType: ExamType; marks: number; maxMarks: number; percentage: number; gradeLetter: GradeLetter; remarks: string | null; date: ISODate }[]
    average: number | null
    gradeLetter: GradeLetter | null
  }[]
  overall: { attendance: AttendanceBlock | null; average: number | null; gradeLetter: GradeLetter | null; assessments: number }
  alerts: { total: number; unread: number; recent: { type: AlertType; message: string; isRead: boolean; createdAt: ISODate }[] }
}

/** POST /alerts/generate */
export interface GenerateAlertsResult {
  studentsChecked: number
  alertsCreated: number
  alertsSkipped: number
}

/** GET /classes: one entry per class + section */
export interface ClassSummary {
  class: string
  section: string
  /** Active students; they are enrolled in every course of the class. */
  students: number
  courses: { _id: string; name: string; code: string; description: string; teacherId: string | null; teacherName: string | null }[]
  teachers: { assignmentId: string; teacherId: string; name: string; email: string }[]
  /** Admins: always. Teachers: only for classes they are assigned to. */
  canAddCourse: boolean
}

/** GET /students/filters */
export interface StudentFilters {
  classes: string[]
  sections: string[]
}

// ─── GET /reports/:type ──────────────────────────────────────────────────────

export const REPORT_TYPES = ['attendance', 'grades', 'performance'] as const
export type ReportType = (typeof REPORT_TYPES)[number]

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
  examType: ExamType
  count: number
  average: number
  highest: number
  lowest: number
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

// ─── GET /dashboard (one payload shape per role, told apart by `role`) ───────

export interface StudentStats {
  /** Null until the student has at least one attendance record. */
  attendancePercentage: number | null
  /** Null until the student has at least one grade. */
  averageGrade: number | null
  unreadAlerts: number
}

export interface SubjectAverage {
  subject: string
  average: number
}

/** One exam result inside a CourseGradeDetail. */
export interface ExamRecord {
  examType: string
  marks: number
  maxMarks: number
  percentage: number
  gradeLetter: string
  createdAt: ISODate
}

/** All grades for one course, with individual exam records and an overall average. */
export interface CourseGradeDetail {
  courseId: string
  courseName: string
  courseCode: string
  exams: ExamRecord[]
  /** Null when the course has no grades yet. */
  average: number | null
}

/** Attendance totals for one course. */
export interface CourseAttendanceDetail {
  courseId: string
  courseName: string
  total: number
  present: number
  late: number
  absent: number
  percentage: number
}

/** One row in the teacher's course breakdown. */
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

/** A student flagged for low attendance or low grades. */
export interface AtRiskStudent {
  studentId: string
  name: string
  rollNumber: string
  class: string
  section: string
  /** Null when the student has no attendance records. */
  attendancePct: number | null
  /** Null when the student has no grade records. */
  avgGrade: number | null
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
  /** Up to 10 students with attendance below 75% or average grade below 40%. */
  atRiskStudents: AtRiskStudent[]
  /** Last 5 unread alerts across all students. */
  recentAlerts: Alert[]
}

export interface TeacherDashboardData {
  role: 'teacher'
  stats: { myCourses: number; coursesMarkedToday: number; markedToday: boolean; pendingGrades: number }
  attendanceTrend: { date: ISODate; percentage: number }[]
  /** One row per course this teacher teaches. */
  courses: TeacherCourseRow[]
  /** Students in this teacher's classes who are below the thresholds. */
  atRiskStudents: AtRiskStudent[]
}

export interface StudentDashboardData {
  role: 'student'
  hasProfile: boolean
  stats: StudentStats
  gradesBySubject: SubjectAverage[]
  /** All individual exam results grouped by course. */
  gradeDetails: CourseGradeDetail[]
  /** Attendance totals for each course. */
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
  stats: StudentStats
  gradesBySubject: SubjectAverage[]
  /** All individual exam results for the selected child, grouped by course. */
  gradeDetails: CourseGradeDetail[]
  /** Attendance totals per course for the selected child. */
  attendanceByCourse: CourseAttendanceDetail[]
  /** Unread first, then newest. */
  alerts: Alert[]
}

export type DashboardData =
  | AdminDashboardData
  | TeacherDashboardData
  | StudentDashboardData
  | ParentDashboardData

/** Body returned by POST /auth/login and /auth/register. */
export interface AuthPayload {
  user: User
  accessToken: string
}
