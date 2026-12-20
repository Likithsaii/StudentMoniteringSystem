import { Request, Response } from 'express'
import { createHash, randomBytes } from 'node:crypto'
import { env } from '../config/env'
import {
  IUser,
  User,
  applyNewPassword,
  type ChangePasswordInput,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
} from '../models/User'
import { sendPasswordResetEmail } from '../utils/mailer'
import { JwtPayload } from '../types'
import { AppError } from '../utils/AppError'
import { clearRefreshCookie, setRefreshCookie } from '../utils/cookies'
import { signAccessToken, signRefreshToken } from '../utils/jwt'

const toPayload = (user: IUser): JwtPayload => ({
  userId: user._id.toString(),
  role: user.role,
  email: user.email,
  tokenVersion: user.tokenVersion ?? 0,
})

/** Sets the refresh cookie and returns the access token for the response body. */
const startSession = (res: Response, user: IUser): string => {
  const payload = toPayload(user)
  setRefreshCookie(res, signRefreshToken(payload))
  return signAccessToken(payload)
}

/**
 * Creates a pending account. No tokens and no cookie: the person cannot sign in until an admin
 * approves the request. Someone whose earlier request was rejected may apply again with the same email.
 */
export const register = async (req: Request, res: Response): Promise<void> => {
  const body = req.body as RegisterInput
  const { name, email, password, role } = body
  const signupDetails =
    body.role === 'student' ? { class: body.class, section: body.section, dateOfBirth: body.dateOfBirth } : undefined

  const existing = await User.findOne({ email })
  if (existing && existing.status === 'pending') {
    throw new AppError('A sign-up request for this email is already waiting for approval', 409, 'SIGNUP_PENDING')
  }
  if (existing && existing.status !== 'rejected') {
    throw new AppError('Email is already registered', 409, 'EMAIL_TAKEN')
  }

  let user: IUser
  if (existing) {
    // Re-application after a rejection: reuse the record (email is unique) and start a fresh review.
    existing.set({ name, password, role, status: 'pending', signupDetails })
    existing.set('reviewedAt', undefined)
    existing.set('reviewedBy', undefined)
    user = await existing.save()
  } else {
    // The pre-save hook on the model hashes the password.
    user = await User.create({ name, email, password, role, status: 'pending', signupDetails })
  }

  res.status(201).json({
    success: true,
    message: 'Sign-up request submitted. An administrator must approve it before you can sign in.',
    data: { user },
  })
}

/** Throws the right 403 for accounts that may not sign in yet (or at all). */
const assertCanSignIn = (user: IUser): void => {
  if (user.status === 'pending') {
    throw new AppError('Your account is waiting for administrator approval.', 403, 'ACCOUNT_PENDING')
  }
  if (user.status === 'rejected') {
    throw new AppError(
      'Your sign-up request was not approved. Contact the school administrator.',
      403,
      'ACCOUNT_REJECTED'
    )
  }
  if (!user.isActive) {
    throw new AppError('This account has been deactivated', 403, 'ACCOUNT_DISABLED')
  }
}

const canSignIn = (user: IUser | null): user is IUser =>
  user !== null && user.isActive && user.status !== 'pending' && user.status !== 'rejected'

export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body as LoginInput

  const user = await User.findOne({ email }).select('+password')
  const passwordOk = user ? await user.comparePassword(password) : false

  // Same message for unknown email and wrong password, so the API does not reveal which emails exist.
  if (!user || !passwordOk) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS')
  }
  // Checked after the password, so "pending" is only revealed to someone who knows it
  assertCanSignIn(user)

  const accessToken = startSession(res, user)
  res.json({ success: true, data: { user, accessToken } })
}

/** Runs after the `refreshToken` middleware, which has already verified the cookie. */
export const refresh = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING')

  // Re-read the user so a deactivated account or changed role takes effect at the next refresh.
  const user = await User.findById(req.user.userId)
  if (!canSignIn(user)) {
    clearRefreshCookie(res)
    throw new AppError('Account no longer available', 401, 'REFRESH_INVALID')
  }
  // A password change ends every session that started before it (other devices, a stolen cookie)
  if ((req.user.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
    clearRefreshCookie(res)
    throw new AppError('Your password was changed. Please sign in again.', 401, 'REFRESH_INVALID')
  }

  res.json({ success: true, data: { accessToken: signAccessToken(toPayload(user)) } })
}

export const logout = (_req: Request, res: Response): void => {
  clearRefreshCookie(res)
  res.json({ success: true, message: 'Logged out' })
}

/**
 * Changes the signed-in user's password. Other sessions stop working at their next refresh;
 * this one gets a fresh token and cookie so the user stays signed in here.
 */
export const changePassword = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Authentication required', 401, 'AUTH_REQUIRED')
  const { currentPassword, newPassword } = req.body as ChangePasswordInput

  const user = await User.findById(req.user.userId).select('+password')
  if (!canSignIn(user)) throw new AppError('User not found', 404, 'NOT_FOUND')
  // 400, not 401: a 401 would make the client think its session expired and try to refresh
  if (!(await user.comparePassword(currentPassword))) {
    throw new AppError('Current password is incorrect', 400, 'WRONG_PASSWORD')
  }

  applyNewPassword(user, newPassword)
  await user.save()
  const accessToken = startSession(res, user)
  res.json({ success: true, message: 'Password changed', data: { accessToken } })
}

const RESET_TTL_MS = 30 * 60 * 1000
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')
const FORGOT_MESSAGE = 'If an account exists for that email, a password reset link has been sent.'

/**
 * Always answers the same way, whether or not the email is registered, so it cannot be used
 * to find out who has an account. Only the hash of the token is stored.
 */
export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  const { email } = req.body as ForgotPasswordInput
  const user = await User.findOne({ email })

  if (canSignIn(user)) {
    const token = randomBytes(32).toString('hex')
    user.set({ resetTokenHash: hashToken(token), resetTokenExpires: new Date(Date.now() + RESET_TTL_MS) })
    await user.save()
    const link = `${env.CLIENT_URL.replace(/\/$/, '')}/reset-password?token=${token}`
    try {
      await sendPasswordResetEmail(user.email, user.name, link)
    } catch (err) {
      // Logged, not returned: the response must not differ between existing and unknown emails
      console.error('Password reset email failed:', err instanceof Error ? err.message : err)
    }
  }

  res.json({ success: true, message: FORGOT_MESSAGE })
}

/** Uses a reset token once. Afterwards the token is gone and every existing session ends. */
export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  const { token, password } = req.body as ResetPasswordInput

  const user = await User.findOne({ resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() } })
  if (!canSignIn(user)) {
    throw new AppError('This reset link is invalid or has expired. Request a new one.', 400, 'RESET_INVALID')
  }

  applyNewPassword(user, password)
  await user.save()
  clearRefreshCookie(res)
  res.json({ success: true, message: 'Password reset. You can now sign in with your new password.' })
}

export const getMe = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Authentication required', 401, 'AUTH_REQUIRED')

  const user = await User.findById(req.user.userId)
  if (!canSignIn(user)) throw new AppError('User not found', 404, 'NOT_FOUND')

  res.json({ success: true, data: { user } })
}
