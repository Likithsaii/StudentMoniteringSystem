import mongoose, { Document, Schema, Types } from 'mongoose'
import { AssessmentType, Term } from '../types'

export interface IGrade extends Document {
  studentId: Types.ObjectId
  classId: Types.ObjectId
  subject: string
  assessmentType: AssessmentType
  title: string
  score: number
  maxScore: number
  percentage: number
  academicYear: string
  term: Term
  gradedBy: Types.ObjectId
  gradedAt: Date
}

const gradeSchema = new Schema<IGrade>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true },
    subject: { type: String, required: true, trim: true },
    assessmentType: {
      type: String,
      enum: Object.values(AssessmentType),
      required: true,
    },
    title: { type: String, required: true, trim: true },
    score: { type: Number, required: true, min: 0 },
    maxScore: { type: Number, required: true, min: 1 },
    // Stored computed field — avoids runtime calculation on every sort/filter
    percentage: { type: Number, index: true },
    academicYear: { type: String, required: true },
    term: { type: String, enum: Object.values(Term), required: true },
    gradedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    gradedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false }
)

// Recompute percentage whenever a grade is saved
gradeSchema.pre('save', async function () {
  this.percentage = Math.round((this.score / this.maxScore) * 10000) / 100
})

gradeSchema.index({ studentId: 1, term: 1, subject: 1 })
gradeSchema.index({ classId: 1, subject: 1 })

gradeSchema.set('toJSON', { getters: true })

export const Grade = mongoose.model<IGrade>('Grade', gradeSchema)
