import { useState, type FormEvent } from 'react'
import api, { ACCESS_TOKEN_KEY, getErrorMessage } from '../api/axios'
import Badge from '../components/ui/Badge'
import FormField from '../components/ui/FormField'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../hooks/useAuth'
import type { ApiSuccess } from '../types'
import { ROLE_LABEL, ROLE_TONE } from '../utils/ui'
import { passwordError } from '../utils/validation'
import '../styles/pages.css'

interface Values {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}
type Errors = Partial<Record<keyof Values, string>>

export const validatePasswordChange = (v: Values): Errors => {
  const e: Errors = {}
  if (!v.currentPassword) e.currentPassword = 'Enter your current password'
  const rule = passwordError(v.newPassword)
  if (rule) e.newPassword = rule
  else if (v.newPassword === v.currentPassword) e.newPassword = 'New password must be different from the current one'
  if (!v.confirmPassword) e.confirmPassword = 'Confirm your new password'
  else if (v.confirmPassword !== v.newPassword) e.confirmPassword = 'Passwords do not match'
  return e
}

const EMPTY: Values = { currentPassword: '', newPassword: '', confirmPassword: '' }

const AccountPage = () => {
  const { user } = useAuth()
  const { notify } = useToast()
  const [values, setValues] = useState<Values>(EMPTY)
  const [errors, setErrors] = useState<Errors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const props = (field: keyof Values) => ({
    id: `pw-${field}`,
    type: 'password',
    value: values[field],
    onChange: (e: { target: { value: string } }) => {
      setValues((v) => ({ ...v, [field]: e.target.value }))
      if (errors[field]) setErrors((p) => ({ ...p, [field]: undefined }))
    },
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `pw-${field}-error` : undefined,
  })

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)
    const found = validatePasswordChange(values)
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      document.getElementById(`pw-${first}`)?.focus()
      return
    }

    setSubmitting(true)
    try {
      const res = await api.post<ApiSuccess<{ accessToken: string }>>('/auth/change-password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      })
      // This session continues with a token for the new password; other devices are signed out
      localStorage.setItem(ACCESS_TOKEN_KEY, res.data.data.accessToken)
      setValues(EMPTY)
      notify('Password changed. You stay signed in here; other devices will be signed out.')
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (!user) return null

  return (
    <div className="page page--narrow">
      <header className="page__header">
        <h1 className="page__title">Account</h1>
      </header>

      <section className="profile-card" aria-label="Your account">
        <div className="profile-card__main">
          <h2 className="profile-card__name">
            {user.name} <Badge tone={ROLE_TONE[user.role]}>{ROLE_LABEL[user.role]}</Badge>
          </h2>
          <dl className="profile-card__details">
            <div>
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="chart-card" aria-labelledby="pw-heading">
        <h2 id="pw-heading" className="chart-card__title">
          Change password
        </h2>
        <form onSubmit={submit} noValidate className="stack">
          {submitError && (
            <p className="banner banner--error" role="alert">
              {submitError}
            </p>
          )}
          <FormField htmlFor="pw-currentPassword" label="Current password" error={errors.currentPassword} required>
            <input autoComplete="current-password" {...props('currentPassword')} />
          </FormField>
          <FormField
            htmlFor="pw-newPassword"
            label="New password"
            error={errors.newPassword}
            hint="At least 8 characters, with a letter and a number"
            required
          >
            <input autoComplete="new-password" {...props('newPassword')} />
          </FormField>
          <FormField htmlFor="pw-confirmPassword" label="Confirm new password" error={errors.confirmPassword} required>
            <input autoComplete="new-password" {...props('confirmPassword')} />
          </FormField>
          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Changing…' : 'Change password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default AccountPage
