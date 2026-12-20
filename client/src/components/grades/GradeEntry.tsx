import { useState } from 'react'
import api, { getErrorMessage } from '../../api/axios'
import { useFetch } from '../../hooks/useFetch'
import type { ExamType, Student, User } from '../../types'
import { letterFor } from '../../utils/grades'
import { refObject } from '../../utils/refs'
import { EXAM_LABEL, GRADE_TONE } from '../../utils/ui'
import Badge from '../ui/Badge'
import { SkeletonTable } from '../ui/Skeleton'
import Table, { type Column } from '../ui/Table'

interface GradeEntryProps {
  courseId: string
  examType: ExamType
}

type Message = { kind: 'success' | 'error'; text: string }

/** Parses a marks field. Returns null when it is not a valid number in [0, max]. */
const parseMarks = (raw: string, max: number): number | null => {
  const n = Number(raw)
  return raw.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= max ? n : null
}

/**
 * One row per student in the course. Submitting sends one POST /grades per filled-in row.
 * Rows that save are locked and cleared, so pressing Submit again only retries the ones that failed.
 * The parent keys this component by course and exam type, so its state resets when either changes.
 */
const GradeEntry = ({ courseId, examType }: GradeEntryProps) => {
  const roster = useFetch<Student[]>(`/courses/${courseId}/students?limit=100`)

  const [maxMarks, setMaxMarks] = useState('100')
  const [marks, setMarks] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set())
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<Message | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const max = Number(maxMarks)
  const maxValid = Number.isFinite(max) && max > 0

  const submit = async () => {
    setMessage(null)
    const students = roster.data ?? []

    if (!maxValid) {
      setMessage({ kind: 'error', text: 'Maximum marks must be greater than 0.' })
      return
    }

    const entries = students.filter((s) => !saved.has(s._id) && (marks[s._id] ?? '').trim() !== '')
    if (entries.length === 0) {
      setMessage({ kind: 'error', text: 'Enter marks for at least one student.' })
      return
    }

    // Check every row first so the teacher fixes all mistakes at once
    const invalid: Record<string, string> = {}
    for (const s of entries) {
      if (parseMarks(marks[s._id], max) === null) invalid[s._id] = `Enter a number from 0 to ${max}`
    }
    setRowErrors(invalid)
    if (Object.keys(invalid).length > 0) {
      setMessage({ kind: 'error', text: 'Some marks are not valid. Fix the highlighted rows.' })
      return
    }

    setSubmitting(true)
    const results = await Promise.allSettled(
      entries.map((s) =>
        api.post('/grades', {
          studentId: s._id,
          courseId,
          examType,
          marks: parseMarks(marks[s._id], max),
          maxMarks: max,
        })
      )
    )

    const nextSaved = new Set(saved)
    const nextMarks = { ...marks }
    const failures: Record<string, string> = {}
    results.forEach((result, i) => {
      const id = entries[i]._id
      if (result.status === 'fulfilled') {
        nextSaved.add(id)
        delete nextMarks[id]
      } else {
        failures[id] = getErrorMessage(result.reason)
      }
    })

    setSaved(nextSaved)
    setMarks(nextMarks)
    setRowErrors(failures)
    const okCount = results.length - Object.keys(failures).length
    const failCount = Object.keys(failures).length
    setMessage(
      failCount === 0
        ? { kind: 'success', text: `${okCount} grade${okCount === 1 ? '' : 's'} saved.` }
        : { kind: 'error', text: `${okCount} saved, ${failCount} failed. Fix the highlighted rows and submit again.` }
    )
    setSubmitting(false)
  }

  const columns: Column<Student>[] = [
    { key: 'rollNumber', header: 'Roll no.' },
    { key: 'name', header: 'Student', render: (s) => refObject<User>(s.userId)?.name ?? '—' },
    {
      key: 'marks',
      header: `Marks (out of ${maxValid ? max : '?'})`,
      render: (s) => {
        const name = refObject<User>(s.userId)?.name ?? s.rollNumber
        const error = rowErrors[s._id]
        const parsed = maxValid ? parseMarks(marks[s._id] ?? '', max) : null
        return (
          <div className="marks-cell">
            <input
              type="number"
              inputMode="decimal"
              min={0}
              max={maxValid ? max : undefined}
              step="any"
              className="marks-input"
              aria-label={`Marks for ${name}`}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `marks-error-${s._id}` : undefined}
              value={marks[s._id] ?? ''}
              disabled={saved.has(s._id) || submitting}
              onChange={(e) => {
                setMarks((m) => ({ ...m, [s._id]: e.target.value }))
                if (error) setRowErrors((r) => ({ ...r, [s._id]: '' }))
              }}
            />
            {parsed !== null && <Badge tone={GRADE_TONE[letterFor((parsed / max) * 100)]}>{letterFor((parsed / max) * 100)}</Badge>}
            {saved.has(s._id) && <Badge tone="success">Saved</Badge>}
            {error && (
              <span id={`marks-error-${s._id}`} className="form-error">
                {error}
              </span>
            )}
          </div>
        )
      },
    },
  ]

  if (roster.loading && !roster.data) return <SkeletonTable rows={6} columns={3} label="Loading students" />
  if (roster.error) {
    return (
      <p className="banner banner--error" role="alert">
        {roster.error}
      </p>
    )
  }

  return (
    <section className="stack" aria-label="Enter grades">
      <div className="toolbar">
        <div className="toolbar__filter">
          <label htmlFor="max-marks">Maximum marks</label>
          <input
            id="max-marks"
            type="number"
            min={1}
            step="any"
            value={maxMarks}
            aria-invalid={!maxValid ? true : undefined}
            onChange={(e) => setMaxMarks(e.target.value)}
          />
        </div>
        <p className="toolbar__note">
          {EXAM_LABEL[examType]} · each submission adds a new grade record. Leave a row empty to skip it.
        </p>
      </div>

      <Table
        caption="Grade entry"
        columns={columns}
        rows={roster.data ?? []}
        getRowKey={(s) => s._id}
        emptyMessage="No students are enrolled in this course's class"
      />

      {message && (
        <p className={`banner banner--${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>
          {message.text}
        </p>
      )}

      <div className="form-actions">
        <button
          type="button"
          className="btn-primary"
          onClick={submit}
          disabled={submitting || (roster.data?.length ?? 0) === 0}
        >
          {submitting ? 'Saving…' : 'Submit grades'}
        </button>
      </div>
    </section>
  )
}

export default GradeEntry
