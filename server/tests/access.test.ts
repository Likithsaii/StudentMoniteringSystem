import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { api, connectTestDb, createWorld, dropTestDb, tokenFor, type World } from './helpers'

let w: World
let admin: string
let teacher: string
let otherTeacher: string
let parent: string
let otherParent: string
let student: string

beforeAll(async () => {
  await connectTestDb()
  w = await createWorld()
  ;[admin, teacher, otherTeacher, parent, otherParent, student] = await Promise.all([
    tokenFor('admin@test.demo'),
    tokenFor('teacher@test.demo'),
    tokenFor('other.teacher@test.demo'),
    tokenFor('parent@test.demo'),
    tokenFor('other.parent@test.demo'),
    tokenFor('student@test.demo'),
  ])
})
afterAll(dropTestDb)

const get = (url: string, token: string) => api().get(url).set('Authorization', token)

describe('role guards', () => {
  it('lets staff list students', async () => {
    expect((await get('/api/v1/students', admin)).status).toBe(200)
    expect((await get('/api/v1/students', teacher)).status).toBe(200)
  })

  it('keeps parents and students out of the student list', async () => {
    expect((await get('/api/v1/students', parent)).status).toBe(403)
    expect((await get('/api/v1/students', student)).status).toBe(403)
  })

  it('only admins can enrol or deactivate students', async () => {
    const id = String(w.student._id)
    expect((await api().delete(`/api/v1/students/${id}`).set('Authorization', teacher)).status).toBe(403)
    expect((await api().delete(`/api/v1/students/${id}`).set('Authorization', parent)).status).toBe(403)
  })

  it('rejects a malformed id with 400 instead of a server error', async () => {
    expect((await get('/api/v1/students/not-an-id', admin)).status).toBe(400)
  })
})

describe('data scope', () => {
  it('lets a parent open their own child but not someone else’s', async () => {
    expect((await get(`/api/v1/students/${w.student._id}`, parent)).status).toBe(200)
    expect([403, 404]).toContain((await get(`/api/v1/students/${w.otherStudent._id}`, parent)).status)
    expect([403, 404]).toContain((await get(`/api/v1/students/${w.student._id}`, otherParent)).status)
  })

  it('lets a student open only themselves', async () => {
    expect((await get('/api/v1/students/me', student)).status).toBe(200)
    expect((await get(`/api/v1/students/${w.student._id}`, student)).status).toBe(200)
    expect([403, 404]).toContain((await get(`/api/v1/students/${w.otherStudent._id}`, student)).status)
  })

  it('does not show a teacher the students of a class they have no part in', async () => {
    expect((await get(`/api/v1/students/${w.student._id}`, teacher)).status).toBe(200)
    expect([403, 404]).toContain((await get(`/api/v1/students/${w.student._id}`, otherTeacher)).status)
  })

  it('lists only the students a teacher teaches', async () => {
    const mine = await get('/api/v1/students', teacher)
    const others = await get('/api/v1/students', otherTeacher)
    expect(mine.body.data).toHaveLength(2)
    expect(others.body.data).toHaveLength(0)
  })
})

describe('grades', () => {
  const body = () => ({ studentId: String(w.student._id), courseId: String(w.course._id), examType: 'quiz', marks: 45, maxMarks: 50 })

  it('lets the course teacher record a grade and works out the letter', async () => {
    const res = await api().post('/api/v1/grades').set('Authorization', teacher).send(body())
    expect(res.status).toBe(201)
    expect(res.body.data.grade.gradeLetter).toBe('A')
  })

  it('refuses marks above the maximum', async () => {
    const res = await api().post('/api/v1/grades').set('Authorization', teacher).send({ ...body(), marks: 60 })
    expect(res.status).toBe(422)
  })

  it('refuses a teacher who does not teach the course', async () => {
    const res = await api().post('/api/v1/grades').set('Authorization', otherTeacher).send(body())
    expect(res.status).toBe(403)
  })

  it('refuses students and parents', async () => {
    expect((await api().post('/api/v1/grades').set('Authorization', student).send(body())).status).toBe(403)
    expect((await api().post('/api/v1/grades').set('Authorization', parent).send(body())).status).toBe(403)
  })

  it('shows the grade to the student and their parent only', async () => {
    const url = `/api/v1/grades/student/${w.student._id}`
    const asStudent = await get(url, student)
    expect(asStudent.status).toBe(200)
    expect(JSON.stringify(asStudent.body)).toContain('"marks":45')
    expect((await get(url, parent)).status).toBe(200)
    expect([403, 404]).toContain((await get(url, otherParent)).status)
  })

  it('lets the teacher delete a grade and then it is gone', async () => {
    const created = await api().post('/api/v1/grades').set('Authorization', teacher).send({ ...body(), examType: 'final' })
    const id = created.body.data.grade._id as string
    expect((await api().delete(`/api/v1/grades/${id}`).set('Authorization', teacher)).status).toBe(200)
    expect([404, 400]).toContain((await api().delete(`/api/v1/grades/${id}`).set('Authorization', teacher)).status)
  })
})

describe('dashboards', () => {
  it('gives each role its own payload', async () => {
    expect((await get('/api/v1/dashboard', admin)).body.data.role).toBe('admin')
    expect((await get('/api/v1/dashboard', teacher)).body.data.role).toBe('teacher')

    const studentDash = (await get('/api/v1/dashboard', student)).body.data
    expect(studentDash.role).toBe('student')
    expect(studentDash).toHaveProperty('gradeDetails')
    expect(studentDash).toHaveProperty('attendanceByCourse')

    const parentDash = (await get('/api/v1/dashboard', parent)).body.data
    expect(parentDash.role).toBe('parent')
    expect(parentDash.children).toHaveLength(1)
  })

  it('does not let a parent ask for another family’s child', async () => {
    const res = await get(`/api/v1/dashboard?studentId=${w.otherStudent._id}`, parent)
    expect([200, 403, 404]).toContain(res.status)
    if (res.status === 200) expect(res.body.data.selectedStudentId).not.toBe(String(w.otherStudent._id))
  })
})
