import mongoose, { Document, Schema, Types } from 'mongoose'
import { AttendanceStatus } from '../types'

export interface IAttendance extends Document {
  studentId: Types.ObjectId
  classId: Types.ObjectId
  date: Date
  status: AttendanceStatus
  subject?: string
  markedBy: Types.ObjectId
  notes?: string
}

const attendanceSchema = new Schema<IAttendance>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    classId: {
      type: Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
    },
    date: { type: Date, required: true },
    status: {
      type: String,
      enum: Object.values(AttendanceStatus),
      required: true,
    },
    subject: { type: String, trim: true },
    markedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    notes: { type: String, trim: true },
  },
  { timestamps: true, versionKey: false }
)

attendanceSchema.index({ studentId: 1, date: -1 })       // per-student history
attendanceSchema.index({ classId: 1, date: -1 })          // per-class sheet
attendanceSchema.index({ date: -1 })                      // admin date filter
// Prevent duplicate records for same student + date + subject
attendanceSchema.index(
  { studentId: 1, date: 1, subject: 1 },
  { unique: true, sparse: true }
)

attendanceSchema.set('toJSON', { getters: true })

export const Attendance = mongoose.model<IAttendance>('Attendance', attendanceSchema)
