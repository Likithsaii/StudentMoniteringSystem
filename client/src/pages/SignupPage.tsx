import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import api, { getErrorMessage } from '../api/axios'
import FormField from '../components/ui/FormField'
import Loader from '../components/ui/Loader'
import SegmentedControl, { type SegmentOption } from '../components/ui/SegmentedControl'
import { useAuth } from '../hooks/useAuth'
import type { SignupRole } from '../types'
import { todayLocalIso } from '../utils/calendar'
import { emptySignup, validateSignup, type SignupErrors, type SignupValues } from '../utils/validation'
import '../styles/signup.css'

const ROLE_OPTIONS: readonly SegmentOption<SignupRole>[] = [
  { value: 'student', label: 'Student' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'parent', label: 'Parent' },
]

const ROLE_HINT: Record<SignupRole, string> = {
  student: 'The school will confirm your class and assign your roll number when approving.',
  teacher: 'An administrator will assign your courses after approving your account.',
  parent: "An administrator will link your children's records when approving your account.",
}

const SignupPage = () => {
  const { user, loading } = useAuth()
  const [values, setValues] = useState<SignupValues>(emptySignup)
  const [errors, setErrors] = useState<SignupErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null)

  if (loading) return <Loader fullPage />
  if (user) return <Navigate to="/dashboard" replace />

  const set = (field: keyof SignupValues) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const fieldProps = (field: keyof SignupValues) => ({
    id: `su-${field}`,
    value: values[field],
    onChange: set(field),
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `su-${field}-error` : undefined,
  })

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)

    const found = validateSignup(values)
    setErrors(found)
    const firstInvalid = Object.keys(found)[0]
    if (firstInvalid) {
      document.getElementById(`su-${firstInvalid}`)?.focus()
      return
    }

    setSubmitting(true)
    try {
      await api.post('/auth/register', {
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        role: values.role,
        ...(values.role === 'student' && {
          class: values.class.trim(),
          section: values.section.trim(),
          dateOfBirth: values.dateOfBirth,
        }),
      })
      setSubmittedEmail(values.email.trim().toLowerCase())
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (submittedEmail) {
    return (
      <main className="login-page signup-page">
        <div className="login-card login-card--wide" role="status">
          <h1 className="login-card__title">Request submitted</h1>
          <p className="login-card__subtitle">
            Your account for <strong>{submittedEmail}</strong> is waiting for an administrator to approve it.
            You will be able to sign in once it is approved.
          </p>
          <Link to="/login" className="btn-primary login-form__submit login-card__action">
            Back to sign in
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="login-page signup-page">
      <div className="login-card login-card--wide">
        <header className="signup-card__header">
          <span className="signup-card__eyebrow">Join your school community</span>
          <h1 className="login-card__title">Create an account</h1>
          <p className="login-card__subtitle">
            An administrator approves every new account before it can be used.
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate className="login-form">
          {submitError && (
            <div className="form-banner" role="alert">
              {submitError}
            </div>
          )}

          <div className="form-field">
            <span className="form-field__label" id="su-role-label">
              I am a
            </span>
            <SegmentedControl
              name="signup-role"
              ariaLabel="I am a"
              options={ROLE_OPTIONS}
              value={values.role}
              onChange={(role) => setValues((v) => ({ ...v, role }))}
              disabled={submitting}
            />
            <p className="form-hint">{ROLE_HINT[values.role]}</p>
          </div>

          <FormField htmlFor="su-name" label="Full name" error={errors.name} required>
            <input type="text" autoComplete="name" {...fieldProps('name')} />
          </FormField>

          <FormField htmlFor="su-email" label="Email" error={errors.email} required>
            <input type="email" autoComplete="email" placeholder="you@school.edu" {...fieldProps('email')} />
          </FormField>

          <FormField
            htmlFor="su-password"
            label="Password"
            error={errors.password}
            hint="At least 8 characters, with a letter and a number"
            required
          >
            <input type="password" autoComplete="new-password" {...fieldProps('password')} />
          </FormField>

          <FormField htmlFor="su-confirmPassword" label="Confirm password" error={errors.confirmPassword} required>
            <input type="password" autoComplete="new-password" {...fieldProps('confirmPassword')} />
          </FormField>

          {values.role === 'student' && (
            <fieldset className="login-form__group">
              <legend>Student details</legend>
              <div className="login-form__row">
                <FormField htmlFor="su-class" label="Class" error={errors.class} required>
                  <input type="text" placeholder="e.g. 10" {...fieldProps('class')} />
                </FormField>
                <FormField htmlFor="su-section" label="Section" error={errors.section} required>
                  <input type="text" placeholder="e.g. A" {...fieldProps('section')} />
                </FormField>
              </div>
              <FormField htmlFor="su-dateOfBirth" label="Date of birth" error={errors.dateOfBirth} required>
                <input type="date" max={todayLocalIso()} {...fieldProps('dateOfBirth')} />
              </FormField>
            </fieldset>
          )}

          <button type="submit" className="btn-primary login-form__submit" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Request account'}
          </button>
        </form>

        <p className="login-card__footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </main>
  )
}

export default SignupPage