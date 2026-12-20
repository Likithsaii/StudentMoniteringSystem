import type { Attendance, AttendanceStatus } from '../types'

/** "2024-03-05" from a Date, in UTC (the server stores calendar days as UTC midnight). */
export const toIsoDate = (d: Date): string => d.toISOString().slice(0, 10)

/** Today's date in the user's own time zone as "YYYY-MM-DD". Used as the default for date pickers. */
export const todayLocalIso = (): string => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** First and last day of a month as "YYYY-MM-DD". `month` is 0-11. */
export const monthRange = (year: number, month: number): { from: string; to: string } => ({
  from: toIsoDate(new Date(Date.UTC(year, month, 1))),
  to: toIsoDate(new Date(Date.UTC(year, month + 1, 0))),
})

/**
 * Day numbers for a month laid out Monday-first, padded with nulls so the length is a multiple of 7.
 * Example: March 2024 starts on a Friday, so the grid begins with four nulls.
 */
export const buildMonthGrid = (year: number, month: number): (number | null)[] => {
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const leading = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7 // Monday = 0
  const cells: (number | null)[] = [...Array<null>(leading).fill(null)]
  for (let day = 1; day <= daysInMonth; day++) cells.push(day)
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

const SEVERITY: Record<AttendanceStatus, number> = { absent: 3, late: 2, present: 1 }

/** One colour per day even when several courses were recorded: the worst status wins. */
export const dayStatus = (statuses: readonly AttendanceStatus[]): AttendanceStatus | null =>
  statuses.reduce<AttendanceStatus | null>(
    (worst, s) => (worst === null || SEVERITY[s] > SEVERITY[worst] ? s : worst),
    null
  )

/** Records grouped by their "YYYY-MM-DD" day. */
export const groupByDay = (records: readonly Attendance[]): Map<string, Attendance[]> => {
  const byDay = new Map<string, Attendance[]>()
  for (const r of records) {
    const key = r.date.slice(0, 10)
    byDay.set(key, [...(byDay.get(key) ?? []), r])
  }
  return byDay
}
