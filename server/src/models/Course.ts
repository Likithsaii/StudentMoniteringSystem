import mongoose, { Document, Schema, Types } from 'mongoose'
import { z } from 'zod'
import { stripFields } from '../utils/toJSON'
import { objectIdSchema } from '../utils/zod'

// ─── Mongoose ────────────────────────────────────────────────────────────────

export interface ICourse extends Document<Types.ObjectId> {
  name: string
  code: string
  teacherId: Types.ObjectId
  class: string
  section: string
  description?: string
  createdAt: Date
}

const courseSchema = new Schema<ICourse>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    teacherId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    class: { type: String, required: true, trim: true },
    section: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String, trim: true, maxlength: 1000 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { transform: stripFields('__v', 'password') },
  }
)

// Teacher's course list
courseSchema.index({ teacherId: 1, class: 1 })
// Courses taught to a class section
courseSchema.index({ class: 1, section: 1 })

export const Course = mongoose.model<ICourse>('Course', courseSchema)

// ─── Zod (request validation) ────────────────────────────────────────────────

export const createCourseSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z
    .string()
    .trim()
    .min(2)
    .max(20)
    .regex(/^[A-Za-z0-9-]+$/, 'Only letters, numbers and hyphens')
    .transform((v) => v.toUpperCase()),
  // Required for admins (enforced in the controller); a teacher always teaches the course they add
  teacherId: objectIdSchema.optional(),
  class: z.string().trim().min(1).max(20),
  section: z.string().trim().min(1).max(10),
  description: z.string().trim().max(1000).optional(),
})

export const updateCourseSchema = createCourseSchema.partial()

export type CreateCourseInput = z.infer<typeof createCourseSchema>
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>
