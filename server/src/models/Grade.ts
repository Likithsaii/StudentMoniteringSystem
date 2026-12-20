import mongoose, { Document, Schema, Types } from 'mongoose'
import { z } from 'zod'
import { stripFields } from '../utils/toJSON'
import { objectIdSchema } from '../utils/zod'

export const EXAM_TYPES = ['midterm', 'final', 'assignment', 'quiz'] as const
export type ExamType = (typeof EXAM_TYPES)[number]

export const GRADE_LETTERS = ['A', 'B', 'C', 'D', 'F'] as const
export type GradeLetter = (typeof GRADE_LETTERS)[number]

export const computeGradeLetter = (marks: number, maxMarks: number): GradeLetter => {
  const pct = (marks / maxMarks) * 100
  if (pct >= 90) return 'A'
  if (pct >= 80) return 'B'
  if (pct >= 70) return 'C'
  if (pct >= 60) return 'D'
  return 'F'
}

// ─── Mongoose ────────────────────────────────────────────────────────────────

export interface IGrade extends Document<Types.ObjectId> {
  studentId: Types.ObjectId
  courseId: Types.ObjectId
  examType: ExamType
  marks: number
  maxMarks: number
  gradeLetter: GradeLetter
  remarks?: string
  gradedBy: Types.ObjectId
  createdAt: Date
}

const gradeSchema = new Schema<IGrade>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    examType: { type: String, enum: EXAM_TYPES, required: true },
    marks: { type: Number, required: true, min: 0 },
    maxMarks: { type: Number, required: true, min: 1 },
    gradeLetter: { type: String, enum: GRADE_LETTERS },
    remarks: { type: String, trim: true, maxlength: 500 },
    gradedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { transform: stripFields('__v', 'password') },
  }
)

// The server owns the letter so it can never disagree with marks/maxMarks.
gradeSchema.pre('validate', async function () {
  if (typeof this.marks !== 'number' || typeof this.maxMarks !== 'number' || this.maxMarks <= 0) {
    return // the field-level required/min rules report these
  }
  if (this.marks > this.maxMarks) {
    this.invalidate('marks', 'marks cannot exceed maxMarks')
    return
  }
  this.gradeLetter = computeGradeLetter(this.marks, this.maxMarks)
})

// Report card: a student's grades in a course, by exam type
gradeSchema.index({ studentId: 1, courseId: 1, examType: 1 })
// Course gradebook / class averages per exam type
gradeSchema.index({ courseId: 1, examType: 1 })
// "Recent grades" feed for a student
gradeSchema.index({ studentId: 1, createdAt: -1 })

export const Grade = mongoose.model<IGrade>('Grade', gradeSchema)

// ─── Zod (request validation) ────────────────────────────────────────────────
// gradeLetter and gradedBy are not accepted from the client: the model computes the
// letter and the controller sets gradedBy from req.user.

const gradeFields = z.object({
  studentId: objectIdSchema,
  courseId: objectIdSchema,
  examType: z.enum(EXAM_TYPES),
  marks: z.number().min(0),
  maxMarks: z.number().positive(),
  remarks: z.string().trim().max(500).optional(),
})

export const createGradeSchema = gradeFields.refine((g) => g.marks <= g.maxMarks, {
  message: 'marks cannot exceed maxMarks',
  path: ['marks'],
})

export const updateGradeSchema = gradeFields
  .omit({ studentId: true, courseId: true })
  .partial()
  .refine((g) => g.marks === undefined || g.maxMarks === undefined || g.marks <= g.maxMarks, {
    message: 'marks cannot exceed maxMarks',
    path: ['marks'],
  })

export type CreateGradeInput = z.infer<typeof createGradeSchema>
export type UpdateGradeInput = z.infer<typeof updateGradeSchema>
