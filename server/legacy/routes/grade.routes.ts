import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import { requireRole } from '../middleware/rbac.middleware'
import * as grades from '../controllers/grade.controller'
import { Role } from '../types'

const router = Router()

router.use(authenticate)

router.get(
  '/',
  requireRole(Role.ADMIN, Role.TEACHER),
  grades.listGrades
)
router.post(
  '/',
  requireRole(Role.ADMIN, Role.TEACHER),
  grades.addGrade
)
router.put(
  '/:id',
  requireRole(Role.ADMIN, Role.TEACHER),
  grades.updateGrade
)
router.delete(
  '/:id',
  requireRole(Role.ADMIN, Role.TEACHER),
  grades.deleteGrade
)
router.get(
  '/student/:studentId',
  requireRole(Role.ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT),
  grades.getStudentGrades
)

export default router
