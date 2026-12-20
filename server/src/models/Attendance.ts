import mongoose, { Document, Schema, Types } from 'mongoose'
import { z } from 'zod'
import { stripFields } from '../utils/toJSON'
import { objectIdSchema } from '../utils/zod'

export const ATTENDANCE_STATUSES = ['present', 'absent', 'late'] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

// ─── Mongoose ────────────────────────────────────────────────────────────────

export interface IAttendance extends Document<Types.ObjectId> {
  studentId: Types.ObjectId
  courseId: Types.ObjectId
  date: Date
  status: AttendanceStatus
  markedBy: Types.ObjectId
  remarks?: string
}

const attendanceSchema = new Schema<IAttendance>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
    courseId: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    date: { type: Date, required: true },
    status: { type: String, enum: ATTENDANCE_STATUSES, required: true },
    markedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    remarks: { type: String, trim: true, maxlength: 500 },
  },
  { toJSON: { transform: stripFields('__v', 'password') } }
)

/** Truncates a date to midnight UTC so one calendar day has exactly one stored value. */
export const toUtcDay = (d: Date): Date =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))

// Store the calendar day only, so "same student, course, day" is a reliable duplicate key.
attendanceSchema.pre('validate', async function () {
  if (this.date instanceof Date && !Number.isNaN(this.date.getTime())) {
    this.date = toUtcDay(this.date)
  }
})

// One record per student, course and day. Also serves "one student's history for a course".
attendanceSchema.index({ studentId: 1, courseId: 1, date: -1 }, { unique: true })
// Class register for a course on a day
attendanceSchema.index({ courseId: 1, date: -1 })
// Student history across all courses (attendance-percentage aggregation)
attendanceSchema.index({ studentId: 1, date: -1 })

export const Attendance = mongoose.model<IAttendance>('Attendance', attendanceSchema)

// ─── Zod (request validation) ────────────────────────────────────────────────
// markedBy is not accepted from the client. The controller sets it from req.user.

export const createAttendanceSchema = z.object({
  studentId: objectIdSchema,
  courseId: objectIdSchema,
  date: z.coerce.date(),
  status: z.enum(ATTENDANCE_STATUSES),
  remarks: z.string().trim().max(500).optional(),
})

// Only the outcome of a record can be corrected, not who or what it belongs to
export const updateAttendanceSchema = createAttendanceSchema
  .pick({ status: true, remarks: true })
  .partial()

/** One request marks a whole class register for one course and day. */
export const bulkAttendanceSchema = z
  .object({
    courseId: objectIdSchema,
    date: z.coerce.date(),
    records: z
      .array(
        z.object({
          studentId: objectIdSchema,
          status: z.enum(ATTENDANCE_STATUSES),
          remarks: z.string().trim().max(500).optional(),
        })
      )
      .min(1)
      .max(200),
  })
  .refine((b) => new Set(b.records.map((r) => r.studentId)).size === b.records.length, {
    message: 'Each student may appear only once',
    path: ['records'],
  })

export type BulkAttendanceInput = z.infer<typeof bulkAttendanceSchema>
export type CreateAttendanceInput = z.infer<typeof createAttendanceSchema>
export type UpdateAttendanceInput = z.infer<typeof updateAttendanceSchema>
