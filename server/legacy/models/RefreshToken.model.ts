import mongoose, { Document, Schema, Types } from 'mongoose'

export interface IRefreshToken extends Document {
  userId: Types.ObjectId
  jti: string       // JWT ID claim — unique per token, indexed for O(1) lookup
  expiresAt: Date
  userAgent?: string
  ipAddress?: string
}

const refreshTokenSchema = new Schema<IRefreshToken>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    jti: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    userAgent: { type: String },
    ipAddress: { type: String },
  },
  { timestamps: true }
)

// TTL index — MongoDB automatically removes expired documents (no cron needed)
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const RefreshToken = mongoose.model<IRefreshToken>('RefreshToken', refreshTokenSchema)
