import { Router } from 'express'
import {
  getCourseAttendanceForDate,
  getCourseAttendanceStats,
  getStudentAttendance,
  markAttendance,
} from '../controllers/attendanceController'
import { requireRole, verifyToken } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { bulkAttendanceSchema } from '../models/Attendance'

const router = Router()

router.use(verifyToken)

router.post('/', requireRole('teacher', 'admin'), validate(bulkAttendanceSchema), markAttendance)
router.get(
  '/student/:studentId',
  requireRole('admin', 'teacher', 'student', 'parent'),
  getStudentAttendance
)
router.get('/course/:courseId/stats', requireRole('admin', 'teacher'), getCourseAttendanceStats)
router.get('/course/:courseId', requireRole('admin', 'teacher'), getCourseAttendanceForDate)

export default router
