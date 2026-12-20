import { Router } from 'express'
import { approveUser, listUsers, rejectUser } from '../controllers/userController'
import { requireRole, verifyToken } from '../middleware/auth'

const router = Router()

router.use(verifyToken)

router.get('/', requireRole('admin'), listUsers)
// Bodies are validated in the controller: what an approval needs depends on the requested role
router.patch('/:id/approve', requireRole('admin'), approveUser)
router.patch('/:id/reject', requireRole('admin'), rejectUser)

export default router
