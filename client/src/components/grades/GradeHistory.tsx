import { useState, type FormEvent } from 'react'
import api, { getErrorMessage } from '../../api/axios'
import { useFetch } from '../../hooks/useFetch'
import { EXAM_TYPES, type ExamType, type Grade, type Student, type User } from '../../types'
import { formatDate } from '../../utils/format'
import { gradePercent, letterFor } from '../../utils/grades'
import { buildQuery } from '../../utils/query'
import { refObject } from '../../utils/refs'
import { EXAM_LABEL, GRADE_TONE } from '../../utils/ui'
import Badge from '../ui/Badge'
import ConfirmModal from '../ui/ConfirmModal'
import FormField from '../ui/FormField'
import Modal from '../ui/Modal'
import Table, { type Column } from '../ui/Table'
import { useToast, type ToastAction } from '../../context/ToastContext'

interface GradeHistoryProps {
  courseId: string
  /** Empty string means every exam type. */
  examType: ExamType | ''
}

const PAGE_SIZE = 15

const studentOf = (g: Grade) => refObject<Student>(g.studentId)

const columns: Column<Grade>[] = [
  { key: 'rollNumber', header: 'Roll no.', secondary: true, render: (g) => studentOf(g)?.rollNumber ?? '—' },
  { key: 'student', header: 'Student', render: (g) => refObject<User>(studentOf(g)?.userId)?.name ?? '—' },
  { key: 'examType', header: 'Exam', render: (g) => EXAM_LABEL[g.examType] },
  { key: 'marks', header: 'Marks', align: 'right', render: (g) => `${g.marks} / ${g.maxMarks}` },
  { key: 'percent', header: '%', align: 'right', render: (g) => `${gradePercent(g)}%` },
  {
    key: 'letter',
    header: 'Grade',
    align: 'center',
    render: (g) => <Badge tone={GRADE_TONE[g.gradeLetter]}>{g.gradeLetter}</Badge>,
  },
  { key: 'createdAt', header: 'Date', secondary: true, render: (g) => formatDate(g.createdAt) },
  { key: 'remarks', header: 'Remarks', secondary: true },
]

const nameOf = (g: Grade) => refObject<User>(studentOf(g)?.userId)?.name ?? 'this student'

/** Grades already submitted for a course, newest first, with edit and delete for mistakes. */
const GradeHistory = ({ courseId, examType }: GradeHistoryProps) => {
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Grade | null>(null)
  const [deleting, setDeleting] = useState<Grade | null>(null)
  const { notify } = useToast()
  const { data, loading, error, pagination, refetch } = useFetch<Grade[]>(
    `/grades/course/${courseId}${buildQuery({ page, limit: PAGE_SIZE, examType })}`
  )

  const done = (message: string, action?: ToastAction) => {
    setEditing(null)
    setDeleting(null)
    notify(message, 'success', action)
    refetch()
  }

  /** Put a deleted grade back. It gets a new entry date; everything else is copied. */
  const restore = (g: Grade) => async () => {
    try {
      await api.post('/grades', {
        studentId: studentOf(g)?._id,
        courseId,
        examType: g.examType,
        marks: g.marks,
        maxMarks: g.maxMarks,
        ...(g.remarks ? { remarks: g.remarks } : {}),
      })
      notify(`'s grade was restored.`)
      refetch()
    } catch (err) {
      notify(getErrorMessage(err), 'error')
    }
  }

  const withActions: Column<Grade>[] = [
    ...columns,
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (g) => (
        <div className="row-actions">
          <button type="button" className="btn-secondary btn-sm" onClick={() => setEditing(g)} aria-label={`Edit ${EXAM_LABEL[g.examType]} grade for ${nameOf(g)}`}>
            Edit
          </button>
          <button type="button" className="btn-secondary btn-sm btn-danger-outline" onClick={() => setDeleting(g)} aria-label={`Delete ${EXAM_LABEL[g.examType]} grade for ${nameOf(g)}`}>
            Delete
          </button>
        </div>
      ),
    },
  ]

  return (
    <section className="stack" aria-label="Submitted grades">
      {error && (
        <p className="banner banner--error" role="alert">
          {error}
        </p>
      )}
      <Table
        caption="Submitted grades"
        columns={withActions}
        rows={data ?? []}
        getRowKey={(g) => g._id}
        loading={loading && !data}
        emptyMessage="No grades have been submitted for this selection yet"
        pagination={pagination}
        onPageChange={setPage}
      />

      {editing && <EditGradeModal grade={editing} studentName={nameOf(editing)} onClose={() => setEditing(null)} onDone={done} />}
      {deleting && (
        <ConfirmModal
          title="Delete this grade?"
          confirmLabel="Delete grade"
          busyLabel="Deleting…"
          danger
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await api.delete(`/grades/${deleting._id}`)
            done(`${nameOf(deleting)}'s ${EXAM_LABEL[deleting.examType].toLowerCase()} grade was deleted.`, {
              label: 'Undo',
              onClick: restore(deleting),
            })
          }}
        >
          <p>
            {nameOf(deleting)}: {EXAM_LABEL[deleting.examType]}, {deleting.marks} / {deleting.maxMarks} (
            {deleting.gradeLetter}), entered {formatDate(deleting.createdAt)}. You can undo this right after.
          </p>
        </ConfirmModal>
      )}
    </section>
  )
}

interface EditGradeProps {
  grade: Grade
  studentName: string
  onClose: () => void
  onDone: (message: string) => void
}

/** Correct a grade's exam type, marks or remarks. The server recomputes the letter. */
const EditGradeModal = ({ grade, studentName, onClose, onDone }: EditGradeProps) => {
  const [examType, setExamType] = useState<ExamType>(grade.examType)
  const [marks, setMarks] = useState(String(grade.marks))
  const [maxMarks, setMaxMarks] = useState(String(grade.maxMarks))
  const [remarks, setRemarks] = useState(grade.remarks ?? '')
  const [error, setError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const m = Number(marks)
  const max = Number(maxMarks)
  const valid = marks.trim() !== '' && maxMarks.trim() !== '' && Number.isFinite(m) && Number.isFinite(max) && max > 0 && m >= 0 && m <= max
  const preview = valid ? letterFor((m / max) * 100) : null

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitError(null)
    if (!valid) {
      setError(max > 0 ? `Marks must be a number from 0 to ${max}` : 'Maximum marks must be greater than 0')
      document.getElementById('eg-marks')?.focus()
      return
    }
    setError(null)

    const body: Record<string, unknown> = {}
    if (examType !== grade.examType) body.examType = examType
    if (m !== grade.marks) body.marks = m
    if (max !== grade.maxMarks) body.maxMarks = max
    if (remarks.trim() !== (grade.remarks ?? '')) body.remarks = remarks.trim()
    if (Object.keys(body).length === 0) {
      onClose()
      return
    }

    setSubmitting(true)
    try {
      await api.put(`/grades/${grade._id}`, body)
      onDone(`${studentName}'s grade was updated to ${m} / ${max} (${preview}).`)
    } catch (err) {
      setSubmitError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title={`Edit grade: ${studentName}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="edit-grade-form" className="btn-primary" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <form id="edit-grade-form" onSubmit={submit} noValidate className="form-grid">
        {submitError && (
          <div className="banner banner--error form-grid__full" role="alert">
            {submitError}
          </div>
        )}
        <div className="form-grid__full">
          <FormField htmlFor="eg-examType" label="Exam">
            <select id="eg-examType" value={examType} onChange={(e) => setExamType(e.target.value as ExamType)}>
              {EXAM_TYPES.map((t) => (
                <option key={t} value={t}>
                  {EXAM_LABEL[t]}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <FormField htmlFor="eg-marks" label="Marks" error={error ?? undefined} required>
          <input
            id="eg-marks"
            type="number"
            inputMode="decimal"
            step="any"
            min={0}
            value={marks}
            onChange={(e) => setMarks(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'eg-marks-error' : undefined}
          />
        </FormField>
        <FormField htmlFor="eg-maxMarks" label="Out of" required>
          <input id="eg-maxMarks" type="number" inputMode="decimal" step="any" min={1} value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} />
        </FormField>
        <p className="form-grid__full form-hint" aria-live="polite">
          {preview ? `New grade: ${preview} (was ${grade.gradeLetter})` : 'Enter valid marks to see the new grade.'}
        </p>
        <div className="form-grid__full">
          <FormField htmlFor="eg-remarks" label="Remarks">
            <textarea id="eg-remarks" rows={2} maxLength={500} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </FormField>
        </div>
      </form>
    </Modal>
  )
}

export default GradeHistory
