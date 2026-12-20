import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import { requireRole } from '../middleware/rbac.middleware'
import { validate } from '../middleware/validate.middleware'
import * as students from '../controllers/student.controller'
import { createStudentSchema, updateStudentSchema } from '../schemas/student.schema'
import { Role } from '../types'

const router = Router()

router.use(authenticate)

router.get(
  '/',
  requireRole(Role.ADMIN, Role.TEACHER),
  students.listStudents
)
router.post(
  '/',
  requireRole(Role.ADMIN),
  validate(createStudentSchema),
  students.createStudent
)
router.get(
  '/:id',
  requireRole(Role.ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT),
  students.getStudent
)
router.put(
  '/:id',
  requireRole(Role.ADMIN),
  validate(updateStudentSchema),
  students.updateStudent
)
router.delete('/:id', requireRole(Role.ADMIN), students.deleteStudent)

// Nested resource routes
router.get(
  '/:id/attendance',
  requireRole(Role.ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT),
  students.getStudentAttendance
)
router.get(
  '/:id/grades',
  requireRole(Role.ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT),
  students.getStudentGrades
)

export default router
