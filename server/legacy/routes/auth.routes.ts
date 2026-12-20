import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import { validate } from '../middleware/validate.middleware'
import * as auth from '../controllers/auth.controller'
import { loginSchema, registerSchema, refreshSchema } from '../schemas/auth.schema'

const router = Router()

router.post('/register', validate(registerSchema), auth.register)
router.post('/login',    validate(loginSchema),    auth.login)
router.post('/refresh',  validate(refreshSchema),  auth.refresh)
router.post('/logout',   authenticate, validate(refreshSchema), auth.logout)
router.get('/me',        authenticate, auth.getMe)

export default router
