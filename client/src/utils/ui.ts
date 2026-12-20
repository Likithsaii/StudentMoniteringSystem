import type { AlertType, AttendanceStatus, ExamType, GradeLetter, Role } from '../types'

/** Which look a role gets: staff = classic and compact, student = playful, parent = large and simple. */
export type Experience = 'staff' | 'student' | 'parent'

export const experienceFor = (role: Role): Experience =>
  role === 'student' ? 'student' : role === 'parent' ? 'parent' : 'staff'

/** One colour per subject, chosen by a stable hash so a subject keeps its colour everywhere. */
export const SUBJECT_COLORS = ['#f97316', '#0ea5e9', '#ec4899', '#22c55e', '#8b5cf6', '#eab308', '#14b8a6'] as const
export const subjectColor = (subject: string): string => {
  let hash = 0
  for (const ch of subject) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return SUBJECT_COLORS[hash % SUBJECT_COLORS.length]
}

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'purple'

export const ROLE_TONE: Record<Role, BadgeTone> = {
  admin: 'purple',
  teacher: 'info',
  student: 'success',
  parent: 'warning',
}

export const ALERT_TONE: Record<AlertType, BadgeTone> = {
  'low-attendance': 'warning',
  'low-grade': 'danger',
  behaviour: 'info',
}

export const ALERT_LABEL: Record<AlertType, string> = {
  'low-attendance': 'Low attendance',
  'low-grade': 'Low grade',
  behaviour: 'Behaviour',
}

/** Recharts needs real colour values, not CSS variables. */
export const CHART_COLORS = {
  primary: '#6366f1',
  grid: '#94a3b8',
  axis: '#94a3b8',
}

export const GRADE_COLORS: Record<GradeLetter, string> = {
  A: '#22c55e',
  B: '#6366f1',
  C: '#f59e0b',
  D: '#f97316',
  F: '#ef4444',
}

export const GRADE_TONE: Record<GradeLetter, BadgeTone> = {
  A: 'success',
  B: 'success',
  C: 'info',
  D: 'warning',
  F: 'danger',
}

export const STATUS_TONE: Record<AttendanceStatus, BadgeTone> = {
  present: 'success',
  late: 'warning',
  absent: 'danger',
}

export const EXAM_LABEL: Record<ExamType, string> = {
  midterm: 'Midterm',
  final: 'Final',
  assignment: 'Assignment',
  quiz: 'Quiz',
}

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
}
