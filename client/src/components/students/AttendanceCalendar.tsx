import { useState } from 'react'
import { useFetch } from '../../hooks/useFetch'
import type { Attendance, AttendanceHistory, Course } from '../../types'
import { buildMonthGrid, dayStatus, groupByDay, monthRange } from '../../utils/calendar'
import { buildQuery } from '../../utils/query'
import { refObject } from '../../utils/refs'
import { Skeleton, SkeletonGroup } from '../ui/Skeleton'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const pad = (n: number) => String(n).padStart(2, '0')

interface CalendarViewProps {
  year: number
  /** 0-11 */
  month: number
  records: readonly Attendance[]
  loading?: boolean
  onPrev: () => void
  onNext: () => void
  nextDisabled?: boolean
}

/** Presentational month grid. Each day is coloured by the worst status recorded that day. */
export const AttendanceCalendarView = ({
  year,
  month,
  records,
  loading = false,
  onPrev,
  onNext,
  nextDisabled = false,
}: CalendarViewProps) => {
  const cells = buildMonthGrid(year, month)
  const byDay = groupByDay(records)
  const title = new Date(Date.UTC(year, month, 1)).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

  return (
    <section className="calendar" aria-label={`Attendance calendar for ${title}`}>
      <header className="calendar__header">
        <button type="button" className="btn-secondary" onClick={onPrev} aria-label="Previous month">
          ‹
        </button>
        <h3 className="calendar__title" aria-live="polite">
          {title}
        </h3>
        <button type="button" className="btn-secondary" onClick={onNext} disabled={nextDisabled} aria-label="Next month">
          ›
        </button>
      </header>

      <div className="calendar__weekdays" aria-hidden="true">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>

      <ol className={`calendar__grid${loading ? ' is-loading' : ''}`}>
        {cells.map((day, i) => {
          if (day === null) return <li key={`blank-${i}`} className="cal-day cal-day--blank" aria-hidden="true" />

          const dayRecords = byDay.get(`${year}-${pad(month + 1)}-${pad(day)}`) ?? []
          const status = dayStatus(dayRecords.map((r) => r.status))
          const detail = dayRecords
            .map((r) => `${refObject<Course>(r.courseId)?.name ?? 'Class'} ${r.status}`)
            .join(', ')

          return (
            <li
              key={day}
              className={`cal-day${status ? ` cal-day--${status}` : ''}`}
              title={detail || undefined}
              aria-label={`${day} ${title}: ${detail || 'no class recorded'}`}
            >
              <span aria-hidden="true">{day}</span>
            </li>
          )
        })}
      </ol>

      <ul className="calendar__legend" aria-label="Legend">
        <li><span className="legend-dot legend-dot--present" /> Present</li>
        <li><span className="legend-dot legend-dot--late" /> Late</li>
        <li><span className="legend-dot legend-dot--absent" /> Absent</li>
        <li><span className="legend-dot" /> No class</li>
      </ul>
    </section>
  )
}

/** Fetches one month of a student's attendance at a time. */
const AttendanceCalendar = ({ studentId }: { studentId: string }) => {
  const now = new Date()
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() })

  const { from, to } = monthRange(cursor.year, cursor.month)
  const { data, loading, error } = useFetch<AttendanceHistory>(
    `/attendance/student/${studentId}${buildQuery({ from, to, limit: 366 })}`
  )

  const step = (delta: number) =>
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })

  const isCurrentMonth = cursor.year === now.getFullYear() && cursor.month === now.getMonth()

  return (
    <div>
      {error && (
        <p className="banner banner--error" role="alert">
          {error}
        </p>
      )}
      {loading && !data ? (
        <SkeletonGroup label="Loading calendar">
          <div className="calendar" aria-hidden="true">
            <Skeleton width="30%" height="1.25rem" />
            <div className="calendar__grid skeleton--mt">
              {Array.from({ length: 35 }, (_, i) => (
                <Skeleton key={i} height="2.25rem" />
              ))}
            </div>
          </div>
        </SkeletonGroup>
      ) : (
        <AttendanceCalendarView
          year={cursor.year}
          month={cursor.month}
          records={data?.records ?? []}
          loading={loading}
          onPrev={() => step(-1)}
          onNext={() => step(1)}
          nextDisabled={isCurrentMonth}
        />
      )}
    </div>
  )
}

export default AttendanceCalendar
