import mongoose, { Document, Schema, Types } from 'mongoose'

export interface ITeacher extends Document {
  userId: Types.ObjectId
  employeeId: string
  subjects: string[]
  classIds: Types.ObjectId[]
  qualification?: string
}

const teacherSchema = new Schema<ITeacher>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    employeeId: { type: String, required: true, unique: true, index: true },
    subjects: [{ type: String, trim: true }],
    classIds: [{ type: Schema.Types.ObjectId, ref: 'Class' }],
    qualification: { type: String, trim: true },
  },
  { timestamps: true, versionKey: false }
)

teacherSchema.set('toJSON', { getters: true })

export const Teacher = mongoose.model<ITeacher>('Teacher', teacherSchema)
