import mongoose from 'mongoose'
import request from 'supertest'
import app from '../src/app'
import { Course } from '../src/models/Course'
import { Student } from '../src/models/Student'
import { User } from '../src/models/User'
import { TEST_DB_PREFIX } from './setup'

export const PASSWORD = 'Demo@1234'

export const connectTestDb = async (): Promise<void> => {
  await mongoose.connect(process.env.MONGODB_URI as string, { serverSelectionTimeoutMS: 15000 })
  // Safety: only ever drop a database this suite created
  if (!mongoose.connection.name.startsWith(TEST_DB_PREFIX)) {
    throw new Error(`Refusing to run against database "${mongoose.connection.name}"`)
  }
  // Unique indexes (email, roll number, ...) must exist before the first insert
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()))
}

export const dropTestDb = async (): Promise<void> => {
  if (mongoose.connection.name.startsWith(TEST_DB_PREFIX)) {
    await mongoose.connection.dropDatabase()
  }
  await mongoose.disconnect()
}

export const api = () => request(app)

export const login = async (email: string, password = PASSWORD) => {
  const res = await api().post('/api/v1/auth/login').send({ email, password })
  return res
}

/** Signs in and returns the Authorization header value. */
export const tokenFor = async (email: string): Promise<string> => {
  const res = await login(email)
  if (res.status !== 200) throw new Error(`Test login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`)
  return `Bearer ${res.body.data.accessToken}`
}

export interface World {
  admin: InstanceType<typeof User>
  teacher: InstanceType<typeof User>
  otherTeacher: InstanceType<typeof User>
  parent: InstanceType<typeof User>
  otherParent: InstanceType<typeof User>
  student: InstanceType<typeof Student>
  otherStudent: InstanceType<typeof Student>
  studentUser: InstanceType<typeof User>
  course: InstanceType<typeof Course>
}

/**
 * A small school: class 10-A with one course taught by `teacher`, two students with one parent each,
 * and a second teacher who has nothing to do with 10-A.
 */
export const createWorld = async (): Promise<World> => {
  const mk = (name: string, email: string, role: 'admin' | 'teacher' | 'parent' | 'student') =>
    User.create({ name, email, password: PASSWORD, role })

  const [admin, teacher, otherTeacher, parent, otherParent, studentUser, otherStudentUser] = await Promise.all([
    mk('Ada Admin', 'admin@test.demo', 'admin'),
    mk('Tara Teacher', 'teacher@test.demo', 'teacher'),
    mk('Omar Other', 'other.teacher@test.demo', 'teacher'),
    mk('Priya Parent', 'parent@test.demo', 'parent'),
    mk('Paul Parent', 'other.parent@test.demo', 'parent'),
    mk('Sam Student', 'student@test.demo', 'student'),
    mk('Sue Student', 'other.student@test.demo', 'student'),
  ])

  const [student, otherStudent] = await Promise.all([
    Student.create({
      userId: studentUser._id,
      rollNumber: '1',
      class: '10',
      section: 'A',
      parentId: parent._id,
      dateOfBirth: new Date('2010-05-01'),
    }),
    Student.create({
      userId: otherStudentUser._id,
      rollNumber: '2',
      class: '10',
      section: 'A',
      parentId: otherParent._id,
      dateOfBirth: new Date('2010-06-01'),
    }),
  ])

  const course = await Course.create({
    name: 'Mathematics',
    code: 'MTH-10A',
    teacherId: teacher._id,
    class: '10',
    section: 'A',
  })

  return { admin, teacher, otherTeacher, parent, otherParent, student, otherStudent, studentUser, course }
}
