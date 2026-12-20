import { Request, Response } from 'express'
import { Announcement } from '../models/Announcement.model'
import { sendSuccess, AppError } from '../utils/response.utils'
import { Role } from '../types'

export const listAnnouncements = async (req: Request, res: Response): Promise<void> => {
  const { role } = req.user!
  const now = new Date()

  const announcements = await Announcement.find({
    isActive: true,
    targetRoles: role,
    publishedAt: { $lte: now },
    $or: [{ expiresAt: { $gt: now } }, { expiresAt: { $exists: false } }],
  })
    .sort({ publishedAt: -1 })
    .populate('author', 'firstName lastName role')
    .lean()

  sendSuccess(res, announcements)
}

export const createAnnouncement = async (req: Request, res: Response): Promise<void> => {
  const announcement = await Announcement.create({
    ...req.body,
    author: req.user!.userId,
  })
  sendSuccess(res, announcement, 'Announcement published', 201)
}

export const updateAnnouncement = async (req: Request, res: Response): Promise<void> => {
  const announcement = await Announcement.findById(req.params.id)
  if (!announcement) throw new AppError('Announcement not found', 404)

  // Only admin or the original author can edit
  const { userId, role } = req.user!
  if (role !== Role.ADMIN && String(announcement.author) !== userId) {
    throw new AppError('Not authorised to edit this announcement', 403)
  }

  Object.assign(announcement, req.body)
  await announcement.save()
  sendSuccess(res, announcement, 'Announcement updated')
}

export const deleteAnnouncement = async (req: Request, res: Response): Promise<void> => {
  const announcement = await Announcement.findById(req.params.id)
  if (!announcement) throw new AppError('Announcement not found', 404)

  const { userId, role } = req.user!
  if (role !== Role.ADMIN && String(announcement.author) !== userId) {
    throw new AppError('Not authorised to delete this announcement', 403)
  }

  announcement.isActive = false
  await announcement.save()
  sendSuccess(res, null, 'Announcement archived')
}
