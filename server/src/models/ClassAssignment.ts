import mongoose, { Document, Schema, Types } from 'mongoose'
import { z } from 'zod'
import { stripFields } from '../utils/toJSON'
import { objectIdSchema } from '../utils/zod'

/**
 * An admin assigns a teacher to a class (class + section, e.g. 10-B).
 * An assigned teacher can see that class's students and add courses to it.
 */
export interface IClassAssignment extends Document<Types.ObjectId> {
  teacherId: Types.ObjectId
  class: string
  section: string
  assignedBy?: Types.ObjectId
  createdAt: Date
}

const classAssignmentSchema = new Schema<IClassAssignment>(
  {
    teacherId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    class: { type: String, required: true, trim: true },
    section: { type: String, required: true, trim: true, uppercase: true },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { transform: stripFields('__v') },
  }
)

// One assignment per teacher per class; also answers "which classes is this teacher assigned to?"
classAssignmentSchema.index({ teacherId: 1, class: 1, section: 1 }, { unique: true })
// "Which teachers are assigned to 10-B?"
classAssignmentSchema.index({ class: 1, section: 1 })

export const ClassAssignment = mongoose.model<IClassAssignment>('ClassAssignment', classAssignmentSchema)

// ─── Zod (request validation) ────────────────────────────────────────────────

export const classPairSchema = z.object({
  class: z.string().trim().min(1, 'Class is required').max(20),
  section: z
    .string()
    .trim()
    .min(1, 'Section is required')
    .max(10)
    .transform((v) => v.toUpperCase()),
})

export const createAssignmentSchema = classPairSchema.extend({ teacherId: objectIdSchema })

export type ClassPair = z.infer<typeof classPairSchema>
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>
