// ─── Enums ────────────────────────────────────────────────────────────────────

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

// ─── JWT Payloads ──────────────────────────────────────────────────────────────

export interface JwtPayload {
  userId: string
  role: Role
  email: string
}

/** Refresh token payload — adds jti (JWT ID) for server-side revocation */
export interface RefreshJwtPayload extends JwtPayload {
  jti: string
}

// ─── API Response Shapes ───────────────────────────────────────────────────────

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

export interface PaginationQuery {
  page?: string
  limit?: string
  sortBy?: string
  order?: 'asc' | 'desc'
}
