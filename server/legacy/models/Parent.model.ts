import mongoose, { Document, Schema, Types } from 'mongoose'

export interface IParent extends Document {
  userId: Types.ObjectId
  studentIds: Types.ObjectId[]
}

const parentSchema = new Schema<IParent>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    studentIds: [{ type: Schema.Types.ObjectId, ref: 'Student' }],
  },
  { timestamps: true, versionKey: false }
)

parentSchema.set('toJSON', { getters: true })

export const Parent = mongoose.model<IParent>('Parent', parentSchema)
