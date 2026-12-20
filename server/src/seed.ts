/**
 * Demo data for local development and interviews.
 *
 *   npm run seed            seeds an empty database
 *   npm run seed -- --reset deletes ALL users, students, courses, attendance, grades and alerts first
 *
 * Refuses to run when NODE_ENV=production.
 */
import mongoose, { Types } from 'mongoose'
import { connectDB, disconnectDB } from './config/db'
import { env } from './config/env'
import { Alert } from './models/Alert'
import { Attendance } from './models/Attendance'
import { ClassAssignment } from './models/ClassAssignment'
import { Course } from './models/Course'
import { Grade, computeGradeLetter } from './models/Grade'
import { Student } from './models/Student'
import { User } from './models/User'
import { ASSIGNMENTS, COURSES, DEMO_PASSWORD, STUDENTS, USERS, buildPlan } from './seed/seedData'

const MODELS = [User, Student, Course, ClassAssignment, Attendance, Grade, Alert] as const

/** Validates every document with the real schema before writing, so bad seed data fails loudly. */
const validated = async <T>(Model: mongoose.Model<T>, docs: object[]): Promise<object[]> =>
  Promise.all(
    docs.map(async (doc) => {
      const instance = new Model(doc)
      try {
        await instance.validate()
      } catch (err) {
        throw new Error(`Seed data invalid for ${Model.modelName}: ${err instanceof Error ? err.message : String(err)}`)
      }
      // toObject keeps the explicit createdAt; inserting through the driver stops timestamps overwriting it
      return instance.toObject({ depopulate: true })
    })
  )

const run = async (): Promise<void> => {
  if (env.NODE_ENV === 'production') throw new Error('Refusing to seed: NODE_ENV is production.')
  const reset = process.argv.includes('--reset')

  await connectDB()
  const db = mongoose.connection.name

  const existing = await User.estimatedDocumentCount()
  if (existing > 0 && !reset) {
    throw new Error(
      `Database "${db}" already has ${existing} user(s). Nothing was changed.\n` +
        '  Run "npm run seed -- --reset" to delete all existing data and seed again.'
    )
  }
  if (reset) {
    console.log(`--reset: deleting existing data in "${db}"...`)
    for (const Model of MODELS) await Model.collection.deleteMany({})
  }
  await Promise.all(MODELS.map((Model) => Model.init())) // make sure unique indexes exist

  // ─── Users (created one by one so the pre-save hook hashes each password) ──
  const userIds = new Map<string, Types.ObjectId>()
  for (const u of USERS) {
    const doc = await User.create({ name: u.name, email: u.email, password: DEMO_PASSWORD, role: u.role })
    userIds.set(u.key, doc._id)
  }

  // ─── Courses and students ────────────────────────────────────────────────
  const courseIds = new Map<string, Types.ObjectId>()
  for (const c of COURSES) {
    const doc = await Course.create({
      name: c.name,
      code: c.code,
      teacherId: userIds.get(c.teacherKey),
      class: c.class,
      section: c.section,
      description: c.description,
    })
    courseIds.set(c.key, doc._id)
  }

  await ClassAssignment.insertMany(
    ASSIGNMENTS.map((a) => ({ teacherId: userIds.get(a.teacherKey), class: a.class, section: a.section, assignedBy: userIds.get('admin') }))
  )

  const studentIds = new Map<string, Types.ObjectId>()
  for (const s of STUDENTS) {
    const doc = await Student.create({
      userId: userIds.get(s.userKey),
      parentId: userIds.get(s.parentKey),
      rollNumber: s.rollNumber,
      class: s.class,
      section: s.section,
      dateOfBirth: new Date(s.dateOfBirth),
      address: s.address,
      admissionDate: new Date('2023-06-01'),
    })
    studentIds.set(s.key, doc._id)
  }

  // ─── Attendance, grades and alerts ───────────────────────────────────────
  const plan = buildPlan(new Date())
  const markerOf = (courseKey: string) => userIds.get(COURSES.find((c) => c.key === courseKey)!.teacherKey)

  const attendanceDocs = await validated(
    Attendance,
    plan.attendance.map((a) => ({
      studentId: studentIds.get(a.studentKey),
      courseId: courseIds.get(a.courseKey),
      date: a.date,
      status: a.status,
      markedBy: markerOf(a.courseKey),
    }))
  )
  const gradeDocs = await validated(
    Grade,
    plan.grades.map((g) => ({
      studentId: studentIds.get(g.studentKey),
      courseId: courseIds.get(g.courseKey),
      examType: g.examType,
      marks: g.marks,
      maxMarks: g.maxMarks,
      gradeLetter: computeGradeLetter(g.marks, g.maxMarks),
      gradedBy: markerOf(g.courseKey),
      createdAt: g.createdAt,
    }))
  )
  const alertDocs = await validated(
    Alert,
    plan.alerts.map((a) => ({
      studentId: studentIds.get(a.studentKey),
      type: a.type,
      message: a.message,
      isRead: a.isRead,
      triggeredBy: userIds.get(a.triggeredByKey),
      createdAt: a.createdAt,
    }))
  )

  await Attendance.collection.insertMany(attendanceDocs)
  await Grade.collection.insertMany(gradeDocs)
  await Alert.collection.insertMany(alertDocs)

  // ─── Report ──────────────────────────────────────────────────────────────
  const from = plan.days[0].toISOString().slice(0, 10)
  const to = plan.days[plan.days.length - 1].toISOString().slice(0, 10)
  console.log(`\nSeeded database "${db}"`)
  console.log(
    `  ${USERS.length} users, ${STUDENTS.length} students, ${COURSES.length} courses, ${ASSIGNMENTS.length} teacher class assignments, ` +
      `${attendanceDocs.length} attendance records (${plan.days.length} school days, ${from} to ${to}), ` +
      `${gradeDocs.length} grades, ${alertDocs.length} alerts`
  )

  console.log(`\nLogin credentials (every account uses the password: ${DEMO_PASSWORD})`)
  console.table(
    USERS.map((u) => ({ role: u.role, name: u.name, email: u.email, userId: userIds.get(u.key)!.toString() }))
  )

  console.log('Students')
  console.table(
    STUDENTS.map((s) => {
      const st = plan.stats.get(s.key)!
      return {
        name: USERS.find((u) => u.key === s.userKey)!.name,
        rollNumber: s.rollNumber,
        class: `${s.class}-${s.section}`,
        parent: USERS.find((u) => u.key === s.parentKey)!.name,
        attendance: `${st.attendance}%`,
        averageGrade: `${st.average}%`,
        studentId: studentIds.get(s.key)!.toString(),
      }
    })
  )

  console.log('Teacher class assignments')
  console.table(ASSIGNMENTS.map((a) => ({ teacher: USERS.find((u) => u.key === a.teacherKey)!.name, class: `${a.class}-${a.section}` })))

  console.log('Courses')
  console.table(
    COURSES.map((c) => ({
      name: c.name,
      code: c.code,
      class: `${c.class}-${c.section}`,
      teacher: USERS.find((u) => u.key === c.teacherKey)!.name,
      courseId: courseIds.get(c.key)!.toString(),
    }))
  )
}

export { run as seed }

// Only seed when executed directly (npm run seed / npx tsx src/seed.ts), never when imported
if (require.main === module) {
  run()
    .then(async () => {
      await disconnectDB()
      process.exit(0)
    })
    .catch(async (err: unknown) => {
      console.error(`\nSeed failed: ${err instanceof Error ? err.message : String(err)}`)
      await disconnectDB().catch(() => undefined)
      process.exit(1)
    })
}
