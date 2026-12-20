import { Link } from 'react-router-dom'
import { useState } from 'react'
import GradeEntry from '../components/grades/GradeEntry'
import GradeHistory from '../components/grades/GradeHistory'
import SegmentedControl, { type SegmentOption } from '../components/ui/SegmentedControl'
import { useFetch } from '../hooks/useFetch'
import { EXAM_TYPES, type Course, type ExamType } from '../types'
import { EXAM_LABEL } from '../utils/ui'
import '../styles/pages.css'

type Mode = 'enter' | 'view'

const MODE_OPTIONS: readonly SegmentOption<Mode>[] = [
  { value: 'enter', label: 'Enter grades' },
  { value: 'view', label: 'View submitted' },
]

const GradesPage = () => {
  const [courseId, setCourseId] = useState('')
  // '' = all exam types, which only makes sense when viewing
  const [examType, setExamType] = useState<ExamType | ''>('midterm')
  const [mode, setMode] = useState<Mode>('enter')

  const courses = useFetch<Course[]>('/courses?limit=100')

  const changeMode = (next: Mode) => {
    setMode(next)
    if (next === 'enter' && examType === '') setExamType('midterm')
  }

  return (
    <div className="page">
      <header className="page__header">
        <h1 className="page__title">Grades</h1>
        <SegmentedControl name="grades-mode" ariaLabel="Mode" options={MODE_OPTIONS} value={mode} onChange={changeMode} />
      </header>

      <div className="toolbar">
        <div className="toolbar__filter toolbar__filter--grow">
          <label htmlFor="grade-course">Course</label>
          <select
            id="grade-course"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            disabled={courses.loading}
          >
            <option value="">{courses.loading ? 'Loading courses…' : 'Select a course'}</option>
            {(courses.data ?? []).map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} ({c.code}) · Class {c.class}-{c.section}
              </option>
            ))}
          </select>
        </div>

        <div className="toolbar__filter">
          <label htmlFor="grade-exam">Exam type</label>
          <select id="grade-exam" value={examType} onChange={(e) => setExamType(e.target.value as ExamType | '')}>
            {mode === 'view' && <option value="">All exam types</option>}
            {EXAM_TYPES.map((t) => (
              <option key={t} value={t}>
                {EXAM_LABEL[t]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {courses.error && (
        <p className="banner banner--error" role="alert">
          {courses.error}
        </p>
      )}
      {!courses.loading && courses.data?.length === 0 && (
        <p className="empty-note">
          You have no courses yet. Add one on the <Link to="/classes">Classes</Link> page (for a class you are assigned to).
        </p>
      )}

      {!courseId && courses.data && courses.data.length > 0 && (
        <p className="empty-note">Choose a course to {mode === 'enter' ? 'enter' : 'view'} grades.</p>
      )}

      {courseId && mode === 'enter' && examType !== '' && (
        // Keyed so typed marks never carry over to a different course or exam
        <GradeEntry key={`${courseId}:${examType}`} courseId={courseId} examType={examType} />
      )}
      {courseId && mode === 'view' && <GradeHistory key={`${courseId}:${examType}`} courseId={courseId} examType={examType} />}
    </div>
  )
}

export default GradesPage
