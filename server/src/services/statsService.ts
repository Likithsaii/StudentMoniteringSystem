import { Types } from 'mongoose'
import { Attendance } from '../models/Attendance'
import { Grade } from '../models/Grade'
import { Filter } from './accessScope'

/** Below this attendance percentage a student is flagged. */
export const ATTENDANCE_THRESHOLD = 75
/** Below this average grade percentage a student is flagged. */
export const GRADE_THRESHOLD = 40

export interface AttendanceStats {
  total: number
  present: number
  late: number
  absent: number
  /** (present + late) / total, rounded to one decimal. Late counts as attended. */
  percentage: number
}

export interface GradeStats {
  count: number
  /** Mean of marks/maxMarks across the matching grades, as a percentage. */
  average: number
}

const round1 = (n: number): number => Math.round(n * 10) / 10

const countStatus = (status: string) => ({ $sum: { $cond: [{ $eq: ['$status', status] }, 1, 0] } })

/** Attendance totals per student. The match filter must use ObjectIds: aggregate does not cast. */
export const attendanceByStudent = async (match: Filter): Promise<Map<string, AttendanceStats>> => {
  const rows = await Attendance.aggregate<{
    _id: Types.ObjectId
    total: number
    present: number
    late: number
    absent: number
  }>([
    { $match: match },
    {
      $group: {
        _id: '$studentId',
        total: { $sum: 1 },
        present: countStatus('present'),
        late: countStatus('late'),
        absent: countStatus('absent'),
      },
    },
  ])

  return new Map(
    rows.map((r) => [
      r._id.toString(),
      {
        total: r.total,
        present: r.present,
        late: r.late,
        absent: r.absent,
        percentage: round1(((r.present + r.late) / r.total) * 100),
      },
    ])
  )
}

/** Average grade percentage per student. The match filter must use ObjectIds. */
export const gradesByStudent = async (match: Filter): Promise<Map<string, GradeStats>> => {
  const rows = await Grade.aggregate<{ _id: Types.ObjectId; count: number; average: number }>([
    { $match: match },
    {
      $group: {
        _id: '$studentId',
        count: { $sum: 1 },
        average: { $avg: { $multiply: [{ $divide: ['$marks', '$maxMarks'] }, 100] } },
      },
    },
  ])
  return new Map(rows.map((r) => [r._id.toString(), { count: r.count, average: round1(r.average) }]))
}

/** Builds the `date` clause for an optional from/to range. */
export const dateRangeFilter = (from?: Date, to?: Date): Filter => {
  if (!from && !to) return {}
  return { date: { ...(from && { $gte: from }), ...(to && { $lte: to }) } }
}
