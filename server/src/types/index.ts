export const ROLES = ['admin', 'teacher', 'student', 'parent'] as const
export type Role = (typeof ROLES)[number]

/** Claims carried by both the access token and the refresh token. */
export interface JwtPayload {
  userId: string
  role: Role
  email: string
  /**
   * The user's token version when the token was issued. Changing the password increases the
   * user's version, so every older refresh token stops working. Missing on old tokens means 0.
   */
  tokenVersion?: number
}
