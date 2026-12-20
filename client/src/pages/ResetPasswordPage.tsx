import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { getErrorMessage } from '../api/axios'
import FormField from '../components/ui/FormField'
import { passwordError } from '../utils/validation'
import '../styles/login.css'

const TOKEN_PATTERN = /^[a-f0-9]{64}$/

const ResetPasswordPage = () => {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const tokenLooksValid = TOKEN_PATTERN.test(token)

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)
    const found: typeof errors = {}
    const rule = passwordError(password)
    if (rule) found.password = rule
    if (!confirm) found.confirm = 'Confirm your new password'
    else if (confirm !== password) found.confirm = 'Passwords do not match'
    setErrors(found)
    if (found.password || found.confirm) {
      document.getElementById(found.password ? 'rp-password' : 'rp-confirm')?.focus()
      return
    }

    setSubmitting(true)
    try {
      await api.post('/auth/reset-password', { token, password })
      setDone(true)
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <h1 className="login-card__title">Choose a new password</h1>

        {!tokenLooksValid ? (
          <>
            <p className="form-banner" role="alert">
              This reset link is incomplete or broken. Request a new one.
            </p>
            <p className="login-card__footer">
              <Link to="/forgot-password">Request a new link</Link>
            </p>
          </>
        ) : done ? (
          <>
            <p className="login-card__subtitle" role="status">
              Your password was reset. Any other signed-in devices have been signed out.
            </p>
            <Link to="/login" className="btn-primary login-form__submit login-card__action">
              Sign in
            </Link>
          </>
        ) : (
          <form onSubmit={submit} noValidate className="login-form">
            {submitError && (
              <div className="form-banner" role="alert">
                {submitError} <Link to="/forgot-password">Request a new link</Link>
              </div>
            )}
            <FormField htmlFor="rp-password" label="New password" error={errors.password} hint="At least 8 characters, with a letter and a number" required>
              <input
                id="rp-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setErrors((p) => ({ ...p, password: undefined }))
                }}
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={errors.password ? 'rp-password-error' : undefined}
              />
            </FormField>
            <FormField htmlFor="rp-confirm" label="Confirm new password" error={errors.confirm} required>
              <input
                id="rp-confirm"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value)
                  setErrors((p) => ({ ...p, confirm: undefined }))
                }}
                aria-invalid={errors.confirm ? true : undefined}
                aria-describedby={errors.confirm ? 'rp-confirm-error' : undefined}
              />
            </FormField>
            <button type="submit" className="btn-primary login-form__submit" disabled={submitting}>
              {submitting ? 'Saving…' : 'Reset password'}
            </button>
          </form>
        )}
      </div>
    </main>
  )
}

export default ResetPasswordPage
