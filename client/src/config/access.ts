import { ROLES, type Role } from '../types'

/**
 * Which roles may open each page. The router and the sidebar both read this,
 * so a link is shown exactly when its route is reachable.
 * The server enforces the same rules. This only decides what the UI offers.
 */
export const ROUTE_ROLES = {
  dashboard: ROLES,
  account: ROLES,
  students: ['admin', 'teacher'],
  studentDetail: ['admin', 'teacher', 'parent'],
  reportCard: ['admin', 'teacher', 'parent'],
  myReportCard: ['student'],
  attendance: ['teacher', 'admin'],
  grades: ['teacher', 'admin'],
  // Students and parents read and acknowledge alerts; staff review, raise and run the check
  alerts: ROLES,
  reports: ['admin', 'teacher'],
  approvals: ['admin'],
  classes: ['admin', 'teacher'],
} as const satisfies Record<string, readonly Role[]>

export interface NavItem {
  to: string
  label: string
  roles: readonly Role[]
}

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', roles: ROUTE_ROLES.dashboard },
  { to: '/students', label: 'Students', roles: ROUTE_ROLES.students },
  { to: '/classes', label: 'Classes', roles: ROUTE_ROLES.classes },
  { to: '/attendance', label: 'Attendance', roles: ROUTE_ROLES.attendance },
  { to: '/grades', label: 'Grades', roles: ROUTE_ROLES.grades },
  { to: '/alerts', label: 'Alerts', roles: ROUTE_ROLES.alerts },
  { to: '/report-card', label: 'Report card', roles: ROUTE_ROLES.myReportCard },
  { to: '/reports', label: 'Reports', roles: ROUTE_ROLES.reports },
  { to: '/approvals', label: 'Approvals', roles: ROUTE_ROLES.approvals },
  { to: '/account', label: 'Account', roles: ROUTE_ROLES.account },
]
