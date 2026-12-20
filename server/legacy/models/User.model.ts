import mongoose, { Document, Schema } from 'mongoose'
import { Role } from '../types'

export interface IUser extends Document {
  email: string
  passwordHash: string
  role: Role
  firstName: string
  lastName: string
  phone?: string
  isActive: boolean
  fullName: string // virtual
}

const userSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // never returned by default — must explicitly .select('+passwordHash')
    },
    role: {
      type: String,
      enum: Object.values(Role),
      required: true,
      index: true,
    },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false }
)

userSchema.virtual('fullName').get(function (this: IUser) {
  return `${this.firstName} ${this.lastName}`
})

// Soft-delete filter — all find queries automatically exclude inactive users
userSchema.pre(/^find/, async function (this: mongoose.Query<unknown, IUser>) {
  this.where({ isActive: true })
})

userSchema.set('toJSON', {
  virtuals: true,
  // Safe to use `any` here — this is output serialisation, not business logic
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  transform: (_doc, ret: any) => {
    delete ret.passwordHash
    return ret
  },
})

export const User = mongoose.model<IUser>('User', userSchema)
