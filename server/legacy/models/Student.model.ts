import mongoose, { Document, Schema, Types } from 'mongoose'

export interface IStudent extends Document {
  userId: Types.ObjectId
  studentId: string
  classId?: Types.ObjectId
  parentIds: Types.ObjectId[]
  dateOfBirth?: Date
  enrollmentDate: Date
  academicYear: string
  section?: string
  isActive: boolean
}

const studentSchema = new Schema<IStudent>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    studentId: { type: String, required: true, unique: true, index: true },
    classId: { type: Schema.Types.ObjectId, ref: 'Class', index: true },
    parentIds: [{ type: Schema.Types.ObjectId, ref: 'User', index: true }],
    dateOfBirth: { type: Date },
    enrollmentDate: { type: Date, default: Date.now },
    academicYear: { type: String, required: true },
    section: { type: String, trim: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false }
)

studentSchema.pre(/^find/, async function (this: mongoose.Query<unknown, IStudent>) {
  this.where({ isActive: true })
})

studentSchema.set('toJSON', { getters: true })

export const Student = mongoose.model<IStudent>('Student', studentSchema)
