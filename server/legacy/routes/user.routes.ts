import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import { requireRole } from '../middleware/rbac.middleware'
import * as users from '../controllers/user.controller'
import { Role } from '../types'

const router = Router()

// All user routes require authentication
router.use(authenticate)

router.get('/',    requireRole(Role.ADMIN), users.listUsers)
router.get('/:id', users.getUser)        // admin or self — ownership enforced in controller
router.put('/:id', users.updateUser)
router.delete('/:id', requireRole(Role.ADMIN), users.deleteUser)
router.patch('/:id/status', requireRole(Role.ADMIN), users.updateUserStatus)

export default router
