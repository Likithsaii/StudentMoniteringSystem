
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'

import { env } from './config/env'
import { errorHandler } from './middleware/errorHandler'

import alertRoutes from './routes/alertRoutes'
import attendanceRoutes from './routes/attendanceRoutes'
import authRoutes from './routes/authRoutes'
import classRoutes from './routes/classRoutes'
import courseRoutes from './routes/courseRoutes'
import dashboardRoutes from './routes/dashboardRoutes'
import gradeRoutes from './routes/gradeRoutes'
import reportRoutes from './routes/reportRoutes'
import studentRoutes from './routes/studentRoutes'
import userRoutes from './routes/userRoutes'

import { AppError } from './utils/AppError'

const app = express()

// Security middleware
app.use(helmet())

// CORS configuration
app.use(
  cors({
    origin: [
      'https://studentmoniteringsystem-1.onrender.com',
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
)

// Logging middleware
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'))

// Request body parser
app.use(express.json({ limit: '100kb' }))

// Cookie parser
app.use(cookieParser())

// Health check
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  })
})

// API routes
app.use('/api/v1/auth', authRoutes)
app.use('/api/v1/students', studentRoutes)
app.use('/api/v1/courses', courseRoutes)
app.use('/api/v1/classes', classRoutes)
app.use('/api/v1/attendance', attendanceRoutes)
app.use('/api/v1/grades', gradeRoutes)
app.use('/api/v1/alerts', alertRoutes)
app.use('/api/v1/dashboard', dashboardRoutes)
app.use('/api/v1/users', userRoutes)
app.use('/api/v1/reports', reportRoutes)

// Handle undefined routes
app.use((req, _res, next) => {
  next(
    new AppError(
      `Route not found: ${req.method} ${req.originalUrl}`,
      404,
      'NOT_FOUND'
    )
  )
})

// Global error handler
app.use(errorHandler)

export default app
