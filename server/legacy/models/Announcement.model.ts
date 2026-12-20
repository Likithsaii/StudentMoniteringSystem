import mongoose, { Document, Schema, Types } from 'mongoose'
import { Role } from '../types'

export interface IAnnouncement extends Document {
  title: string
  content: string
  author: Types.ObjectId
  targetRoles: Role[]
  targetClassIds: Types.ObjectId[]
  isActive: boolean
  publishedAt: Date
  expiresAt?: Date
}

const announcementSchema = new Schema<IAnnouncement>(
  {
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetRoles: [{ type: String, enum: Object.values(Role) }],
    targetClassIds: [{ type: Schema.Types.ObjectId, ref: 'Class' }],
    isActive: { type: Boolean, default: true, index: true },
    publishedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date },
  },
  { timestamps: true, versionKey: false }
)

announcementSchema.index({ targetRoles: 1, isActive: 1 })
announcementSchema.index({ publishedAt: -1 })

announcementSchema.set('toJSON', { getters: true })

export const Announcement = mongoose.model<IAnnouncement>('Announcement', announcementSchema)
