import { useState, type FormEvent } from 'react'
import api, { getErrorMessage } from '../../api/axios'
import { useFetch } from '../../hooks/useFetch'
import type { ClassSummary, User } from '../../types'
import FormField from '../ui/FormField'
import Modal from '../ui/Modal'

type Pair = { class: string; section: string }
const label = (p: Pair) => `${p.class}-${p.section}`
const pairKey = (p: Pair) => `${p.class}|${p.section}`

interface BaseProps {
  onClose: () => void
  /** Called with a success message after the server accepted the change. */
  onDone: (message: string) => void
}

// ─── Add course ──────────────────────────────────────────────────────────────

export interface CourseValues {
  class: string
  section: string
  name: string
  code: string
  teacherId: string
  description: string
}
export type CourseErrors = Partial<Record<keyof CourseValues, string>>

/** Mirrors createCourseSchema on the server. `needsTeacher` is true for admins. */
export const validateCourse = (v: CourseValues, needsTeacher: boolean): CourseErrors => {
  const e: CourseErrors = {}
  if (!v.class.trim()) e.class = 'Class is required'
  else if (v.class.trim().length > 20) e.class = 'Class must be 20 characters or fewer'
  if (!v.section.trim()) e.section = 'Section is required'
  else if (v.section.trim().length > 10) e.section = 'Section must be 10 characters or fewer'
  const name = v.name.trim()
  if (name.length < 2) e.name = 'Name must be at least 2 characters'
  else if (name.length > 100) e.name = 'Name must be 100 characters or fewer'
  const code = v.code.trim()
  if (code.length < 2) e.code = 'Code must be at least 2 characters'
  else if (code.length > 20) e.code = 'Code must be 20 characters or fewer'
  else if (!/^[A-Za-z0-9-]+$/.test(code)) e.code = 'Use only letters, numbers and hyphens'
  if (needsTeacher && !v.teacherId) e.teacherId = 'Select the teacher who will teach this course'
  if (v.description.trim().length > 1000) e.description = 'Description must be 1000 characters or fewer'
  return e
}

interface AddCourseProps extends BaseProps {
  isAdmin: boolean
  /** Pre-selected class, when opened from a class card. */
  preset?: Pair
  /** Teachers may only pick from the classes they are assigned to. */
  allowedClasses: readonly ClassSummary[]
}

export const AddCourseModal = ({ isAdmin, preset, allowedClasses, onClose, onDone }: AddCourseProps) => {
  const [values, setValues] = useState<CourseValues>({
    class: preset?.class ?? '',
    section: preset?.section ?? '',
    name: '',
    code: '',
    teacherId: '',
    description: '',
  })
  const [errors, setErrors] = useState<CourseErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const teachers = useFetch<User[]>(isAdmin ? '/users?role=teacher&limit=100' : null)
  const assignedHere = preset
    ? allowedClasses.find((c) => pairKey(c) === pairKey(preset))?.teachers.map((t) => t.teacherId) ?? []
    : []

  const set = (field: keyof CourseValues) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }))
    if (errors[field]) setErrors((p) => ({ ...p, [field]: undefined }))
  }
  const props = (field: keyof CourseValues) => ({
    id: `cf-${field}`,
    value: values[field],
    onChange: set(field),
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `cf-${field}-error` : undefined,
  })

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)
    const found = validateCourse(values, isAdmin)
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      document.getElementById(first === 'class' && !isAdmin ? 'cf-classPair' : `cf-${first}`)?.focus()
      return
    }

    setSubmitting(true)
    try {
      await api.post('/courses', {
        name: values.name.trim(),
        code: values.code.trim(),
        class: values.class.trim(),
        section: values.section.trim(),
        ...(isAdmin && { teacherId: values.teacherId }),
        ...(values.description.trim() && { description: values.description.trim() }),
      })
      onDone(`${values.name.trim()} was added to class ${values.class.trim()}-${values.section.trim().toUpperCase()}.`)
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  // Admins can type any class (including a brand-new one); teachers choose one of their classes
  const teacherClasses = allowedClasses.filter((c) => c.canAddCourse)

  return (
    <Modal
      open
      title="Add course"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="course-form" className="btn-primary" disabled={submitting}>
            {submitting ? 'Adding…' : 'Add course'}
          </button>
        </>
      }
    >
      <form id="course-form" onSubmit={submit} noValidate className="form-grid">
        {submitError && (
          <div className="banner banner--error form-grid__full" role="alert">
            {submitError}
          </div>
        )}

        {isAdmin ? (
          <>
            <FormField htmlFor="cf-class" label="Class" error={errors.class} required>
              <input type="text" placeholder="e.g. 10" {...props('class')} />
            </FormField>
            <FormField htmlFor="cf-section" label="Section" error={errors.section} required>
              <input type="text" placeholder="e.g. B" {...props('section')} />
            </FormField>
          </>
        ) : (
          <div className="form-grid__full">
            <FormField
              htmlFor="cf-classPair"
              label="Class"
              error={errors.class}
              hint="You can add courses to the classes you are assigned to."
              required
            >
              <select
                id="cf-classPair"
                value={values.class ? pairKey(values) : ''}
                aria-invalid={errors.class ? true : undefined}
                onChange={(e) => {
                  const [cls = '', section = ''] = e.target.value.split('|')
                  setValues((v) => ({ ...v, class: cls, section }))
                  setErrors((p) => ({ ...p, class: undefined, section: undefined }))
                }}
              >
                <option value="">Choose a class</option>
                {teacherClasses.map((c) => (
                  <option key={pairKey(c)} value={pairKey(c)}>
                    {label(c)}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
        )}

        <FormField htmlFor="cf-name" label="Course name" error={errors.name} required>
          <input type="text" placeholder="e.g. Mathematics" {...props('name')} />
        </FormField>
        <FormField htmlFor="cf-code" label="Course code" error={errors.code} hint="Unique, e.g. MTH-10B" required>
          <input type="text" {...props('code')} />
        </FormField>

        {isAdmin && (
          <div className="form-grid__full">
            <FormField htmlFor="cf-teacherId" label="Teacher" error={errors.teacherId} hint={teachers.error ?? undefined} required>
              <select {...props('teacherId')} disabled={teachers.loading}>
                <option value="">{teachers.loading ? 'Loading teachers…' : 'Choose a teacher'}</option>
                {(teachers.data ?? []).map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name} ({t.email}){assignedHere.includes(t._id) ? ' · assigned to this class' : ''}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
        )}

        <div className="form-grid__full">
          <FormField htmlFor="cf-description" label="Description" error={errors.description}>
            <textarea rows={2} {...props('description')} />
          </FormField>
        </div>

        <p className="form-grid__full form-hint">
          Every student in this class is enrolled in the course automatically.
        </p>
      </form>
    </Modal>
  )
}

// ─── Edit course (admin) ─────────────────────────────────────────────────────

interface EditCourseProps extends BaseProps {
  course: ClassSummary['courses'][number]
  cls: Pair
}

export const EditCourseModal = ({ course, cls, onClose, onDone }: EditCourseProps) => {
  const original: CourseValues = {
    class: cls.class,
    section: cls.section,
    name: course.name,
    code: course.code,
    teacherId: course.teacherId ?? '',
    description: course.description,
  }
  const [values, setValues] = useState<CourseValues>(original)
  const [errors, setErrors] = useState<CourseErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const teachers = useFetch<User[]>('/users?role=teacher&limit=100')

  const set = (field: keyof CourseValues) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }))
    if (errors[field]) setErrors((p) => ({ ...p, [field]: undefined }))
  }
  const props = (field: keyof CourseValues) => ({
    id: `ec-${field}`,
    value: values[field],
    onChange: set(field),
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `ec-${field}-error` : undefined,
  })

  const moving = values.class.trim() !== original.class || values.section.trim().toUpperCase() !== original.section

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)
    const found = validateCourse(values, true)
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      document.getElementById(`ec-${first}`)?.focus()
      return
    }

    // Only the fields that changed, so the request says exactly what the admin meant to edit
    const body: Record<string, string> = {}
    for (const key of ['class', 'section', 'name', 'code', 'teacherId', 'description'] as const) {
      const next = values[key].trim()
      if (next !== original[key]) body[key] = next
    }
    if (Object.keys(body).length === 0) {
      onClose()
      return
    }

    setSubmitting(true)
    try {
      await api.put(`/courses/${course._id}`, body)
      onDone(`${values.name.trim()} was updated.`)
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title={`Edit course: ${course.name}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="edit-course-form" className="btn-primary" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="edit-course-form" onSubmit={submit} noValidate className="form-grid">
        {submitError && (
          <div className="banner banner--error form-grid__full" role="alert">
            {submitError}
          </div>
        )}
        <FormField htmlFor="ec-name" label="Course name" error={errors.name} required>
          <input type="text" {...props('name')} />
        </FormField>
        <FormField htmlFor="ec-code" label="Course code" error={errors.code} required>
          <input type="text" {...props('code')} />
        </FormField>
        <FormField htmlFor="ec-class" label="Class" error={errors.class} required>
          <input type="text" {...props('class')} />
        </FormField>
        <FormField htmlFor="ec-section" label="Section" error={errors.section} required>
          <input type="text" {...props('section')} />
        </FormField>
        {moving && (
          <p className="banner banner--info form-grid__full" role="status">
            The course will move to class {values.class.trim() || '?'}-{values.section.trim().toUpperCase() || '?'}, so its
            students change to that class. Existing attendance and grades stay with this course.
          </p>
        )}
        <div className="form-grid__full">
          <FormField htmlFor="ec-teacherId" label="Teacher" error={errors.teacherId} hint={teachers.error ?? undefined} required>
            <select {...props('teacherId')} disabled={teachers.loading}>
              <option value="">{teachers.loading ? 'Loading teachers…' : 'Choose a teacher'}</option>
              {(teachers.data ?? []).map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name} ({t.email})
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <div className="form-grid__full">
          <FormField htmlFor="ec-description" label="Description" error={errors.description}>
            <textarea rows={2} {...props('description')} />
          </FormField>
        </div>
      </form>
    </Modal>
  )
}

// ─── Assign teacher ──────────────────────────────────────────────────────────

interface AssignTeacherProps extends BaseProps {
  preset?: Pair
  classes: readonly ClassSummary[]
}

export const AssignTeacherModal = ({ preset, classes, onClose, onDone }: AssignTeacherProps) => {
  const [values, setValues] = useState({ teacherId: '', class: preset?.class ?? '', section: preset?.section ?? '' })
  const [errors, setErrors] = useState<{ teacherId?: string; class?: string; section?: string }>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const teachers = useFetch<User[]>('/users?role=teacher&limit=100')

  const existing = classes.find((c) => pairKey(c) === `${values.class.trim()}|${values.section.trim().toUpperCase()}`)
  const alreadyAssigned = new Set(existing?.teachers.map((t) => t.teacherId) ?? [])

  const set = (field: 'teacherId' | 'class' | 'section') => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }))
    if (errors[field]) setErrors((p) => ({ ...p, [field]: undefined }))
  }

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)
    const found: typeof errors = {}
    if (!values.teacherId) found.teacherId = 'Select a teacher to assign'
    if (!values.class.trim()) found.class = 'Class is required'
    if (!values.section.trim()) found.section = 'Section is required'
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      document.getElementById(`at-${first}`)?.focus()
      return
    }

    setSubmitting(true)
    try {
      await api.post('/classes/assignments', {
        teacherId: values.teacherId,
        class: values.class.trim(),
        section: values.section.trim(),
      })
      const name = teachers.data?.find((t) => t._id === values.teacherId)?.name ?? 'The teacher'
      onDone(`${name} was assigned to class ${values.class.trim()}-${values.section.trim().toUpperCase()}.`)
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title="Assign teacher to class"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="assign-form" className="btn-primary" disabled={submitting}>
            {submitting ? 'Assigning…' : 'Assign'}
          </button>
        </>
      }
    >
      <form id="assign-form" onSubmit={submit} noValidate className="form-grid">
        {submitError && (
          <div className="banner banner--error form-grid__full" role="alert">
            {submitError}
          </div>
        )}
        <FormField htmlFor="at-class" label="Class" error={errors.class} required>
          <input id="at-class" type="text" placeholder="e.g. 10" value={values.class} onChange={set('class')} aria-invalid={errors.class ? true : undefined} aria-describedby={errors.class ? 'at-class-error' : undefined} />
        </FormField>
        <FormField htmlFor="at-section" label="Section" error={errors.section} required>
          <input id="at-section" type="text" placeholder="e.g. B" value={values.section} onChange={set('section')} aria-invalid={errors.section ? true : undefined} aria-describedby={errors.section ? 'at-section-error' : undefined} />
        </FormField>
        <div className="form-grid__full">
          <FormField htmlFor="at-teacherId" label="Teacher" error={errors.teacherId} hint={teachers.error ?? undefined} required>
            <select id="at-teacherId" value={values.teacherId} onChange={set('teacherId')} disabled={teachers.loading} aria-invalid={errors.teacherId ? true : undefined} aria-describedby={errors.teacherId ? 'at-teacherId-error' : undefined}>
              <option value="">{teachers.loading ? 'Loading teachers…' : 'Choose a teacher'}</option>
              {(teachers.data ?? []).map((t) => (
                <option key={t._id} value={t._id} disabled={alreadyAssigned.has(t._id)}>
                  {t.name} ({t.email}){alreadyAssigned.has(t._id) ? ' · already assigned' : ''}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <p className="form-grid__full form-hint">
          The teacher will see this class's students and can add courses to it. A new class is created by assigning a
          teacher or adding a course to it.
        </p>
      </form>
    </Modal>
  )
}

// ─── Remove assignment ───────────────────────────────────────────────────────

interface RemoveProps extends BaseProps {
  assignmentId: string
  teacherName: string
  classLabel: string
}

export const RemoveAssignmentModal = ({ assignmentId, teacherName, classLabel, onClose, onDone }: RemoveProps) => {
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const remove = async () => {
    setError(null)
    setSubmitting(true)
    try {
      await api.delete(`/classes/assignments/${assignmentId}`)
      onDone(`${teacherName} was removed from class ${classLabel}.`)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title={`Remove ${teacherName} from ${classLabel}?`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="button" className="btn-danger" onClick={remove} disabled={submitting}>
            {submitting ? 'Removing…' : 'Remove'}
          </button>
        </>
      }
    >
      {error && (
        <p className="banner banner--error" role="alert">
          {error}
        </p>
      )}
      <p>
        {teacherName} will no longer be able to add courses to {classLabel}. Courses they already teach there stay
        theirs, so they keep seeing those students.
      </p>
    </Modal>
  )
}
