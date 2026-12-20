import { Router } from 'express'
import {
  createGrade,
  deleteGrade,
  getCourseGrades,
  getStudentGrades,
  updateGrade,
} from '../controllers/gradeController'
import { requireRole, verifyToken } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { createGradeSchema, updateGradeSchema } from '../models/Grade'

const router = Router()

router.use(verifyToken)

router.post('/', requireRole('teacher', 'admin'), validate(createGradeSchema), createGrade)
// Teachers can only change grades in courses they teach (checked in the controller)
router.put('/:id', requireRole('teacher', 'admin'), validate(updateGradeSchema), updateGrade)
router.delete('/:id', requireRole('teacher', 'admin'), deleteGrade)
router.get('/student/:studentId', requireRole('admin', 'teacher', 'student', 'parent'), getStudentGrades)
router.get('/course/:courseId', requireRole('admin', 'teacher'), getCourseGrades)

export default router
