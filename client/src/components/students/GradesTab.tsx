import { useFetch } from '../../hooks/useFetch'
import type { Grade, StudentGrades } from '../../types'
import { formatDate } from '../../utils/format'
import { gradePercent, groupGradesByCourse, letterFor, type CourseGradeGroup } from '../../utils/grades'
import { buildQuery } from '../../utils/query'
import { EXAM_LABEL, GRADE_TONE } from '../../utils/ui'
import Badge from '../ui/Badge'
import { SkeletonTable } from '../ui/Skeleton'
import Table, { type Column } from '../ui/Table'

const columns: Column<Grade>[] = [
  { key: 'examType', header: 'Exam', render: (g) => EXAM_LABEL[g.examType] },
  { key: 'marks', header: 'Marks', align: 'right', render: (g) => `${g.marks} / ${g.maxMarks}` },
  { key: 'percent', header: '%', align: 'right', render: (g) => `${gradePercent(g)}%` },
  { key: 'letter', header: 'Grade', align: 'center', render: (g) => <Badge tone={GRADE_TONE[g.gradeLetter]}>{g.gradeLetter}</Badge> },
  { key: 'createdAt', header: 'Date', render: (g) => formatDate(g.createdAt) },
  { key: 'remarks', header: 'Remarks', secondary: true },
]

interface GradesViewProps {
  groups: readonly CourseGradeGroup[]
  /** Overall average percentage, or null when there are no grades. */
  overall: number | null
}

/** Presentational: one table per course, with the overall average on top. */
export const GradesView = ({ groups, overall }: GradesViewProps) => {
  if (groups.length === 0) {
    return <p className="empty-note">No grades have been entered for this student yet.</p>
  }

  return (
    <div className="stack">
      {overall !== null && (
        <div className="overall">
          <span className="overall__label">Overall average</span>
          <Badge tone={GRADE_TONE[letterFor(overall)]}>
            {overall}% · {letterFor(overall)}
          </Badge>
        </div>
      )}

      {groups.map((group) => (
        <section key={group.courseId} className="grade-group" aria-label={group.name}>
          <header className="grade-group__header">
            <h3 className="grade-group__title">
              {group.name} {group.code && <span className="grade-group__code">{group.code}</span>}
            </h3>
            <Badge tone={GRADE_TONE[letterFor(group.average)]}>Average {group.average}%</Badge>
          </header>
          <Table
            caption={`${group.name} grades`}
            columns={columns}
            rows={group.grades}
            getRowKey={(g) => g._id}
          />
        </section>
      ))}
    </div>
  )
}

const GradesTab = ({ studentId }: { studentId: string }) => {
  const { data, loading, error, pagination } = useFetch<StudentGrades>(
    `/grades/student/${studentId}${buildQuery({ limit: 100 })}`
  )

  if (loading && !data) return <SkeletonTable rows={4} columns={6} label="Loading grades" />
  if (error) {
    return (
      <p className="banner banner--error" role="alert">
        {error}
      </p>
    )
  }

  return (
    <>
      <GradesView groups={groupGradesByCourse(data?.grades ?? [])} overall={data?.summary?.average ?? null} />
      {pagination && pagination.total > pagination.limit && (
        <p className="empty-note">Showing the latest {pagination.limit} of {pagination.total} grades.</p>
      )}
    </>
  )
}

export default GradesTab
