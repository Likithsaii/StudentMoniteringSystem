import { useState, type FormEvent } from 'react'
import api, { getErrorMessage } from '../../api/axios'
import { useFetch } from '../../hooks/useFetch'
import type { Student, User } from '../../types'
import { refId, refObject } from '../../utils/refs'
import FormField from '../ui/FormField'
import Modal from '../ui/Modal'

interface Values {
  name: string
  rollNumber: string
  class: string
  section: string
  dateOfBirth: string
  address: string
  parentId: string
}
type Errors = Partial<Record<keyof Values, string>>

export const validateStudentEdit = (v: Values, today = new Date()): Errors => {
  const e: Errors = {}
  if (v.name.trim().length < 2) e.name = 'Name must be at least 2 characters'
  else if (v.name.trim().length > 100) e.name = 'Name must be 100 characters or fewer'
  if (!v.rollNumber.trim()) e.rollNumber = 'Roll number is required'
  else if (v.rollNumber.trim().length > 30) e.rollNumber = 'Roll number must be 30 characters or fewer'
  if (!v.class.trim()) e.class = 'Class is required'
  if (!v.section.trim()) e.section = 'Section is required'
  if (!v.dateOfBirth) e.dateOfBirth = 'Date of birth is required'
  else if (new Date(v.dateOfBirth) > today) e.dateOfBirth = 'Date of birth cannot be in the future'
  if (v.address.trim().length > 300) e.address = 'Address must be 300 characters or fewer'
  return e
}

interface EditStudentModalProps {
  student: Student
  onClose: () => void
  onDone: (message: string) => void
}

/** Admin edits a student's profile. Changing class or section moves them to that class's courses. */
const EditStudentModal = ({ student, onClose, onDone }: EditStudentModalProps) => {
  const original: Values = {
    name: refObject<User>(student.userId)?.name ?? '',
    rollNumber: student.rollNumber,
    class: student.class,
    section: student.section,
    dateOfBirth: student.dateOfBirth.slice(0, 10),
    address: student.address ?? '',
    parentId: refId(student.parentId),
  }
  const [values, setValues] = useState<Values>(original)
  const [errors, setErrors] = useState<Errors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const parents = useFetch<User[]>('/users?role=parent&limit=100')

  const set = (field: keyof Values) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }))
    if (errors[field]) setErrors((p) => ({ ...p, [field]: undefined }))
  }
  const props = (field: keyof Values) => ({
    id: `es-${field}`,
    value: values[field],
    onChange: set(field),
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `es-${field}-error` : undefined,
  })

  const moving = values.class.trim() !== original.class || values.section.trim().toUpperCase() !== original.section

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)
    const found = validateStudentEdit(values)
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      document.getElementById(`es-${first}`)?.focus()
      return
    }

    // Send only what changed, so an edit cannot overwrite something else by accident
    const trimmed = { ...values, name: values.name.trim(), rollNumber: values.rollNumber.trim(), class: values.class.trim(), section: values.section.trim(), address: values.address.trim() }
    const body: Record<string, unknown> = {}
    for (const key of ['name', 'rollNumber', 'class', 'section', 'dateOfBirth', 'address'] as const) {
      if (trimmed[key] !== original[key]) body[key] = trimmed[key]
    }
    if (trimmed.parentId !== original.parentId) body.parentId = trimmed.parentId || null
    if (Object.keys(body).length === 0) {
      onClose()
      return
    }

    setSubmitting(true)
    try {
      await api.put(`/students/${student._id}`, body)
      onDone(`${trimmed.name}'s details were updated.`)
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title="Edit student"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="edit-student-form" className="btn-primary" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="edit-student-form" onSubmit={submit} noValidate className="form-grid">
        {submitError && (
          <div className="banner banner--error form-grid__full" role="alert">
            {submitError}
          </div>
        )}
        <div className="form-grid__full">
          <FormField htmlFor="es-name" label="Full name" error={errors.name} required>
            <input type="text" {...props('name')} />
          </FormField>
        </div>
        <FormField htmlFor="es-rollNumber" label="Roll number" error={errors.rollNumber} required>
          <input type="text" {...props('rollNumber')} />
        </FormField>
        <FormField htmlFor="es-dateOfBirth" label="Date of birth" error={errors.dateOfBirth} required>
          <input type="date" max={new Date().toISOString().slice(0, 10)} {...props('dateOfBirth')} />
        </FormField>
        <FormField htmlFor="es-class" label="Class" error={errors.class} required>
          <input type="text" {...props('class')} />
        </FormField>
        <FormField htmlFor="es-section" label="Section" error={errors.section} required>
          <input type="text" {...props('section')} />
        </FormField>
        {moving && (
          <p className="banner banner--info form-grid__full" role="status">
            The student will move to the courses of class {values.class.trim() || '?'}-{values.section.trim().toUpperCase() || '?'}.
            Their past attendance and grades are kept.
          </p>
        )}
        <div className="form-grid__full">
          <FormField htmlFor="es-parentId" label="Parent" hint={parents.error ?? 'Choose "No parent linked" to remove the link.'}>
            <select {...props('parentId')} disabled={parents.loading}>
              <option value="">{parents.loading ? 'Loading parents…' : 'No parent linked'}</option>
              {(parents.data ?? []).map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.email})
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <div className="form-grid__full">
          <FormField htmlFor="es-address" label="Address" error={errors.address}>
            <textarea rows={2} {...props('address')} />
          </FormField>
        </div>
      </form>
    </Modal>
  )
}

export default EditStudentModal
