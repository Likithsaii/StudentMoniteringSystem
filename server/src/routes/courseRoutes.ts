import { Router } from 'express'
import {
  createCourse,
  deleteCourse,
  getCourse,
  getCourseStudents,
  listCourses,
  updateCourse,
} from '../controllers/courseController'
import { requireRole, verifyToken } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { createCourseSchema, updateCourseSchema } from '../models/Course'

const router = Router()

router.use(verifyToken)

// Teachers are limited to their own courses inside the controller
router.get('/', requireRole('admin', 'teacher'), listCourses)
router.get('/:id', requireRole('admin', 'teacher'), getCourse)
router.get('/:id/students', requireRole('admin', 'teacher'), getCourseStudents)
// Admin: any class. Teacher: only classes they are assigned to (checked in the controller).
router.post('/', requireRole('admin', 'teacher'), validate(createCourseSchema), createCourse)
router.put('/:id', requireRole('admin'), validate(updateCourseSchema), updateCourse)
router.delete('/:id', requireRole('admin'), deleteCourse)

export default router
