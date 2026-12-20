import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import api, { getErrorMessage } from '../api/axios'
import FormField from '../components/ui/FormField'
import { validateLogin } from '../utils/validation'
import '../styles/login.css'

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)
    const found = validateLogin(email, 'x').email
    setError(found ?? null)
    if (found) {
      document.getElementById('fp-email')?.focus()
      return
    }

    setSubmitting(true)
    try {
      const res = await api.post<{ message: string }>('/auth/forgot-password', { email: email.trim() })
      // The server answers the same whether or not the email has an account
      setSent(res.data.message)
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <h1 className="login-card__title">Forgot your password?</h1>
        {sent ? (
          <>
            <p className="login-card__subtitle" role="status">
              {sent} The link is valid for 30 minutes. Check your spam folder if it does not arrive.
            </p>
            <Link to="/login" className="btn-primary login-form__submit login-card__action">
              Back to sign in
            </Link>
          </>
        ) : (
          <>
            <p className="login-card__subtitle">Enter your email and we will send you a link to choose a new password.</p>
            <form onSubmit={submit} noValidate className="login-form">
              {submitError && (
                <div className="form-banner" role="alert">
                  {submitError}
                </div>
              )}
              <FormField htmlFor="fp-email" label="Email" error={error ?? undefined} required>
                <input
                  id="fp-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setError(null)
                  }}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'fp-email-error' : undefined}
                />
              </FormField>
              <button type="submit" className="btn-primary login-form__submit" disabled={submitting}>
                {submitting ? 'Sending…' : 'Send reset link'}
              </button>
            </form>
          </>
        )}
        <p className="login-card__footer">
          Remembered it? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </main>
  )
}

export default ForgotPasswordPage
