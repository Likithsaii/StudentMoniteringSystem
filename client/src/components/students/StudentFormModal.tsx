import { useEffect, useState, type FormEvent } from 'react'
import api, { getErrorMessage } from '../../api/axios'
import { useFetch } from '../../hooks/useFetch'
import type { User } from '../../types'
import {
  emptyStudentForm,
  validateStudentForm,
  type StudentFormErrors,
  type StudentFormValues,
} from '../../utils/validation'
import FormField from '../ui/FormField'
import Modal from '../ui/Modal'

interface StudentFormModalProps {
  open: boolean
  onClose: () => void
  /** Called with the new student's name after the server accepted the form. */
  onCreated: (name: string) => void
}

const FORM_ID = 'student-form'

const StudentFormModal = ({ open, onClose, onCreated }: StudentFormModalProps) => {
  const [values, setValues] = useState<StudentFormValues>(emptyStudentForm)
  const [errors, setErrors] = useState<StudentFormErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Only load parents while the dialog is open
  const parents = useFetch<User[]>(open ? '/users?role=parent&limit=100' : null)

  // Start every opening with a blank form
  useEffect(() => {
    if (open) {
      setValues(emptyStudentForm)
      setErrors({})
      setSubmitError(null)
    }
  }, [open])

  const set = (field: keyof StudentFormValues) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const fieldProps = (field: keyof StudentFormValues) => ({
    id: `sf-${field}`,
    value: values[field],
    onChange: set(field),
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `sf-${field}-error` : undefined,
  })

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)

    const found = validateStudentForm(values)
    setErrors(found)
    const firstInvalid = (Object.keys(found) as (keyof StudentFormValues)[])[0]
    if (firstInvalid) {
      document.getElementById(`sf-${firstInvalid}`)?.focus()
      return
    }

    setSubmitting(true)
    try {
      await api.post('/students', {
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        rollNumber: values.rollNumber.trim(),
        class: values.class.trim(),
        section: values.section.trim(),
        dateOfBirth: values.dateOfBirth,
        // Optional fields are left out entirely when empty
        ...(values.address.trim() && { address: values.address.trim() }),
        ...(values.parentId && { parentId: values.parentId }),
      })
      onCreated(values.name.trim())
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      title="Add student"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form={FORM_ID} className="btn-primary" disabled={submitting}>
            {submitting ? 'Adding…' : 'Add student'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="form-grid">
        {submitError && (
          <div className="banner banner--error form-grid__full" role="alert">
            {submitError}
          </div>
        )}

        <FormField htmlFor="sf-name" label="Full name" error={errors.name} required>
          <input type="text" autoComplete="off" {...fieldProps('name')} />
        </FormField>

        <FormField htmlFor="sf-email" label="Email" error={errors.email} required>
          <input type="email" autoComplete="off" {...fieldProps('email')} />
        </FormField>

        <FormField
          htmlFor="sf-password"
          label="Temporary password"
          error={errors.password}
          hint="At least 8 characters with a letter and a number"
          required
        >
          <input type="password" autoComplete="new-password" {...fieldProps('password')} />
        </FormField>

        <FormField htmlFor="sf-rollNumber" label="Roll number" error={errors.rollNumber} required>
          <input type="text" autoComplete="off" {...fieldProps('rollNumber')} />
        </FormField>

        <FormField htmlFor="sf-class" label="Class" error={errors.class} required>
          <input type="text" autoComplete="off" placeholder="e.g. 10" {...fieldProps('class')} />
        </FormField>

        <FormField htmlFor="sf-section" label="Section" error={errors.section} required>
          <input type="text" autoComplete="off" placeholder="e.g. A" {...fieldProps('section')} />
        </FormField>

        <FormField htmlFor="sf-dateOfBirth" label="Date of birth" error={errors.dateOfBirth} required>
          <input type="date" max={new Date().toISOString().slice(0, 10)} {...fieldProps('dateOfBirth')} />
        </FormField>

        <FormField
          htmlFor="sf-parentId"
          label="Parent"
          hint={parents.error ?? 'Optional. Link a parent account so they can follow this student.'}
        >
          <select {...fieldProps('parentId')} disabled={parents.loading}>
            <option value="">{parents.loading ? 'Loading parents…' : 'No parent linked'}</option>
            {(parents.data ?? []).map((p) => (
              <option key={p._id} value={p._id}>
                {p.name} ({p.email})
              </option>
            ))}
          </select>
        </FormField>

        <div className="form-grid__full">
          <FormField htmlFor="sf-address" label="Address" error={errors.address}>
            <textarea rows={2} {...fieldProps('address')} />
          </FormField>
        </div>
      </form>
    </Modal>
  )
}

export default StudentFormModal
