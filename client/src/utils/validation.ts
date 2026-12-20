export interface LoginErrors {
  email?: string
  password?: string
}

// Deliberately loose: the server is the real authority. This only catches typos early.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

import type { SignupRole } from '../types'

export interface StudentFormValues {
  name: string
  email: string
  password: string
  rollNumber: string
  class: string
  section: string
  dateOfBirth: string
  address: string
  parentId: string
}

export type StudentFormErrors = Partial<Record<keyof StudentFormValues, string>>

export const emptyStudentForm: StudentFormValues = {
  name: '',
  email: '',
  password: '',
  rollNumber: '',
  class: '',
  section: '',
  dateOfBirth: '',
  address: '',
  parentId: '',
}

/** Mirrors the server's enrolStudentSchema so most mistakes are caught before a request is sent. */
export const validateStudentForm = (v: StudentFormValues, today = new Date()): StudentFormErrors => {
  const e: StudentFormErrors = {}

  const name = v.name.trim()
  if (name.length < 2) e.name = 'Name must be at least 2 characters'
  else if (name.length > 100) e.name = 'Name must be 100 characters or fewer'

  const email = v.email.trim()
  if (!email) e.email = 'Email is required'
  else if (!EMAIL_PATTERN.test(email)) e.email = 'Enter a valid email address'

  if (v.password.length < 8) e.password = 'Password must be at least 8 characters'
  else if (v.password.length > 72) e.password = 'Password must be 72 characters or fewer'
  else if (!/[A-Za-z]/.test(v.password)) e.password = 'Password must contain a letter'
  else if (!/\d/.test(v.password)) e.password = 'Password must contain a number'

  if (!v.rollNumber.trim()) e.rollNumber = 'Roll number is required'
  else if (v.rollNumber.trim().length > 30) e.rollNumber = 'Roll number must be 30 characters or fewer'

  if (!v.class.trim()) e.class = 'Class is required'
  else if (v.class.trim().length > 20) e.class = 'Class must be 20 characters or fewer'

  if (!v.section.trim()) e.section = 'Section is required'
  else if (v.section.trim().length > 10) e.section = 'Section must be 10 characters or fewer'

  if (!v.dateOfBirth) e.dateOfBirth = 'Date of birth is required'
  else if (Number.isNaN(Date.parse(v.dateOfBirth))) e.dateOfBirth = 'Enter a valid date'
  else if (new Date(v.dateOfBirth) > today) e.dateOfBirth = 'Date of birth cannot be in the future'

  if (v.address.trim().length > 300) e.address = 'Address must be 300 characters or fewer'

  return e
}

export const validateLogin = (email: string, password: string): LoginErrors => {
  const errors: LoginErrors = {}

  const trimmed = email.trim()
  if (!trimmed) errors.email = 'Email is required'
  else if (!EMAIL_PATTERN.test(trimmed)) errors.email = 'Enter a valid email address'

  // No length rule here: the password rules apply when an account is created, not at login
  if (!password) errors.password = 'Password is required'

  return errors
}

// ─── Signup ─────────────────────────────────────────────────────────────────

export interface SignupValues {
  name: string
  email: string
  password: string
  confirmPassword: string
  role: SignupRole
  /** Only used when role is "student". */
  class: string
  section: string
  dateOfBirth: string
}

export type SignupErrors = Partial<Record<keyof SignupValues, string>>

export const emptySignup: SignupValues = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  role: 'student',
  class: '',
  section: '',
  dateOfBirth: '',
}

/** Same password rules as the server (passwordSchema in server/src/models/User.ts). */
export const passwordError = (password: string): string | undefined => {
  if (password.length < 8) return 'Password must be at least 8 characters'
  if (password.length > 72) return 'Password must be 72 characters or fewer'
  if (!/[A-Za-z]/.test(password)) return 'Password must contain a letter'
  if (!/\d/.test(password)) return 'Password must contain a number'
  return undefined
}

const dateOfBirthError = (value: string, today: Date): string | undefined => {
  if (!value) return 'Date of birth is required'
  if (Number.isNaN(Date.parse(value))) return 'Enter a valid date'
  if (new Date(value) > today) return 'Date of birth cannot be in the future'
  return undefined
}

export const validateSignup = (v: SignupValues, today = new Date()): SignupErrors => {
  const e: SignupErrors = {}

  const name = v.name.trim()
  if (name.length < 2) e.name = 'Name must be at least 2 characters'
  else if (name.length > 100) e.name = 'Name must be 100 characters or fewer'

  const email = v.email.trim()
  if (!email) e.email = 'Email is required'
  else if (!EMAIL_PATTERN.test(email)) e.email = 'Enter a valid email address'

  e.password = passwordError(v.password)
  if (!v.confirmPassword) e.confirmPassword = 'Confirm your password'
  else if (v.confirmPassword !== v.password) e.confirmPassword = 'Passwords do not match'

  if (v.role === 'student') {
    if (!v.class.trim()) e.class = 'Class is required'
    else if (v.class.trim().length > 20) e.class = 'Class must be 20 characters or fewer'
    if (!v.section.trim()) e.section = 'Section is required'
    else if (v.section.trim().length > 10) e.section = 'Section must be 10 characters or fewer'
    e.dateOfBirth = dateOfBirthError(v.dateOfBirth, today)
  }

  // Drop keys whose check passed, so Object.keys() lists only real problems
  for (const key of Object.keys(e) as (keyof SignupErrors)[]) if (!e[key]) delete e[key]
  return e
}

// ─── Approving a student signup ─────────────────────────────────────────────

export interface StudentApprovalValues {
  rollNumber: string
  class: string
  section: string
  dateOfBirth: string
  parentId: string
  address: string
}

export type StudentApprovalErrors = Partial<Record<keyof StudentApprovalValues, string>>

export const validateStudentApproval = (v: StudentApprovalValues, today = new Date()): StudentApprovalErrors => {
  const e: StudentApprovalErrors = {}
  if (!v.rollNumber.trim()) e.rollNumber = 'Roll number is required'
  else if (v.rollNumber.trim().length > 30) e.rollNumber = 'Roll number must be 30 characters or fewer'
  if (!v.class.trim()) e.class = 'Class is required'
  if (!v.section.trim()) e.section = 'Section is required'
  const dob = dateOfBirthError(v.dateOfBirth, today)
  if (dob) e.dateOfBirth = dob
  if (v.address.trim().length > 300) e.address = 'Address must be 300 characters or fewer'
  return e
}