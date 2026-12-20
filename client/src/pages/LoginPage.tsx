
import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { getErrorMessage } from '../api/axios'
import Loader from '../components/ui/Loader'
import { useAuth } from '../hooks/useAuth'
import { validateLogin, type LoginErrors } from '../utils/validation'
import '../styles/login.css'

const LoginPage = () => {
  const { user, loading, login } = useAuth()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<LoginErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  // Preserve existing authentication flow
  if (loading) return <Loader fullPage />

  if (user) {
    const from = (
      location.state as {
        from?: { pathname?: string; search?: string }
      } | null
    )?.from

    const target =
      from?.pathname &&
      !/^\/(login|signup|forgot-password|reset-password)/.test(from.pathname)
        ? `${from.pathname}${from.search ?? ''}`
        : '/dashboard'

    return <Navigate to={target} replace />
  }

  // Existing field validation
  const checkField = (field: keyof LoginErrors) =>
    setErrors((prev) => ({
      ...prev,
      [field]: validateLogin(email, password)[field],
    }))

  // Existing login functionality
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)

    const found = validateLogin(email, password)
    setErrors(found)

    if (found.email) return emailRef.current?.focus()
    if (found.password) return passwordRef.current?.focus()

    setSubmitting(true)

    try {
      await login(email.trim(), password)
    } catch (err) {
      setSubmitError(getErrorMessage(err))
      setPassword('')
      passwordRef.current?.focus()
    } finally {
      setSubmitting(false)
    }
  }

  
return (
  <main className="login-page login-page--split">
    <div className="school-layout">

      {/* LEFT: School branding section */}
      <section className="school-panel">

        <div className="school-panel__content">

          <div className="school-brand">
            <div className="school-brand__logo">
              <svg viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8"
                strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 21h18M5 21V9h14v12M3 9h18L12 4 3 9Z"/>
                <path d="M9 21v-5h6v5M8 12h1m6 0h1m-8 3h1m6 0h1"/>
              </svg>
            </div>

            <span>Student monitoring system<span className="brand-highlight"></span></span>
          </div>

          <div className="school-welcome">
            <span className="school-eyebrow">
              <span className="eyebrow-line" />
              YOUR SCHOOL, CONNECTED
            </span>

            <h1>
              Empowering
              <span> Every Student.</span>
              <br />
              Inspiring Every
              <span> Future.</span>
            </h1>

            <p>
              A smarter way to manage student information,
              monitor academic progress and bring your
              entire school community together.
            </p>
          </div>

          {/* School illustration */}
          <div className="school-illustration">
            <svg
              viewBox="0 0 620 340"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              role="img"
              aria-label="Illustration of a school building"
            >
              {/* Sun */}
              <circle cx="500" cy="70" r="34" fill="#A5B4FC" opacity=".9"/>
              <circle cx="500" cy="70" r="46" stroke="#A5B4FC" opacity=".2"/>

              {/* Clouds */}
              <path d="M65 100C65 88 75 80 88 80C94 60 119 57 132 75C147 74 158 85 158 99H65Z"
                fill="#FFFFFF" opacity=".12"/>

              <path d="M390 125C390 114 399 107 411 107C418 88 443 87 454 104C469 102 479 112 479 125H390Z"
                fill="#FFFFFF" opacity=".10"/>

              {/* Ground */}
              <path d="M25 295H595" stroke="#A5B4FC" strokeWidth="2" opacity=".4"/>
              <path d="M50 296L30 315M570 296L590 315"
                stroke="#A5B4FC" opacity=".35"/>

              {/* School building: flat wings, central clock tower, and columned entrance */}
              <rect x="135" y="155" width="350" height="123" rx="3" fill="#F8FAFC"/>
              <rect x="120" y="145" width="380" height="18" rx="2" fill="#818CF8"/>
              <rect x="230" y="105" width="190" height="173" rx="3" fill="#F8FAFC"/>
              <rect x="215" y="95" width="220" height="18" rx="2" fill="#818CF8"/>
              <rect x="270" y="55" width="110" height="42" rx="3" fill="#F8FAFC"/>
              <rect x="258" y="45" width="134" height="13" rx="2" fill="#818CF8"/>

              {/* Clock tower */}
              <circle cx="325" cy="75" r="13" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2"/>
              <path d="M325 67v8l6 4" stroke="#312E81" strokeWidth="2"/>

              {/* Symmetrical classroom windows */}
              <rect x="150" y="178" width="42" height="38" rx="2" fill="#6366F1"/>
              <rect x="205" y="178" width="42" height="38" rx="2" fill="#6366F1"/>
              <rect x="403" y="178" width="42" height="38" rx="2" fill="#6366F1"/>
              <rect x="458" y="178" width="27" height="38" rx="2" fill="#6366F1"/>
              <path d="M171 178v38m-21-19h42m34-19v38m-21-19h42m177-19v38m-21-19h42m26-19v38"
                stroke="#E0E7FF" strokeWidth="2"/>

              {/* Central portico and entrance */}
              <rect x="275" y="125" width="100" height="153" fill="#E7EFFB"/>
              <path d="M275 126h100M282 132v65m86-65v65"
                stroke="#818CF8" strokeWidth="6"/>
              <rect x="298" y="205" width="54" height="73" rx="24" fill="#312E81"/>
              <path d="M325 207v71" stroke="#A5B4FC" strokeWidth="2"/>
              <path d="M287 202h76" stroke="#4F46E5" strokeWidth="4"/>

              {/* Trees */}
              <rect x="85" y="230" width="13" height="55" rx="4"
                fill="#312E81"/>
              <circle cx="91" cy="210" r="30" fill="#6366F1"/>
              <circle cx="70" cy="228" r="20" fill="#4F46E5"/>
              <circle cx="111" cy="230" r="19" fill="#4F46E5"/>

              <rect x="520" y="230" width="13" height="55" rx="4"
                fill="#312E81"/>
              <circle cx="526" cy="210" r="30" fill="#6366F1"/>
              <circle cx="505" cy="228" r="20" fill="#4F46E5"/>
              <circle cx="546" cy="230" r="19" fill="#4F46E5"/>

              {/* Books */}
              <rect x="35" y="270" width="35" height="10" rx="2"
                fill="#818CF8"/>
              <rect x="39" y="258" width="35" height="12" rx="2"
                fill="#6366F1"/>
            </svg>
          </div>

          <div className="school-benefits">
            <div className="benefit-item">
              <span className="benefit-icon">✦</span>
              <span>Track student progress</span>
            </div>

            <div className="benefit-item">
              <span className="benefit-icon">✦</span>
              <span>Manage academic records</span>
            </div>

            <div className="benefit-item">
              <span className="benefit-icon">✦</span>
              <span>Connect your school community</span>
            </div>
          </div>

        </div>

        <div className="school-panel__footer">
          Building brighter futures through better education.
        </div>

      </section>

      {/* RIGHT: Login section */}
      <section className="login-section">

        <div className="login-card">

          <div className="login-mobile-brand">
            <div className="school-brand__logo">
              <svg viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.8"
                strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 21h18M5 21V9h14v12M3 9h18L12 4 3 9Z"/>
                <path d="M9 21v-5h6v5M8 12h1m6 0h1m-8 3h1m6 0h1"/>
              </svg>
            </div>
            <span>EDU<span className="brand-highlight">TRACK</span></span>
          </div>

          <div className="login-card__header">
            <span className="login-welcome-label">WELCOME BACK</span>

            <h2 className="login-card__title">
              Sign in to your account
            </h2>

            <p className="login-card__subtitle">
              Enter your credentials to access your school portal.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="login-form"
          >

            {submitError && (
              <div className="form-banner" role="alert">
                {submitError}
              </div>
            )}

            {/* Email */}
            <div className="form-field">
              <label htmlFor="email">Email address</label>

              <div className={`form-input-wrapper ${
                errors.email ? 'form-input-wrapper--error' : ''
              }`}>
                <span className="form-input-icon">
                  <svg viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="1.8">
                    <rect x="3" y="5" width="18" height="14" rx="3"/>
                    <path d="m3 7 9 6 9-6"/>
                  </svg>
                </span>

                <input
                  ref={emailRef}
                  id="email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  placeholder="you@school.edu"
                  aria-invalid={errors.email ? true : undefined}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (errors.email) {
                      setErrors(p => ({ ...p, email: undefined }))
                    }
                  }}
                  onBlur={() => checkField('email')}
                />
              </div>

              {errors.email && (
                <p id="email-error" className="form-error">
                  {errors.email}
                </p>
              )}
            </div>

            {/* Password */}
            <div className="form-field">
              <label htmlFor="password">Password</label>

              <div className={`form-input-wrapper ${
                errors.password ? 'form-input-wrapper--error' : ''
              }`}>
                <span className="form-input-icon">
                  <svg viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="1.8">
                    <rect x="4" y="10" width="16" height="11" rx="2"/>
                    <path d="M8 10V7a4 4 0 0 1 8 0v3"/>
                  </svg>
                </span>

                <input
                  ref={passwordRef}
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  placeholder="Enter your password"
                  aria-invalid={errors.password ? true : undefined}
                  aria-describedby={errors.password ? 'password-error' : undefined}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (errors.password) {
                      setErrors(p => ({ ...p, password: undefined }))
                    }
                  }}
                  onBlur={() => checkField('password')}
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(p => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              {errors.password && (
                <p id="password-error" className="form-error">
                  {errors.password}
                </p>
              )}
            </div>

            <div className="login-form__options">
              <span className="login-security">
                <span className="login-security__dot"/>
                Secure access
              </span>
            </div>

            <button
              type="submit"
              className="btn-primary login-form__submit"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span className="login-spinner"/>
                  Signing in...
                </>
              ) : (
                <>
                  Sign in
                  <span className="login-submit-arrow">→</span>
                </>
              )}
            </button>

          </form>

          <p className="login-card__footer">
            Don't have an account?
            <Link to="/signup">Create an account</Link>
          </p>

          <div className="login-card__copyright">
            © {new Date().getFullYear()} Student Monitoring System
            <span>•</span>
            All rights reserved.
          </div>

        </div>

      </section>

    </div>
  </main>
)

}

export default LoginPage
