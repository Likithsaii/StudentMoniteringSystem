import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import {
  changePassword,
  forgotPassword,
  getMe,
  login,
  logout,
  refresh,
  register,
  resetPassword,
} from '../controllers/authController'
import { refreshToken, verifyToken } from '../middleware/auth'
import { env } from '../config/env'
import { validate } from '../middleware/validate'
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../models/User'

const router = Router()

// Slows down password guessing and mass sign-ups from one IP.
const credentialsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // Automated tests sign in many times from one address; never skipped outside NODE_ENV=test
  skip: () => env.NODE_ENV === 'test',
  message: { success: false, error: 'Too many attempts, try again later', code: 'RATE_LIMITED' },
})

router.post('/register', credentialsLimiter, validate(registerSchema), register)
router.post('/login', credentialsLimiter, validate(loginSchema), login)
router.post('/refresh', refreshToken, refresh)
router.post('/logout', logout)
router.get('/me', verifyToken, getMe)
router.post('/change-password', verifyToken, credentialsLimiter, validate(changePasswordSchema), changePassword)
router.post('/forgot-password', credentialsLimiter, validate(forgotPasswordSchema), forgotPassword)
router.post('/reset-password', credentialsLimiter, validate(resetPasswordSchema), resetPassword)

export default router
