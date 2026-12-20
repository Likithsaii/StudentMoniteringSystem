// ─── Enums (mirror server types) ─────────────────────────────────────────────

export enum Role {
  ADMIN = 'admin',
  TEACHER = 'teacher',
  STUDENT = 'student',
  PARENT = 'parent',
}

export enum AttendanceStatus {
  PRESENT = 'present',
  ABSENT = 'absent',
  LATE = 'late',
  EXCUSED = 'excused',
}

export enum AssessmentType {
  QUIZ = 'quiz',
  ASSIGNMENT = 'assignment',
  MIDTERM = 'midterm',
  FINAL = 'final',
  PROJECT = 'project',
}

export enum Term {
  TERM1 = 'term1',
  TERM2 = 'term2',
  TERM3 = 'term3',
}

// ─── Domain types ─────────────────────────────────────────────────────────────

export interface User {
  id: string
  email: string
  role: Role
  firstName: string
  lastName: string
  phone?: string
  isActive: boolean
  fullName: string
  createdAt: string
}

export interface Student {
  _id: string
  userId: User | string
  studentId: string
  classId?: Class | string
  parentIds: string[]
  dateOfBirth?: string
  enrollmentDate: string
  academicYear: string
  section?: string
}

export interface Teacher {
  _id: string
  userId: User | string
  employeeId: string
  subjects: string[]
  classIds: string[]
  qualification?: string
}

export interface Class {
  _id: string
  name: string
  grade: number
  section: string
  academicYear: string
  classTeacherId?: string
  subjects: { name: string; teacherId: string }[]
  studentIds: string[]
}

export interface AttendanceRecord {
  _id: string
  studentId: string
  classId: string
  date: string
  status: AttendanceStatus
  subject?: string
  markedBy: string
  notes?: string
}

export interface Grade {
  _id: string
  studentId: string
  classId: string
  subject: string
  assessmentType: AssessmentType
  title: string
  score: number
  maxScore: number
  percentage: number
  academicYear: string
  term: Term
  gradedBy: string
  gradedAt: string
}

export interface Announcement {
  _id: string
  title: string
  content: string
  author: User | string
  targetRoles: Role[]
  targetClassIds: string[]
  isActive: boolean
  publishedAt: string
  expiresAt?: string
}

// ─── API types ────────────────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  message?: string
  error?: string
  pagination?: PaginationMeta
}

export interface PaginationMeta {
  total: number
  page: number
  limit: number
  pages: number
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
}

export interface LoginResponse {
  user: User
  accessToken: string
  refreshToken: string
}
