import express, { Request, Response } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import rateLimit from 'express-rate-limit'
import { env } from './config/env'
import { errorHandler } from './middleware/error.middleware'

// Route modules
import authRoutes from './routes/auth.routes'
import userRoutes from './routes/user.routes'
import studentRoutes from './routes/student.routes'
import attendanceRoutes from './routes/attendance.routes'
import gradeRoutes from './routes/grade.routes'
import announcementRoutes from './routes/announcement.routes'
import reportRoutes from './routes/report.routes'

const app = express()

// ─── Security ─────────────────────────────────────────────────────────────────

app.use(helmet())
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  })
)

// ─── Rate limiting ─────────────────────────────────────────────────────────────

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests, please try again later.' },
})

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10, // stricter limit for auth endpoints
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many auth attempts, please try again later.' },
})

app.use('/api', apiLimiter)
app.use('/api/auth/login', authLimiter)
app.use('/api/auth/register', authLimiter)

// ─── Body parsing ──────────────────────────────────────────────────────────────

app.use(express.json({ limit: '10kb' }))
app.use(express.urlencoded({ extended: true }))

// ─── Logging ───────────────────────────────────────────────────────────────────

app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'))

// ─── Routes ────────────────────────────────────────────────────────────────────

app.use('/api/auth',          authRoutes)
app.use('/api/users',         userRoutes)
app.use('/api/students',      studentRoutes)
app.use('/api/attendance',    attendanceRoutes)
app.use('/api/grades',        gradeRoutes)
app.use('/api/announcements', announcementRoutes)
app.use('/api/reports',       reportRoutes)

// ─── Health check ──────────────────────────────────────────────────────────────

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// ─── 404 ───────────────────────────────────────────────────────────────────────

app.use((_req: Request, res: Response) => {
  res.status(404).json({ success: false, error: 'Route not found' })
})

// ─── Global error handler (must be last) ──────────────────────────────────────

app.use(errorHandler)

export default app
