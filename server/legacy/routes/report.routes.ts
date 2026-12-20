import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import { requireRole } from '../middleware/rbac.middleware'
import * as reports from '../controllers/report.controller'
import { Role } from '../types'

const router = Router()

router.use(authenticate)

router.get(
  '/attendance',
  requireRole(Role.ADMIN),
  reports.getAttendanceReport
)
router.get(
  '/academic',
  requireRole(Role.ADMIN),
  reports.getAcademicReport
)
router.get(
  '/class/:id',
  requireRole(Role.ADMIN, Role.TEACHER),
  reports.getClassReport
)

export default router
