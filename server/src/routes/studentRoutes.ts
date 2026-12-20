import { Router } from 'express'
import {
  createStudent,
  deleteStudent,
  getMyStudent,
  getReportCard,
  getStudentFilters,
  getStudent,
  listStudents,
  updateStudent,
} from '../controllers/studentController'
import { requireRole, verifyToken } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { enrollStudentSchema, updateStudentSchema } from '../models/Student'

const router = Router()

router.use(verifyToken)

router.get('/', requireRole('admin', 'teacher'), listStudents)
router.get('/filters', requireRole('admin', 'teacher'), getStudentFilters)
// Must be registered before '/:id' or "me" and "filters" would be read as ids
router.get('/me', requireRole('student'), getMyStudent)
router.get('/me/report-card', requireRole('student'), getReportCard)
router.get('/:id', requireRole('admin', 'teacher', 'parent', 'student'), getStudent)
// Scope rules apply: teachers their classes, parents their children, students themselves
router.get('/:id/report-card', requireRole('admin', 'teacher', 'parent', 'student'), getReportCard)
router.post('/', requireRole('admin'), validate(enrollStudentSchema), createStudent)
router.put('/:id', requireRole('admin'), validate(updateStudentSchema), updateStudent)
router.delete('/:id', requireRole('admin'), deleteStudent)

export default router
