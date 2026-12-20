import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import { requireRole } from '../middleware/rbac.middleware'
import * as announcements from '../controllers/announcement.controller'
import { Role } from '../types'

const router = Router()

router.use(authenticate)

router.get(
  '/',
  announcements.listAnnouncements // role-filtered inside controller
)
router.post(
  '/',
  requireRole(Role.ADMIN, Role.TEACHER),
  announcements.createAnnouncement
)
router.put(
  '/:id',
  requireRole(Role.ADMIN, Role.TEACHER),
  announcements.updateAnnouncement
)
router.delete(
  '/:id',
  requireRole(Role.ADMIN, Role.TEACHER),
  announcements.deleteAnnouncement
)

export default router
