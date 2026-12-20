import type { ReactNode } from 'react'

interface FormFieldProps {
  /** Must match the `id` of the input passed as children. */
  htmlFor: string
  label: string
  error?: string
  hint?: string
  required?: boolean
  children: ReactNode
}

/**
 * Label, control and message. The input itself sets `aria-invalid` and
 * `aria-describedby={`${htmlFor}-error`}` so assistive tech reads the error with it.
 */
const FormField = ({ htmlFor, label, error, hint, required = false, children }: FormFieldProps) => (
  <div className="form-field">
    <label htmlFor={htmlFor}>
      {label}
      {required && (
        <span className="form-field__required" aria-hidden="true">
          {' '}
          *
        </span>
      )}
    </label>
    {children}
    {hint && !error && <p className="form-hint">{hint}</p>}
    {error && (
      <p id={`${htmlFor}-error`} className="form-error">
        {error}
      </p>
    )}
  </div>
)

export default FormField
