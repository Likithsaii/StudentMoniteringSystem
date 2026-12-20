import { Request, Response } from 'express'
import { User } from '../models/User.model'
import { sendSuccess, AppError } from '../utils/response.utils'
import { PaginationMeta } from '../types'

export const listUsers = async (req: Request, res: Response): Promise<void> => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1)
  const limit = Math.min(100, parseInt(req.query.limit as string) || 10)
  const skip = (page - 1) * limit
  const role = req.query.role as string | undefined

  const filter: Record<string, string> = {}
  if (role) filter['role'] = role

  const [users, total] = await Promise.all([
    User.find(filter).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ])

  const pagination: PaginationMeta = {
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
  }

  sendSuccess(res, users, undefined, 200, pagination)
}

export const getUser = async (req: Request, res: Response): Promise<void> => {
  const user = await User.findById(req.params.id)
  if (!user) throw new AppError('User not found', 404)
  sendSuccess(res, user)
}

export const updateUser = async (req: Request, res: Response): Promise<void> => {
  const { firstName, lastName, phone } = req.body as {
    firstName?: string
    lastName?: string
    phone?: string
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { firstName, lastName, phone },
    { new: true, runValidators: true }
  )
  if (!user) throw new AppError('User not found', 404)

  sendSuccess(res, user, 'User updated')
}

export const deleteUser = async (req: Request, res: Response): Promise<void> => {
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  )
  if (!user) throw new AppError('User not found', 404)
  sendSuccess(res, null, 'User deactivated')
}

export const updateUserStatus = async (req: Request, res: Response): Promise<void> => {
  const { isActive } = req.body as { isActive: boolean }

  // Bypass the soft-delete pre-find filter to find inactive users too
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { isActive },
    { new: true }
  )
  if (!user) throw new AppError('User not found', 404)

  sendSuccess(res, user, `User ${isActive ? 'activated' : 'deactivated'}`)
}
