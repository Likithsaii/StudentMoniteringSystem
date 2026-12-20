import mongoose, { Document, Schema, Types } from 'mongoose'

interface SubjectEntry {
  name: string
  teacherId: Types.ObjectId
}

export interface IClass extends Document {
  name: string
  grade: number
  section: string
  academicYear: string
  classTeacherId?: Types.ObjectId
  subjects: SubjectEntry[]
  studentIds: Types.ObjectId[]
  isActive: boolean
}

const classSchema = new Schema<IClass>(
  {
    name: { type: String, required: true, trim: true },
    grade: { type: Number, required: true, min: 1, max: 12 },
    section: { type: String, required: true, trim: true },
    academicYear: { type: String, required: true },
    classTeacherId: {
      type: Schema.Types.ObjectId,
      ref: 'Teacher',
      index: true,
    },
    // Embedded subjects — small array, rarely changes, avoids a join
    subjects: [
      {
        name: { type: String, required: true },
        teacherId: { type: Schema.Types.ObjectId, ref: 'Teacher' },
      },
    ],
    studentIds: [{ type: Schema.Types.ObjectId, ref: 'Student' }],
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false }
)

// Same class name can't appear twice in the same academic year
classSchema.index({ name: 1, academicYear: 1 }, { unique: true })

classSchema.pre(/^find/, async function (this: mongoose.Query<unknown, IClass>) {
  this.where({ isActive: true })
})

classSchema.set('toJSON', { getters: true })

export const Class = mongoose.model<IClass>('Class', classSchema)
