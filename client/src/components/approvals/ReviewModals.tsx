import { useState, type FormEvent } from 'react'
import api, { getErrorMessage } from '../../api/axios'
import { useFetch } from '../../hooks/useFetch'
import type { ClassSummary, Student, User } from '../../types'
import { formatDate } from '../../utils/format'
import { refId, refObject } from '../../utils/refs'
import { ROLE_LABEL } from '../../utils/ui'
import {
  validateStudentApproval,
  type StudentApprovalErrors,
  type StudentApprovalValues,
} from '../../utils/validation'
import FormField from '../ui/FormField'
import Modal from '../ui/Modal'

interface ReviewModalProps {
  /** The pending account being reviewed. */
  user: User
  onClose: () => void
  /** Called with a success message once the server accepted the decision. */
  onDone: (message: string) => void
}

const FORM_ID = 'approve-form'

/**
 * What an approval needs depends on the role:
 *   student -> the profile (roll number is assigned by the school; class etc. are pre-filled from the signup)
 *   parent  -> optionally, the children to link
 *   teacher -> nothing
 */
export const ApproveModal = ({ user, onClose, onDone }: ReviewModalProps) => {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [student, setStudent] = useState<StudentApprovalValues>({
    rollNumber: '',
    class: user.signupDetails?.class ?? '',
    section: user.signupDetails?.section ?? '',
    dateOfBirth: user.signupDetails?.dateOfBirth?.slice(0, 10) ?? '',
    parentId: '',
    address: '',
  })
  const [errors, setErrors] = useState<StudentApprovalErrors>({})
  const [childIds, setChildIds] = useState<ReadonlySet<string>>(new Set())
  const [classKeys, setClassKeys] = useState<ReadonlySet<string>>(new Set())
  const knownClasses = useFetch<ClassSummary[]>(user.role === 'teacher' ? '/classes' : null)

  const toggleClass = (key: string) =>
    setClassKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  // Only load what this role's form needs
  const parents = useFetch<User[]>(user.role === 'student' ? '/users?role=parent&limit=100' : null)
  const students = useFetch<Student[]>(user.role === 'parent' ? '/students?limit=100' : null)

  const setField = (field: keyof StudentApprovalValues) => (e: { target: { value: string } }) => {
    setStudent((v) => ({ ...v, [field]: e.target.value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }))
  }
  const fieldProps = (field: keyof StudentApprovalValues) => ({
    id: `ap-${field}`,
    value: student[field],
    onChange: setField(field),
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `ap-${field}-error` : undefined,
  })

  const toggleChild = (id: string) =>
    setChildIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)

    let body: object = {}
    if (user.role === 'student') {
      const found = validateStudentApproval(student)
      setErrors(found)
      const first = Object.keys(found)[0]
      if (first) {
        document.getElementById(`ap-${first}`)?.focus()
        return
      }
      body = {
        rollNumber: student.rollNumber.trim(),
        class: student.class.trim(),
        section: student.section.trim(),
        dateOfBirth: student.dateOfBirth,
        ...(student.parentId && { parentId: student.parentId }),
        ...(student.address.trim() && { address: student.address.trim() }),
      }
    } else if (user.role === 'parent') {
      body = { studentIds: [...childIds] }
    } else if (user.role === 'teacher') {
      body = {
        classes: [...classKeys].map((key) => {
          const [cls, section] = key.split('|')
          return { class: cls, section }
        }),
      }
    }

    setSubmitting(true)
    try {
      await api.patch(`/users/${user._id}/approve`, body)
      onDone(`${user.name} was approved and can now sign in.`)
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title={`Approve ${ROLE_LABEL[user.role].toLowerCase()}: ${user.name}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form={FORM_ID} className="btn-primary" disabled={submitting}>
            {submitting ? 'Approving…' : 'Approve'}
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className="form-grid">
        {submitError && (
          <div className="banner banner--error form-grid__full" role="alert">
            {submitError}
          </div>
        )}

        <p className="form-grid__full empty-note">{user.email}</p>

        {user.role === 'teacher' && (
          <fieldset className="form-grid__full child-picker">
            <legend>Assign to classes (optional)</legend>
            <p className="form-hint">
              An assigned teacher sees the class's students and can add courses to it. You can also do this later on the
              Classes page.
            </p>
            {knownClasses.error && <p className="form-error">{knownClasses.error}</p>}
            {knownClasses.loading && <p className="empty-note">Loading classes…</p>}
            {knownClasses.data?.length === 0 && <p className="empty-note">There are no classes yet.</p>}
            <ul className="class-picker__list">
              {(knownClasses.data ?? []).map((c) => {
                const key = `${c.class}|${c.section}`
                return (
                  <li key={key}>
                    <label className="child-picker__item">
                      <input type="checkbox" checked={classKeys.has(key)} onChange={() => toggleClass(key)} />
                      <span>
                        {c.class}-{c.section}
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </fieldset>
        )}

        {user.role === 'student' && (
          <>
            <p className="form-grid__full form-hint">
              Class, section and date of birth are what the student entered. Check them and assign a roll number.
            </p>
            <FormField htmlFor="ap-rollNumber" label="Roll number" error={errors.rollNumber} required>
              <input type="text" autoComplete="off" {...fieldProps('rollNumber')} />
            </FormField>
            <FormField htmlFor="ap-dateOfBirth" label="Date of birth" error={errors.dateOfBirth} required>
              <input type="date" max={new Date().toISOString().slice(0, 10)} {...fieldProps('dateOfBirth')} />
            </FormField>
            <FormField htmlFor="ap-class" label="Class" error={errors.class} required>
              <input type="text" {...fieldProps('class')} />
            </FormField>
            <FormField htmlFor="ap-section" label="Section" error={errors.section} required>
              <input type="text" {...fieldProps('section')} />
            </FormField>
            <div className="form-grid__full">
              <FormField htmlFor="ap-parentId" label="Parent" hint={parents.error ?? 'Optional'}>
                <select {...fieldProps('parentId')} disabled={parents.loading}>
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
              <FormField htmlFor="ap-address" label="Address" error={errors.address}>
                <textarea rows={2} {...fieldProps('address')} />
              </FormField>
            </div>
          </>
        )}

        {user.role === 'parent' && (
          <fieldset className="form-grid__full child-picker">
            <legend>Link children (optional)</legend>
            {students.error && <p className="form-error">{students.error}</p>}
            {students.loading && <p className="empty-note">Loading students…</p>}
            {students.data?.length === 0 && <p className="empty-note">There are no students yet.</p>}
            <ul className="child-picker__list">
              {(students.data ?? []).map((s) => {
                const linked = refId(s.parentId)
                return (
                  <li key={s._id}>
                    <label className="child-picker__item">
                      <input type="checkbox" checked={childIds.has(s._id)} onChange={() => toggleChild(s._id)} />
                      <span>
                        {refObject<User>(s.userId)?.name ?? s.rollNumber}{' '}
                        <span className="child-picker__meta">
                          · {s.rollNumber} · Class {s.class}-{s.section}
                          {linked && ' · already has a parent (will be replaced)'}
                        </span>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </fieldset>
        )}
      </form>
    </Modal>
  )
}

export const RejectModal = ({ user, onClose, onDone }: ReviewModalProps) => {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const reject = async () => {
    setSubmitError(null)
    setSubmitting(true)
    try {
      await api.patch(`/users/${user._id}/reject`)
      onDone(`${user.name}'s request was rejected.`)
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title={`Reject ${user.name}?`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="button" className="btn-danger" onClick={reject} disabled={submitting}>
            {submitting ? 'Rejecting…' : 'Reject request'}
          </button>
        </>
      }
    >
      {submitError && (
        <p className="banner banner--error" role="alert">
          {submitError}
        </p>
      )}
      <p>
        {user.name} ({user.email}) asked for a {ROLE_LABEL[user.role].toLowerCase()} account on{' '}
        {formatDate(user.createdAt)}. They will not be able to sign in. They can sign up again later with the same
        email.
      </p>
    </Modal>
  )
}
