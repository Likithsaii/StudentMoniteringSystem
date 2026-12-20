import { Request, Response } from 'express'
import { User } from '../models/User.model'
import { Student } from '../models/Student.model'
import { Teacher } from '../models/Teacher.model'
import { Parent } from '../models/Parent.model'
import { RefreshToken } from '../models/RefreshToken.model'
import { hashPassword, comparePassword } from '../utils/password.utils'
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.utils'
import { sendSuccess, AppError } from '../utils/response.utils'
import { Role, JwtPayload } from '../types'
import { RegisterDto, LoginDto, RefreshDto } from '../schemas/auth.schema'

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Builds token pair, stores jti in DB, returns both tokens */
const issueTokens = async (
  payload: JwtPayload,
  userAgent?: string,
  ip?: string
) => {
  const accessToken = generateAccessToken(payload)
  const { token: refreshToken, jti } = generateRefreshToken(payload)

  // Decode exp from the refresh JWT itself — no string parsing needed
  const { exp } = JSON.parse(
    Buffer.from(refreshToken.split('.')[1], 'base64').toString()
  ) as { exp: number }

  await RefreshToken.create({
    userId: payload.userId,
    jti,
    expiresAt: new Date(exp * 1000),
    userAgent,
    ipAddress: ip,
  })

  return { accessToken, refreshToken }
}

/** Creates the role-specific profile document after a user is registered */
const createProfile = async (userId: string, role: Role) => {
  if (role === Role.STUDENT) {
    const count = await Student.countDocuments({})
    await Student.create({
      userId,
      studentId: `STU-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`,
      academicYear: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
    })
  } else if (role === Role.TEACHER) {
    const count = await Teacher.countDocuments({})
    await Teacher.create({
      userId,
      employeeId: `EMP-${String(count + 1).padStart(4, '0')}`,
    })
  } else if (role === Role.PARENT) {
    await Parent.create({ userId })
  }
}

// ─── Controllers ──────────────────────────────────────────────────────────────

export const register = async (req: Request, res: Response): Promise<void> => {
  const { email, password, firstName, lastName, role, phone } =
    req.body as RegisterDto

  const existing = await User.findOne({ email }).lean()
  if (existing) throw new AppError('Email already registered', 409)

  const passwordHash = await hashPassword(password)
  const user = await User.create({
    email,
    passwordHash,
    firstName,
    lastName,
    role,
    phone,
  })

  await createProfile(String(user._id), role)

  const payload: JwtPayload = {
    userId: String(user._id),
    role,
    email,
  }
  const tokens = await issueTokens(
    payload,
    req.headers['user-agent'],
    req.ip
  )

  sendSuccess(
    res,
    {
      user: { id: user._id, email, role, firstName, lastName },
      ...tokens,
    },
    'Registration successful',
    201
  )
}

export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body as LoginDto

  // passwordHash is excluded by default — explicitly include it here
  const user = await User.findOne({ email }).select('+passwordHash')
  if (!user) throw new AppError('Invalid credentials', 401)

  const passwordValid = await comparePassword(password, user.passwordHash)
  if (!passwordValid) throw new AppError('Invalid credentials', 401)

  const payload: JwtPayload = {
    userId: String(user._id),
    role: user.role,
    email: user.email,
  }
  const tokens = await issueTokens(
    payload,
    req.headers['user-agent'],
    req.ip
  )

  sendSuccess(res, {
    user: {
      id: user._id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
    },
    ...tokens,
  })
}

export const refresh = async (req: Request, res: Response): Promise<void> => {
  const { refreshToken } = req.body as RefreshDto

  let decoded
  try {
    decoded = verifyRefreshToken(refreshToken)
  } catch {
    throw new AppError('Invalid or expired refresh token', 401)
  }

  // Look up jti in DB — O(1) indexed lookup
  const stored = await RefreshToken.findOne({ jti: decoded.jti })
  if (!stored) throw new AppError('Refresh token not recognised or already used', 401)

  // Rotate: delete old, issue new
  await RefreshToken.deleteOne({ jti: decoded.jti })

  const payload: JwtPayload = {
    userId: decoded.userId,
    role: decoded.role,
    email: decoded.email,
  }
  const tokens = await issueTokens(
    payload,
    req.headers['user-agent'],
    req.ip
  )

  sendSuccess(res, tokens, 'Token refreshed')
}

export const logout = async (req: Request, res: Response): Promise<void> => {
  const { refreshToken } = req.body as RefreshDto

  try {
    const decoded = verifyRefreshToken(refreshToken)
    await RefreshToken.deleteOne({ jti: decoded.jti })
  } catch {
    // Even if the token is invalid, the logout intent is fulfilled
  }

  sendSuccess(res, null, 'Logged out successfully')
}

export const getMe = async (req: Request, res: Response): Promise<void> => {
  const user = await User.findById(req.user!.userId)
  if (!user) throw new AppError('User not found', 404)
  sendSuccess(res, user)
}
