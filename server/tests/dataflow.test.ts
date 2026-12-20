import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { api, connectTestDb, createWorld, dropTestDb, login, PASSWORD, tokenFor, type World } from './helpers'

/**
 * Follows data from the person who enters it to every screen that shows it.
 * The steps depend on each other (enrol, then attendance, then grades, then alerts), so they run in order.
 * One new student ("Newbie") carries all the data; the two students from createWorld stay as controls.
 */

let w: World
let admin: string
let teacher: string
let parent: string
let otherParent: string
let newbie: string // the new student's own token
let newbieId = ''
let courseId = ''

const auth = (token: string) => ({ Authorization: token })
const dash = async (token: string, query = '') => (await api().get(`/api/v1/dashboard${query}`).set(auth(token))).body.data

const dayStrings = (count: number): string[] =>
  Array.from({ length: count }, (_, i) => {
    const d = new Date()
    d.setUTCDate(d.getUTCDate() - (count - 1 - i))
    return d.toISOString().slice(0, 10)
  })
const DAYS = dayStrings(6) // oldest first, last one is today

const markDay = (date: string, statuses: Record<string, 'present' | 'late' | 'absent'>) =>
  api()
    .post('/api/v1/attendance')
    .set(auth(teacher))
    .send({
      courseId,
      date,
      records: Object.entries(statuses).map(([studentId, status]) => ({ studentId, status })),
    })

const postGrade = (examType: string, marks: number, maxMarks: number) =>
  api().post('/api/v1/grades').set(auth(teacher)).send({ studentId: newbieId, courseId, examType, marks, maxMarks })

beforeAll(async () => {
  await connectTestDb()
  w = await createWorld()
  courseId = String(w.course._id)
  ;[admin, teacher, parent, otherParent] = await Promise.all([
    tokenFor('admin@test.demo'),
    tokenFor('teacher@test.demo'),
    tokenFor('parent@test.demo'),
    tokenFor('other.parent@test.demo'),
  ])
})
afterAll(dropTestDb)

describe('1. Admin enrols a student', () => {
  it('counts the student on the admin dashboard, and links them to the parent', async () => {
    const before = (await dash(admin)).stats.totalStudents
    expect(before).toBe(2)

    const res = await api()
      .post('/api/v1/students')
      .set(auth(admin))
      .send({
        name: 'Nina Newbie',
        email: 'newbie@test.demo',
        password: PASSWORD,
        rollNumber: '99',
        class: '10',
        section: 'A',
        parentId: String(w.parent._id),
        dateOfBirth: '2010-02-02',
      })
    expect(res.status).toBe(201)
    newbieId = res.body.data.student._id

    expect((await dash(admin)).stats.totalStudents).toBe(3)
    const parentDash = await dash(parent)
    expect(parentDash.children.map((c: { name: string }) => c.name).sort()).toEqual(['Nina Newbie', 'Sam Student'])
  })

  it('puts the student on the course roster, and lets them sign in to an empty dashboard', async () => {
    const roster = await api().get(`/api/v1/courses/${courseId}/students`).set(auth(teacher))
    expect(JSON.stringify(roster.body)).toContain('Nina Newbie')

    newbie = await tokenFor('newbie@test.demo')
    const d = await dash(newbie)
    expect(d.hasProfile).toBe(true)
    expect(d.stats).toEqual({ attendancePercentage: null, averageGrade: null, unreadAlerts: 0 })
    expect(d.gradesBySubject).toEqual([])
    expect(d.gradeDetails).toEqual([])
    // Every course of the class is listed even before attendance exists, with zero counts
    expect(d.attendanceByCourse).toEqual([
      expect.objectContaining({ courseName: 'Mathematics', total: 0, present: 0, late: 0, absent: 0 }),
    ])
  })
})

describe('2. Teacher takes attendance', () => {
  const sam = () => String(w.student._id)

  it('records six days and shows 66.7% on the student, parent and detail views', async () => {
    const pattern = ['present', 'present', 'present', 'late', 'absent', 'absent'] as const
    for (let i = 0; i < DAYS.length; i++) {
      const res = await markDay(DAYS[i], { [newbieId]: pattern[i], [sam()]: 'present' })
      expect(res.status).toBeLessThan(300)
    }

    const student = await dash(newbie)
    expect(student.stats.attendancePercentage).toBe(66.7) // (3 present + 1 late) / 6
    expect(student.attendanceByCourse).toEqual([
      expect.objectContaining({ courseName: 'Mathematics', total: 6, present: 3, late: 1, absent: 2, percentage: 66.7 }),
    ])

    const asParent = await dash(parent, `?studentId=${newbieId}`)
    expect(asParent.stats.attendancePercentage).toBe(66.7)
    expect(asParent.attendanceByCourse[0]).toMatchObject({ total: 6, present: 3, late: 1, absent: 2 })

    const detail = await api().get(`/api/v1/attendance/student/${newbieId}`).set(auth(parent))
    expect(detail.status).toBe(200)
    expect(detail.body.data.summary).toMatchObject({ present: 3, late: 1, absent: 2 })
  })

  it('does not change a classmate who was always present', async () => {
    const samToken = await tokenFor('student@test.demo')
    const d = await dash(samToken)
    expect(d.stats.attendancePercentage).toBe(100)
    expect(d.stats.averageGrade).toBeNull()
  })

  it('shows on the teacher dashboard: today’s register and the trend', async () => {
    const t = await dash(teacher)
    expect(t.stats.markedToday).toBe(true)
    expect(t.stats.coursesMarkedToday).toBe(1)
    expect(t.courses[0]).toMatchObject({ markedToday: true, presentToday: 1, absentToday: 1, lateToday: 0 })
    expect(t.attendanceTrend.length).toBeGreaterThan(0)
  })

  it('shows on the admin dashboard: class attendance (4 + 6 of 12 sessions)', async () => {
    const a = await dash(admin)
    const row = a.attendanceByClass.find((r: { class: string }) => r.class.startsWith('10'))
    expect(row).toBeDefined()
    expect(row.percentage).toBe(83.3)
    expect(row.total).toBe(12)
  })

  it('saves a corrected register without duplicating it', async () => {
    // Day 5 was "absent"; correct it to "present" -> 4 present + 1 late of 6
    await markDay(DAYS[4], { [newbieId]: 'present', [sam()]: 'present' })
    let d = await dash(newbie)
    expect(d.attendanceByCourse[0]).toMatchObject({ total: 6, present: 4, late: 1, absent: 1 })
    expect(d.stats.attendancePercentage).toBe(83.3)

    await markDay(DAYS[4], { [newbieId]: 'absent', [sam()]: 'present' }) // restore for the alert step
    d = await dash(newbie)
    expect(d.attendanceByCourse[0]).toMatchObject({ total: 6, absent: 2 })
    expect(d.stats.attendancePercentage).toBe(66.7)
  })

  it('refuses a register from a teacher who does not teach the course', async () => {
    const other = await tokenFor('other.teacher@test.demo')
    const res = await api()
      .post('/api/v1/attendance')
      .set(auth(other))
      .send({ courseId, date: DAYS[0], records: [{ studentId: newbieId, status: 'present' }] })
    expect(res.status).toBe(403)
  })
})

describe('3. Teacher enters, edits and deletes grades', () => {
  let quizId = ''
  let midtermId = ''

  it('computes the average and letters on the student, parent and detail views', async () => {
    const quiz = await postGrade('quiz', 20, 50) // 40%
    const midterm = await postGrade('midterm', 30, 100) // 30%
    expect(quiz.status).toBe(201)
    expect(midterm.status).toBe(201)
    quizId = quiz.body.data.grade._id
    midtermId = midterm.body.data.grade._id

    const d = await dash(newbie)
    expect(d.stats.averageGrade).toBe(35)
    expect(d.gradesBySubject).toEqual([{ subject: 'Mathematics', average: 35 }])
    expect(d.gradeDetails).toHaveLength(1)
    expect(d.gradeDetails[0]).toMatchObject({ courseName: 'Mathematics', average: 35 })
    const percentages = d.gradeDetails[0].exams.map((e: { percentage: number }) => e.percentage).sort()
    expect(percentages).toEqual([30, 40])
    for (const exam of d.gradeDetails[0].exams) expect(exam.gradeLetter).toMatch(/^[A-F]$/)

    const asParent = await dash(parent, `?studentId=${newbieId}`)
    expect(asParent.stats.averageGrade).toBe(35)
    expect(asParent.gradeDetails[0].exams).toHaveLength(2)

    const list = await api().get(`/api/v1/grades/student/${newbieId}`).set(auth(parent))
    expect(list.body.data.summary.average).toBe(35)
  })

  it('counts the letters in the admin grade distribution', async () => {
    const a = await dash(admin)
    const total = a.gradeDistribution.reduce((n: number, g: { count: number }) => n + g.count, 0)
    expect(total).toBe(2)
  })

  it('lists the student as at risk for admin and teacher, with both numbers', async () => {
    for (const token of [admin, teacher]) {
      const d = await dash(token)
      const row = d.atRiskStudents.find((s: { studentId: string }) => s.studentId === newbieId)
      expect(row).toMatchObject({ avgGrade: 35, attendancePct: 66.7, rollNumber: '99' })
    }
  })

  it('updates every view when a grade is edited, deleted and re-entered', async () => {
    const edit = await api().put(`/api/v1/grades/${midtermId}`).set(auth(teacher)).send({ marks: 90 })
    expect(edit.status).toBe(200)
    expect(edit.body.data.grade.gradeLetter).toBe('A')
    expect((await dash(newbie)).stats.averageGrade).toBe(65) // (40 + 90) / 2

    expect((await api().delete(`/api/v1/grades/${quizId}`).set(auth(teacher))).status).toBe(200)
    let d = await dash(newbie)
    expect(d.stats.averageGrade).toBe(90)
    expect(d.gradeDetails[0].exams).toHaveLength(1)
    expect((await dash(parent, `?studentId=${newbieId}`)).stats.averageGrade).toBe(90)

    // Undo in the UI is "post it again"
    expect((await postGrade('quiz', 20, 50)).status).toBe(201)
    expect((await dash(newbie)).stats.averageGrade).toBe(65)

    await api().put(`/api/v1/grades/${midtermId}`).set(auth(teacher)).send({ marks: 30 })
    d = await dash(newbie)
    expect(d.stats.averageGrade).toBe(35)
  })

  it('sees the grade count on the teacher dashboard', async () => {
    const t = await dash(teacher)
    expect(t.stats.myCourses).toBe(1)
  })
})

describe('4. Alerts', () => {
  let alertIds: string[] = []
  let adminActiveBefore = 0

  it('generates one low-attendance and one low-grade alert for the student', async () => {
    adminActiveBefore = (await dash(admin)).stats.activeAlerts
    const res = await api().post('/api/v1/alerts/generate').set(auth(teacher)).send({})
    expect(res.status).toBe(201)
    expect(res.body.data.alertsCreated).toBe(2)

    const d = await dash(newbie)
    expect(d.stats.unreadAlerts).toBe(2)

    const asParent = await dash(parent, `?studentId=${newbieId}`)
    expect(asParent.stats.unreadAlerts).toBe(2)
    expect(asParent.alerts.map((a: { type: string }) => a.type).sort()).toEqual(['low-attendance', 'low-grade'])
    alertIds = asParent.alerts.map((a: { _id: string }) => a._id)

    expect((await dash(admin)).stats.activeAlerts).toBe(adminActiveBefore + 2)
  })

  it('names the real numbers in the messages', async () => {
    const asParent = await dash(parent, `?studentId=${newbieId}`)
    const messages = asParent.alerts.map((a: { message: string }) => a.message).join(' | ')
    expect(messages).toContain('66.7%')
    expect(messages).toContain('35%')
  })

  it('does not duplicate alerts when the check runs again', async () => {
    const again = await api().post('/api/v1/alerts/generate').set(auth(teacher)).send({})
    expect(again.status).toBe(200)
    expect(again.body.data.alertsCreated).toBe(0)
    expect((await dash(newbie)).stats.unreadAlerts).toBe(2)
  })

  it('does not alert the student who is fine', async () => {
    const samToken = await tokenFor('student@test.demo')
    expect((await dash(samToken)).stats.unreadAlerts).toBe(0)
  })

  it('lets the family mark an alert read, and every view agrees', async () => {
    const read = await api().put(`/api/v1/alerts/${alertIds[0]}/read`).set(auth(parent))
    expect(read.status).toBe(200)
    expect((await dash(newbie)).stats.unreadAlerts).toBe(1)
    expect((await dash(parent, `?studentId=${newbieId}`)).stats.unreadAlerts).toBe(1)
  })

  it('shows a teacher’s manual alert as a new unread one', async () => {
    const res = await api()
      .post('/api/v1/alerts')
      .set(auth(teacher))
      .send({ studentId: newbieId, type: 'behaviour', message: 'Talking during the lesson.' })
    expect(res.status).toBe(201)
    expect((await dash(newbie)).stats.unreadAlerts).toBe(2)
    const list = await dash(parent, `?studentId=${newbieId}`)
    expect(list.alerts[0].message).toBe('Talking during the lesson.')
  })

  it('keeps another family out of it', async () => {
    const d = await dash(otherParent)
    expect(d.children.map((c: { name: string }) => c.name)).toEqual(['Sue Student'])
    expect(d.stats.unreadAlerts).toBe(0)
    expect(d.alerts).toEqual([])
  })
})

describe('5. Deactivating and reactivating keeps the records', () => {
  it('removes the student from the totals and blocks sign-in, then restores both', async () => {
    expect((await api().delete(`/api/v1/students/${newbieId}`).set(auth(admin))).status).toBe(200)
    expect((await dash(admin)).stats.totalStudents).toBe(2)
    expect((await login('newbie@test.demo')).status).toBeGreaterThanOrEqual(401)

    const back = await api().put(`/api/v1/students/${newbieId}`).set(auth(admin)).send({ isActive: true })
    expect(back.status).toBe(200)
    expect((await dash(admin)).stats.totalStudents).toBe(3)

    const token = await tokenFor('newbie@test.demo')
    const d = await dash(token)
    expect(d.stats.attendancePercentage).toBe(66.7)
    expect(d.stats.averageGrade).toBe(35)
  })
})

describe('6. Sign-up, approval and class assignment feed the dashboards', () => {
  it('approving a student sign-up creates their profile and counts them', async () => {
    const reg = await api()
      .post('/api/v1/auth/register')
      .send({ name: 'Zed Signup', email: 'zed@test.demo', password: PASSWORD, role: 'student', class: '10', section: 'A', dateOfBirth: '2010-03-03' })
    expect(reg.status).toBe(201)
    expect((await dash(admin)).stats.pendingApprovals).toBe(1)

    const pending = (await api().get('/api/v1/users?status=pending').set(auth(admin))).body.data.find(
      (u: { email: string }) => u.email === 'zed@test.demo'
    )
    const approve = await api()
      .patch(`/api/v1/users/${pending._id}/approve`)
      .set(auth(admin))
      .send({ rollNumber: '100', class: '10', section: 'A', dateOfBirth: '2010-03-03' })
    expect(approve.status).toBe(200)

    const a = await dash(admin)
    expect(a.stats.pendingApprovals).toBe(0)
    expect(a.stats.totalStudents).toBe(4)

    const zed = await dash(await tokenFor('zed@test.demo'))
    expect(zed.hasProfile).toBe(true)
    expect(zed.stats.attendancePercentage).toBeNull()
  })

  it('approving a parent sign-up links their children', async () => {
    await api()
      .post('/api/v1/auth/register')
      .send({ name: 'Pat Parent', email: 'pat@test.demo', password: PASSWORD, role: 'parent' })
    const pending = (await api().get('/api/v1/users?status=pending').set(auth(admin))).body.data.find(
      (u: { email: string }) => u.email === 'pat@test.demo'
    )
    const approve = await api()
      .patch(`/api/v1/users/${pending._id}/approve`)
      .set(auth(admin))
      .send({ studentIds: [String(w.otherStudent._id)] })
    expect(approve.status).toBe(200)

    const d = await dash(await tokenFor('pat@test.demo'))
    expect(d.children.map((c: { name: string }) => c.name)).toEqual(['Sue Student'])
  })

  it('approving a teacher with a class lets them see that class’s students', async () => {
    await api()
      .post('/api/v1/auth/register')
      .send({ name: 'Tim Teacher', email: 'tim@test.demo', password: PASSWORD, role: 'teacher' })
    const pending = (await api().get('/api/v1/users?status=pending').set(auth(admin))).body.data.find(
      (u: { email: string }) => u.email === 'tim@test.demo'
    )
    const timToken = async () => tokenFor('tim@test.demo')

    await api().patch(`/api/v1/users/${pending._id}/approve`).set(auth(admin)).send({ classes: [] })
    expect((await api().get('/api/v1/students').set(auth(await timToken()))).body.data).toHaveLength(0)

    const assign = await api()
      .post('/api/v1/classes/assignments')
      .set(auth(admin))
      .send({ teacherId: pending._id, class: '10', section: 'A' })
    expect(assign.status).toBe(201)
    expect((await api().get('/api/v1/students').set(auth(await timToken()))).body.data.length).toBeGreaterThanOrEqual(3)

    const course = await api()
      .post('/api/v1/courses')
      .set(auth(await timToken()))
      .send({ name: 'Science', code: 'sci-10a', class: '10', section: 'A' })
    expect(course.status).toBe(201)
    expect((await dash(admin)).stats.totalCourses).toBe(2)
    expect((await dash(await timToken())).stats.myCourses).toBe(1)
  })
})
