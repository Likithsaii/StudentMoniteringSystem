import { Router } from 'express'
import { createAssignment, deleteAssignment, listClasses } from '../controllers/classController'
import { requireRole, verifyToken } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { createAssignmentSchema } from '../models/ClassAssignment'

const router = Router()

router.use(verifyToken)

router.get('/', requireRole('admin', 'teacher'), listClasses)
router.post('/assignments', requireRole('admin'), validate(createAssignmentSchema), createAssignment)
router.delete('/assignments/:id', requireRole('admin'), deleteAssignment)

export default router
