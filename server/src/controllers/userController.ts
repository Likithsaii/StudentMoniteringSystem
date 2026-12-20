import { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import { ClassAssignment, classPairSchema, type ClassPair } from '../models/ClassAssignment'
import { Student, createStudentSchema } from '../models/Student'
import { APPROVED_FILTER, USER_STATUSES, User } from '../models/User'
import { Filter } from '../services/accessScope'
import { ROLES } from '../types'
import { AppError } from '../utils/AppError'
import { getUser, parseId } from '../utils/http'
import { boolString, buildPagination, paginationQuery } from '../utils/query'
import { escapeRegex } from '../utils/regex'
import { objectIdSchema } from '../utils/zod'
import { assertActiveParent } from './studentController'

const listQuery = paginationQuery.extend({
  role: z.enum(ROLES).optional(),
  isActive: boolString.optional(),
  search: z.string().trim().min(1).max(100).optional(),
  /** Defaults to approved, so pickers (e.g. "choose a parent") never offer pending accounts. */
  status: z.enum(USER_STATUSES).optional(),
})

/** Admin-only directory of accounts. Also serves the approvals queue (`?status=pending`). */
export const listUsers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const q = listQuery.parse(req.query)
    const status = q.status ?? 'approved'

    const where: Filter = {
      isActive: q.isActive ?? true,
      ...(status === 'approved' ? APPROVED_FILTER : { status }),
    }
    if (q.role) where.role = q.role
    if (q.search) {
      const pattern = new RegExp(escapeRegex(q.search), 'i')
      where.$or = [{ name: pattern }, { email: pattern }]
    }

    const [users, total] = await Promise.all([
      User.find(where)
        // The approvals queue is first come, first served; directories are alphabetical
        .sort(status === 'pending' ? { createdAt: 1 } : { name: 1 })
        .skip((q.page - 1) * q.limit)
        .limit(q.limit),
      User.countDocuments(where),
    ])

    res.json({ success: true, data: users, pagination: buildPagination(total, q.page, q.limit) })
  } catch (err) {
    next(err)
  }
}

/** A student can only use the app with a profile, so approving one requires the profile details. */
const approveStudentSchema = createStudentSchema.omit({ userId: true, isActive: true })

/** A teacher can optionally be assigned to classes while being approved. */
const approveTeacherSchema = z.object({
  classes: z.array(classPairSchema).max(30).default([]),
})

/** A parent can optionally be linked to their children while being approved. */
const approveParentSchema = z.object({
  studentIds: z.array(objectIdSchema).max(50).default([]),
})

/**
 * Approves a pending signup. For a student this also creates their Student profile, for a parent
 * it links the chosen children. The profile is created before the status changes, so if it fails
 * (for example a duplicate roll number) the request simply stays pending and can be retried.
 */
export const approveUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const admin = getUser(req)
    const id = parseId(req.params.id, 'user id')

    const user = await User.findById(id)
    if (!user) throw new AppError('User not found', 404, 'NOT_FOUND')
    if (user.status !== 'pending') {
      throw new AppError(`This request has already been ${user.status}`, 409, 'ALREADY_REVIEWED')
    }

    let childIds: string[] = []
    let classes: ClassPair[] = []
    if (user.role === 'student') {
      const profile = approveStudentSchema.parse(req.body ?? {})
      if (profile.parentId) await assertActiveParent(profile.parentId)
      // Clear message for the common case; the unique index still catches a simultaneous duplicate
      if (await Student.exists({ rollNumber: profile.rollNumber })) {
        throw new AppError(`Roll number ${profile.rollNumber} is already in use`, 409, 'ROLL_NUMBER_TAKEN')
      }
      // The unique index on Student.userId also stops two admins creating two profiles at once
      await Student.create({ ...profile, userId: user._id })
    } else if (user.role === 'teacher') {
      const seen = new Set<string>()
      classes = approveTeacherSchema.parse(req.body ?? {}).classes.filter((c) => {
        const key = `${c.class}|${c.section}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
    } else if (user.role === 'parent') {
      childIds = [...new Set(approveParentSchema.parse(req.body ?? {}).studentIds)]
      if (childIds.length > 0) {
        const found = await Student.countDocuments({ _id: { $in: childIds }, isActive: true })
        if (found !== childIds.length) {
          throw new AppError('One or more selected students do not exist', 422, 'INVALID_STUDENT')
        }
      }
    }

    // Conditional on still being pending, so a concurrent reject cannot be silently overwritten
    const approved = await User.findOneAndUpdate(
      { _id: user._id, status: 'pending' },
      { status: 'approved', reviewedAt: new Date(), reviewedBy: admin.userId },
      { returnDocument: 'after' }
    )
    if (!approved) throw new AppError('This request was reviewed by someone else', 409, 'ALREADY_REVIEWED')

    if (childIds.length > 0) await Student.updateMany({ _id: { $in: childIds } }, { parentId: user._id })
    if (classes.length > 0) {
      await ClassAssignment.insertMany(classes.map((c) => ({ ...c, teacherId: user._id, assignedBy: admin.userId })))
    }

    res.json({ success: true, message: `${approved.name} was approved`, data: { user: approved } })
  } catch (err) {
    next(err)
  }
}

export const rejectUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const admin = getUser(req)
    const id = parseId(req.params.id, 'user id')

    const rejected = await User.findOneAndUpdate(
      { _id: id, status: 'pending' },
      { status: 'rejected', reviewedAt: new Date(), reviewedBy: admin.userId },
      { returnDocument: 'after' }
    )
    if (!rejected) {
      const exists = await User.findById(id).select('status')
      if (!exists) throw new AppError('User not found', 404, 'NOT_FOUND')
      throw new AppError(`This request has already been ${exists.status}`, 409, 'ALREADY_REVIEWED')
    }

    res.json({ success: true, message: `${rejected.name}'s request was rejected`, data: { user: rejected } })
  } catch (err) {
    next(err)
  }
}
