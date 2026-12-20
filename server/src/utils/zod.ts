import { z } from 'zod'

/** 24-char hex string, the string form of a MongoDB ObjectId. */
export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid ObjectId')
