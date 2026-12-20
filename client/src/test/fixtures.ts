import type { CourseAttendanceDetail, CourseGradeDetail, ParentDashboardData, Role, StudentStats, User } from '../types'

export const makeUser = (role: Role, name = 'Test User'): User =>
  ({ _id: 'u1', name, email: 'test@example.com', role, isActive: true }) as unknown as User

export const stats: StudentStats = { attendancePercentage: 80, averageGrade: 70, unreadAlerts: 1 }

export const gradeDetails: CourseGradeDetail[] = [
  {
    courseId: 'c1',
    courseName: 'Mathematics',
    courseCode: 'MTH-10A',
    average: 70,
    exams: [{ examType: 'quiz', marks: 14, maxMarks: 20, percentage: 70, gradeLetter: 'B', createdAt: '2026-01-05T00:00:00Z' }],
  },
] as CourseGradeDetail[]

export const attendanceByCourse: CourseAttendanceDetail[] = [
  { courseId: 'c1', courseName: 'Mathematics', total: 10, present: 8, late: 0, absent: 2, percentage: 80 },
] as CourseAttendanceDetail[]

export const parentData = (over: Partial<ParentDashboardData> = {}): ParentDashboardData => ({
  role: 'parent',
  children: [
    { studentId: 's1', name: 'Aarav', rollNumber: '1', class: '10', section: 'A' },
    { studentId: 's2', name: 'Diya', rollNumber: '2', class: '8', section: 'B' },
  ],
  selectedStudentId: 's1',
  stats: { attendancePercentage: 60, averageGrade: 35, unreadAlerts: 2 },
  gradesBySubject: [{ subject: 'Maths', average: 35 }],
  gradeDetails,
  attendanceByCourse,
  alerts: [],
  ...over,
})
