import { Router } from 'express'
import { createAlert, generateAlertsHandler, listAlerts, markAlertRead } from '../controllers/alertController'
import { requireRole, verifyToken } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { createAlertSchema, generateAlertsSchema } from '../models/Alert'

const router = Router()

router.use(verifyToken)

router.get('/', requireRole('student', 'parent', 'admin', 'teacher'), listAlerts)
// Staff raise alerts by hand (any type, e.g. behaviour) for students they can see
router.post('/', requireRole('admin', 'teacher'), validate(createAlertSchema), createAlert)
// Read state is shared by the student and their parent, so only they mark alerts as read
router.put('/:id/read', requireRole('student', 'parent'), markAlertRead)
router.post('/generate', requireRole('admin', 'teacher'), validate(generateAlertsSchema), generateAlertsHandler)

export default router
