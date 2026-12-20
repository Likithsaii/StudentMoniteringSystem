import { JwtPayload } from './index'

/**
 * Augments the Express Request interface so req.user is typed
 * everywhere without casting.
 */
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload
    }
  }
}

export {}
