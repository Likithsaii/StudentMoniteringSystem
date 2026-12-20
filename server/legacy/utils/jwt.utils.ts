import jwt from 'jsonwebtoken'
import { randomUUID } from 'crypto'
import { env } from '../config/env'
import { JwtPayload, RefreshJwtPayload } from '../types'

export const generateAccessToken = (payload: JwtPayload): string => {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  })
}

/**
 * Generates a signed refresh token that embeds a UUID jti claim.
 * The jti is stored (server-side) so individual sessions can be revoked.
 */
export const generateRefreshToken = (
  payload: JwtPayload
): { token: string; jti: string } => {
  const jti = randomUUID()
  const token = jwt.sign({ ...payload, jti }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  })
  return { token, jti }
}

export const verifyAccessToken = (token: string): JwtPayload => {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayload
}

export const verifyRefreshToken = (token: string): RefreshJwtPayload => {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshJwtPayload
}
