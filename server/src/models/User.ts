import bcrypt from 'bcryptjs'
import mongoose, { Document, Schema, Types } from 'mongoose'
import { z } from 'zod'
import { ROLES, Role } from '../types'
import { stripFields } from '../utils/toJSON'

export const BCRYPT_ROUNDS = 12

/** Self-registered accounts start as pending and need an admin's approval before they can sign in. */
export const USER_STATUSES = ['pending', 'approved', 'rejected'] as const
export type UserStatus = (typeof USER_STATUSES)[number]

/**
 * Matches approved accounts. Accounts created before approvals existed have no `status` field,
 * so "approved" means "not pending and not rejected" rather than `status: 'approved'`.
 */
export const APPROVED_FILTER: { status: { $nin: UserStatus[] } } = { status: { $nin: ['pending', 'rejected'] } }

/** Roles a person may request when signing up. Admin accounts cannot be requested. */
export const SIGNUP_ROLES = ['student', 'teacher', 'parent'] as const

// ─── Mongoose ────────────────────────────────────────────────────────────────

export interface SignupDetails {
  class: string
  section: string
  dateOfBirth: Date
}

export interface IUser extends Document<Types.ObjectId> {
  name: string
  email: string
  password: string
  role: Role
  isActive: boolean
  status: UserStatus
  /** What a student entered at signup; the admin confirms or corrects it when approving. */
  signupDetails?: SignupDetails
  reviewedBy?: Types.ObjectId
  reviewedAt?: Date
  /** When the password last changed (for display and audit). */
  passwordChangedAt?: Date
  /** Increased on every password change; refresh tokens carrying an older value are refused. */
  tokenVersion: number
  /** SHA-256 of the one-time reset token. The token itself is only ever in the emailed link. */
  resetTokenHash?: string
  resetTokenExpires?: Date
  createdAt: Date
  updatedAt: Date
  comparePassword(candidate: string): Promise<boolean>
}

const signupDetailsSchema = new Schema<SignupDetails>(
  {
    class: { type: String, trim: true },
    section: { type: String, trim: true, uppercase: true },
    dateOfBirth: { type: Date },
  },
  { _id: false }
)

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true, // creates the unique index used by login lookups
      lowercase: true,
      trim: true,
    },
    // select:false keeps the hash out of every query unless asked for with .select('+password')
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true },
    isActive: { type: Boolean, default: true },
    // Default "approved": accounts created by the seed or by an admin need no review.
    // Mongoose also fills this default when loading older documents that lack the field.
    status: { type: String, enum: USER_STATUSES, default: 'approved' },
    signupDetails: { type: signupDetailsSchema, default: undefined },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    passwordChangedAt: { type: Date },
    tokenVersion: { type: Number, default: 0, min: 0 },
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
  },
  {
    timestamps: true,
    toJSON: { transform: stripFields('__v', 'password', 'resetTokenHash', 'resetTokenExpires') },
  }
)

// Looking up a reset token. Sparse: only users with a pending reset have one.
userSchema.index({ resetTokenHash: 1 }, { sparse: true })

/**
 * Sets a new password and bumps the token version, so every existing session stops working at
 * its next refresh. A version number is exact, unlike comparing token issue times (whole seconds).
 */
export const applyNewPassword = (user: IUser, password: string): void => {
  user.password = password
  user.passwordChangedAt = new Date()
  user.tokenVersion = (user.tokenVersion ?? 0) + 1
  user.set('resetTokenHash', undefined)
  user.set('resetTokenExpires', undefined)
}

// Admin user lists filtered by role and active state
userSchema.index({ role: 1, isActive: 1 })
// Approvals queue: pending requests, oldest first
userSchema.index({ status: 1, createdAt: 1 })

// Hash only when the password was set or changed, otherwise every save would re-hash the hash.
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS)
})

userSchema.methods.comparePassword = function (
  this: IUser,
  candidate: string
): Promise<boolean> {
  return bcrypt.compare(candidate, this.password)
}

export const User = mongoose.model<IUser>('User', userSchema)

// ─── Zod (request validation) ────────────────────────────────────────────────

export const nameSchema = z.string().trim().min(2).max(100)
export const emailSchema = z.email().transform((v) => v.toLowerCase())
// bcrypt ignores everything past 72 bytes, so cap the length instead of silently truncating
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number')

/** Admin-only: can create a user with any role. */
export const createUserSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(ROLES),
  isActive: z.boolean().optional(),
})

const signupBase = { name: nameSchema, email: emailSchema, password: passwordSchema }

/**
 * Public signup. The account is created as "pending" and cannot sign in until an admin approves it.
 * Admin is not a requestable role: a self-service path to admin rights would defeat RBAC.
 * Students also give their class, section and date of birth so the admin can create their profile.
 */
export const registerSchema = z.discriminatedUnion('role', [
  z.object({
    ...signupBase,
    role: z.literal('student'),
    class: z.string().trim().min(1, 'Class is required').max(20),
    section: z
      .string()
      .trim()
      .min(1, 'Section is required')
      .max(10)
      .transform((v) => v.toUpperCase()),
    dateOfBirth: z.coerce.date().refine((d) => d <= new Date(), 'Date of birth cannot be in the future'),
  }),
  z.object({ ...signupBase, role: z.literal('teacher') }),
  z.object({ ...signupBase, role: z.literal('parent') }),
])

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
  })
  .refine((b) => b.currentPassword !== b.newPassword, {
    message: 'New password must be different from the current one',
    path: ['newPassword'],
  })

export const forgotPasswordSchema = z.object({ email: emailSchema })

export const resetPasswordSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, 'Invalid reset link'),
  password: passwordSchema,
})

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
})

export const updateUserSchema = createUserSchema.omit({ email: true }).partial()

export type CreateUserInput = z.infer<typeof createUserSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
