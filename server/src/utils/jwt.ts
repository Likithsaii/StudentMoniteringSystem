import jwt, { JsonWebTokenError, SignOptions } from 'jsonwebtoken'
import { env } from '../config/env'
import { JwtPayload, ROLES } from '../types'

const ALGORITHM = 'HS256' as const

const isAuthPayload = (value: unknown): value is JwtPayload => {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    typeof v.userId === 'string' &&
    typeof v.email === 'string' &&
    typeof v.role === 'string' &&
    (ROLES as readonly string[]).includes(v.role)
  )
}

const sign = (payload: JwtPayload, secret: string, expiresIn: string): string =>
  jwt.sign({ userId: payload.userId, role: payload.role, email: payload.email, tv: payload.tokenVersion ?? 0 }, secret, {
    algorithm: ALGORITHM,
    expiresIn: expiresIn as SignOptions['expiresIn'],
  })

const verify = (token: string, secret: string): JwtPayload => {
  // Pinning the algorithm blocks "alg: none" and algorithm-confusion tokens.
  const decoded = jwt.verify(token, secret, { algorithms: [ALGORITHM] })
  if (!isAuthPayload(decoded)) throw new JsonWebTokenError('Malformed token payload')
  const tv = (decoded as { tv?: unknown }).tv
  return {
    userId: decoded.userId,
    role: decoded.role,
    email: decoded.email,
    // Tokens issued before token versions existed have none; they count as version 0
    tokenVersion: typeof tv === 'number' ? tv : 0,
  }
}

export const signAccessToken = (payload: JwtPayload): string =>
  sign(payload, env.JWT_SECRET, env.JWT_EXPIRES_IN)

export const signRefreshToken = (payload: JwtPayload): string =>
  sign(payload, env.JWT_REFRESH_SECRET, env.JWT_REFRESH_EXPIRES_IN)

export const verifyAccessToken = (token: string): JwtPayload => verify(token, env.JWT_SECRET)

export const verifyRefreshToken = (token: string): JwtPayload =>
  verify(token, env.JWT_REFRESH_SECRET)

/** Remaining lifetime of a signed token in ms, used to align the cookie with the JWT. */
export const msUntilExpiry = (token: string): number => {
  const decoded = jwt.decode(token)
  const exp = typeof decoded === 'object' && decoded !== null ? decoded.exp : undefined
  return exp ? Math.max(0, exp * 1000 - Date.now()) : 0
}
