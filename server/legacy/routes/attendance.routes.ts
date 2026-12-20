import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import { requireRole } from '../middleware/rbac.middleware'
import * as attendance from '../controllers/attendance.controller'
import { Role } from '../types'

const router = Router()

router.use(authenticate)

router.get(
  '/',
  requireRole(Role.ADMIN, Role.TEACHER),
  attendance.listAttendance
)
router.post(
  '/',
  requireRole(Role.ADMIN, Role.TEACHER),
  attendance.markAttendance
)
router.post(
  '/bulk',
  requireRole(Role.ADMIN, Role.TEACHER),
  attendance.bulkMarkAttendance
)
router.put(
  '/:id',
  requireRole(Role.ADMIN, Role.TEACHER),
  attendance.updateAttendance
)
router.get(
  '/student/:studentId',
  requireRole(Role.ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT),
  attendance.getStudentAttendanceSummary
)

export default router
