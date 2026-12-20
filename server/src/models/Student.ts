import mongoose, { Document, Schema, Types } from 'mongoose'
import { z } from 'zod'
import { stripFields } from '../utils/toJSON'
import { objectIdSchema } from '../utils/zod'
import { emailSchema, nameSchema, passwordSchema } from './User'

// ─── Mongoose ────────────────────────────────────────────────────────────────

export interface IStudent extends Document<Types.ObjectId> {
  userId: Types.ObjectId
  rollNumber: string
  class: string
  section: string
  parentId?: Types.ObjectId
  dateOfBirth: Date
  address?: string
  admissionDate: Date
  isActive: boolean
}

const studentSchema = new Schema<IStudent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    rollNumber: { type: String, required: true, unique: true, trim: true },
    class: { type: String, required: true, trim: true },
    section: { type: String, required: true, trim: true, uppercase: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'User' },
    dateOfBirth: { type: Date, required: true },
    address: { type: String, trim: true, maxlength: 300 },
    admissionDate: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
  },
  { toJSON: { transform: stripFields('__v', 'password') } }
)

// Class roster: "active students in class 10-A"
studentSchema.index({ class: 1, section: 1, isActive: 1 })
// Parent dashboard: "my children"
studentSchema.index({ parentId: 1, isActive: 1 })

export const Student = mongoose.model<IStudent>('Student', studentSchema)

// ─── Zod (request validation) ────────────────────────────────────────────────

const pastDate = z.coerce.date().refine((d) => d <= new Date(), 'Date cannot be in the future')

export const createStudentSchema = z.object({
  userId: objectIdSchema,
  rollNumber: z.string().trim().min(1).max(30),
  class: z.string().trim().min(1).max(20),
  section: z.string().trim().min(1).max(10),
  parentId: objectIdSchema.optional(),
  dateOfBirth: pastDate,
  address: z.string().trim().max(300).optional(),
  admissionDate: z.coerce.date().optional(),
  isActive: z.boolean().optional(),
})

/** Admin enrols a student: one request creates the login account and the profile. */
export const enrollStudentSchema = createStudentSchema.omit({ userId: true }).extend({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
})

// userId links the profile to its account and must not change after creation
export const updateStudentSchema = createStudentSchema
  .omit({ userId: true })
  .partial()
  .extend({
    /** The name lives on the student's User account; editing it here keeps one edit form. */
    name: nameSchema.optional(),
    /** null removes the parent link. */
    parentId: objectIdSchema.nullable().optional(),
  })

export type EnrollStudentInput = z.infer<typeof enrollStudentSchema>
export type CreateStudentInput = z.infer<typeof createStudentSchema>
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>
