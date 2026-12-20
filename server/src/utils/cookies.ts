import { CookieOptions, Response } from 'express'
import { env } from '../config/env'
import { msUntilExpiry } from './jwt'

export const REFRESH_COOKIE_NAME = 'refreshToken'

const baseOptions: CookieOptions = {
  httpOnly: true, // not readable from JavaScript, so XSS cannot steal it
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
  // Browser only sends the cookie to the auth endpoints, not every API call
  path: '/api/v1/auth',
}

export const setRefreshCookie = (res: Response, token: string): void => {
  res.cookie(REFRESH_COOKIE_NAME, token, { ...baseOptions, maxAge: msUntilExpiry(token) })
}

export const clearRefreshCookie = (res: Response): void => {
  // Path and flags must match the ones used to set it or the browser keeps the cookie.
  res.clearCookie(REFRESH_COOKIE_NAME, baseOptions)
}
