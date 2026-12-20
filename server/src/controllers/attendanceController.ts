import { NextFunction, Request, Response } from 'express'
import { Types } from 'mongoose'
import { z } from 'zod'
import { Attendance, toUtcDay } from '../models/Attendance'
import type { BulkAttendanceInput } from '../models/Attendance'
import { Student } from '../models/Student'
import {
  Filter,
  enrolledFilter,
  findAccessibleStudent,
  loadCourseForUser,
  studentName,
} from '../services/accessScope'
import {
  ATTENDANCE_THRESHOLD,
  attendanceByStudent,
  dateRangeFilter,
} from '../services/statsService'
import { AppError } from '../utils/AppError'
import { getUser, parseId } from '../utils/http'
import {
  RANGE_ERROR,
  buildPagination,
  dateRangeShape,
  isValidRange,
  paginationQuery,
} from '../utils/query'
import { objectIdSchema } from '../utils/zod'

const historyQuery = paginationQuery
  .extend({
    ...dateRangeShape,
    courseId: objectIdSchema.optional(),
    // Higher cap than other lists: the calendar loads a whole month (31 days x several courses) at once
    limit: z.coerce.number().int().min(1).max(366).default(50),
  })
  .refine(isValidRange, RANGE_ERROR)

const statsQuery = z.object(dateRangeShape).refine(isValidRange, RANGE_ERROR)

/** Marks (or corrects) a whole class register. Re-sending the same day updates the records. */
export const markAttendance = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const { courseId, date, records } = req.body as BulkAttendanceInput

    const course = await loadCourseForUser(courseId, user)

    // Every student must belong to this course's class and section
    const enrolledIds = new Set(
      (
        await Student.find({
          ...enrolledFilter(course),
          _id: { $in: records.map((r) => r.studentId) },
        }).select('_id')
      ).map((s) => s._id.toString())
    )
    const notEnrolled = records.map((r) => r.studentId).filter((id) => !enrolledIds.has(id))
    if (notEnrolled.length > 0) {
      throw new AppError(
        `Students not enrolled in this course: ${notEnrolled.join(', ')}`,
        422,
        'NOT_ENROLLED'
      )
    }

    const day = toUtcDay(date)
    const markedBy = new Types.ObjectId(user.userId)

    // bulkWrite skips model hooks, so the date is normalised above. The upsert on the unique
    // (studentId, courseId, date) key is what makes re-marking idempotent.
    const result = await Attendance.bulkWrite(
      records.map((r) => ({
        updateOne: {
          filter: { studentId: new Types.ObjectId(r.studentId), courseId: course._id, date: day },
          update: {
            $set: { status: r.status, markedBy, ...(r.remarks !== undefined && { remarks: r.remarks }) },
            ...(r.remarks === undefined && { $unset: { remarks: '' as const } }),
          },
          upsert: true,
        },
      }))
    )

    res.json({
      success: true,
      data: {
        courseId,
        date: day,
        total: records.length,
        created: result.upsertedCount,
        updated: result.matchedCount,
      },
    })
  } catch (err) {
    next(err)
  }
}

export const getStudentAttendance = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = getUser(req)
    const student = await findAccessibleStudent(user, parseId(req.params.studentId, 'student id'))
    const q = historyQuery.parse(req.query)

    const match: Filter = { studentId: student._id, ...dateRangeFilter(q.from, q.to) }
    if (q.courseId) match.courseId = new Types.ObjectId(q.courseId)

    const [records, total, summary] = await Promise.all([
      Attendance.find(match)
        .populate('courseId', 'name code')
        .sort({ date: -1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit),
      Attendance.countDocuments(match),
      attendanceByStudent(match),
    ])

    res.json({
      success: true,
      data: { records, summary: summary.get(student._id.toString()) ?? null },
      pagination: buildPagination(total, q.page, q.limit),
    })
  } catch (err) {
    next(err)
  }
}

const dayQuery = z.object({ date: z.coerce.date() })

/** What has already been recorded for a course on one day, so the register can be pre-filled. */
export const getCourseAttendanceForDate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const course = await loadCourseForUser(parseId(req.params.courseId, 'course id'), getUser(req))
    const day = toUtcDay(dayQuery.parse(req.query).date)

    const records = await Attendance.find({ courseId: course._id, date: day }).select('studentId status remarks')
    res.json({ success: true, data: { date: day, records } })
  } catch (err) {
    next(err)
  }
}

/** Attendance percentage for every student enrolled in a course. Students with no records get null. */
export const getCourseAttendanceStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const course = await loadCourseForUser(parseId(req.params.courseId, 'course id'), getUser(req))
    const q = statsQuery.parse(req.query)

    const [students, stats] = await Promise.all([
      Student.find(enrolledFilter(course)).populate('userId', 'name').sort({ rollNumber: 1 }),
      attendanceByStudent({ courseId: course._id, ...dateRangeFilter(q.from, q.to) }),
    ])

    const rows = students.map((s) => {
      const st = stats.get(s._id.toString())
      return {
        studentId: s._id,
        rollNumber: s.rollNumber,
        name: studentName(s),
        total: st?.total ?? 0,
        present: st?.present ?? 0,
        late: st?.late ?? 0,
        absent: st?.absent ?? 0,
        percentage: st?.percentage ?? null,
        belowThreshold: st ? st.percentage < ATTENDANCE_THRESHOLD : false,
      }
    })

    res.json({
      success: true,
      data: {
        course: { id: course._id, name: course.name, code: course.code },
        threshold: ATTENDANCE_THRESHOLD,
        students: rows,
      },
    })
  } catch (err) {
    next(err)
  }
}
