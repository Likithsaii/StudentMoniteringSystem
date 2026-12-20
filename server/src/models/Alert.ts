import mongoose, { Document, Schema, Types } from 'mongoose'
import { z } from 'zod'
import { stripFields } from '../utils/toJSON'
import { objectIdSchema } from '../utils/zod'

export const ALERT_TYPES = ['low-attendance', 'low-grade', 'behaviour'] as const
export type AlertType = (typeof ALERT_TYPES)[number]

// ─── Mongoose ────────────────────────────────────────────────────────────────

export interface IAlert extends Document<Types.ObjectId> {
  studentId: Types.ObjectId
  type: AlertType
  message: string
  isRead: boolean
  createdAt: Date
  /** Absent when the alert was raised automatically by the system. */
  triggeredBy?: Types.ObjectId
}

const alertSchema = new Schema<IAlert>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    type: { type: String, enum: ALERT_TYPES, required: true },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    isRead: { type: Boolean, default: false },
    triggeredBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { transform: stripFields('__v', 'password') },
  }
)

// Unread alerts for a student, newest first
alertSchema.index({ studentId: 1, isRead: 1, createdAt: -1 })
// Admin/teacher view filtered by alert type
alertSchema.index({ type: 1, createdAt: -1 })

export const Alert = mongoose.model<IAlert>('Alert', alertSchema)

// ─── Zod (request validation) ────────────────────────────────────────────────
// triggeredBy comes from req.user, never from the request body.

export const createAlertSchema = z.object({
  studentId: objectIdSchema,
  type: z.enum(ALERT_TYPES),
  message: z.string().trim().min(1).max(500),
})

export const updateAlertSchema = z.object({ isRead: z.boolean() })

/** Optional courseId limits the check to one course's students and records. */
export const generateAlertsSchema = z.object({ courseId: objectIdSchema.optional() })

export type GenerateAlertsInput = z.infer<typeof generateAlertsSchema>
export type CreateAlertInput = z.infer<typeof createAlertSchema>
export type UpdateAlertInput = z.infer<typeof updateAlertSchema>
