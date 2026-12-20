import { useState, type FormEvent } from 'react'
import api, { getErrorMessage } from '../../api/axios'
import { useFetch } from '../../hooks/useFetch'
import { ALERT_TYPES, type AlertType, type Student, type User } from '../../types'
import { refObject } from '../../utils/refs'
import { ALERT_LABEL } from '../../utils/ui'
import FormField from '../ui/FormField'
import Modal from '../ui/Modal'

interface NewAlertModalProps {
  /** When opened from a student's page the student is fixed. */
  student?: { id: string; name: string }
  onClose: () => void
  onDone: (message: string) => void
}

const MAX_MESSAGE = 500

/** Staff raise an alert by hand, most often about behaviour. The server checks the student is theirs. */
const NewAlertModal = ({ student, onClose, onDone }: NewAlertModalProps) => {
  const [studentId, setStudentId] = useState(student?.id ?? '')
  const [type, setType] = useState<AlertType>('behaviour')
  const [message, setMessage] = useState('')
  const [errors, setErrors] = useState<{ studentId?: string; message?: string }>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // The list is already limited to the students this user may see
  const students = useFetch<Student[]>(student ? null : '/students?limit=100')

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)
    const found: typeof errors = {}
    if (!studentId) found.studentId = 'Select the student this alert is about'
    if (!message.trim()) found.message = 'Write a message'
    else if (message.trim().length > MAX_MESSAGE) found.message = `Keep it to ${MAX_MESSAGE} characters`
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      document.getElementById(`na-${first}`)?.focus()
      return
    }

    setSubmitting(true)
    try {
      await api.post('/alerts', { studentId, type, message: message.trim() })
      const name = student?.name ?? refObject<User>(students.data?.find((s) => s._id === studentId)?.userId)?.name ?? 'the student'
      onDone(`Alert raised for ${name}. They and their parent will see it.`)
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title={student ? `New alert for ${student.name}` : 'New alert'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="alert-form" className="btn-primary" disabled={submitting}>
            {submitting ? 'Raising…' : 'Raise alert'}
          </button>
        </>
      }
    >
      <form id="alert-form" onSubmit={submit} noValidate className="form-grid">
        {submitError && (
          <div className="banner banner--error form-grid__full" role="alert">
            {submitError}
          </div>
        )}

        {!student && (
          <div className="form-grid__full">
            <FormField htmlFor="na-studentId" label="Student" error={errors.studentId} hint={students.error ?? undefined} required>
              <select
                id="na-studentId"
                value={studentId}
                onChange={(e) => {
                  setStudentId(e.target.value)
                  setErrors((p) => ({ ...p, studentId: undefined }))
                }}
                disabled={students.loading}
                aria-invalid={errors.studentId ? true : undefined}
                aria-describedby={errors.studentId ? 'na-studentId-error' : undefined}
              >
                <option value="">{students.loading ? 'Loading students…' : 'Select a student'}</option>
                {(students.data ?? []).map((s) => (
                  <option key={s._id} value={s._id}>
                    {refObject<User>(s.userId)?.name ?? s.rollNumber} · {s.rollNumber} · {s.class}-{s.section}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
        )}

        <div className="form-grid__full">
          <FormField htmlFor="na-type" label="Type" required>
            <select id="na-type" value={type} onChange={(e) => setType(e.target.value as AlertType)}>
              {ALERT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ALERT_LABEL[t]}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="form-grid__full">
          <FormField
            htmlFor="na-message"
            label="Message"
            error={errors.message}
            hint={`${message.trim().length}/${MAX_MESSAGE}`}
            required
          >
            <textarea
              id="na-message"
              rows={4}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value)
                setErrors((p) => ({ ...p, message: undefined }))
              }}
              aria-invalid={errors.message ? true : undefined}
              aria-describedby={errors.message ? 'na-message-error' : undefined}
            />
          </FormField>
        </div>
      </form>
    </Modal>
  )
}

export default NewAlertModal
