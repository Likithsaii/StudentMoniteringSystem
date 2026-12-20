import { Router } from 'express'
import { getDashboard } from '../controllers/dashboardController'
import { verifyToken } from '../middleware/auth'

const router = Router()

// Every role may call it. The controller returns only that role's data.
router.get('/', verifyToken, getDashboard)

export default router
