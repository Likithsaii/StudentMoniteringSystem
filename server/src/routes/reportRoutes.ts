import { Router } from 'express'
import { getReport } from '../controllers/reportController'
import { requireRole, verifyToken } from '../middleware/auth'

const router = Router()

router.use(verifyToken)

// :type is attendance | grades | performance. Teachers only ever see their own courses' data.
router.get('/:type', requireRole('admin', 'teacher'), getReport)

export default router
