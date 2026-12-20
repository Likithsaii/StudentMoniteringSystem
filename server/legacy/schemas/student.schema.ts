import { z } from 'zod'

export const createStudentSchema = z.object({
  userId: z.string().min(1),
  classId: z.string().optional(),
  parentIds: z.array(z.string()).optional(),
  dateOfBirth: z.string().optional(),
  enrollmentDate: z.string().optional(),
  academicYear: z.string().min(1),
  section: z.string().optional(),
})

export const updateStudentSchema = createStudentSchema.partial()

export const studentQuerySchema = z.object({
  classId: z.string().optional(),
  academicYear: z.string().optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
  sortBy: z.string().optional(),
  order: z.enum(['asc', 'desc']).optional(),
})

export type CreateStudentDto = z.infer<typeof createStudentSchema>
export type UpdateStudentDto = z.infer<typeof updateStudentSchema>
