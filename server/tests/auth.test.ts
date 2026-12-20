import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { api, connectTestDb, createWorld, dropTestDb, login, PASSWORD, tokenFor } from './helpers'

beforeAll(async () => {
  await connectTestDb()
  await createWorld()
})
afterAll(dropTestDb)

describe('login', () => {
  it('returns a token and the user, never the password hash', async () => {
    const res = await login('teacher@test.demo')
    expect(res.status).toBe(200)
    expect(res.body.data.accessToken).toEqual(expect.any(String))
    expect(res.body.data.user.email).toBe('teacher@test.demo')
    expect(res.body.data.user.password).toBeUndefined()
  })

  it('sets the refresh token as an httpOnly cookie', async () => {
    const res = await login('teacher@test.demo')
    const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? [])
    expect(cookies.length).toBeGreaterThan(0)
    expect(cookies.join(';')).toMatch(/HttpOnly/i)
  })

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrongPassword = await login('teacher@test.demo', 'Wrong@1234')
    const unknownEmail = await login('nobody@test.demo', 'Wrong@1234')
    expect(wrongPassword.status).toBe(401)
    expect(unknownEmail.status).toBe(401)
    expect(wrongPassword.body.error).toBe(unknownEmail.body.error)
  })

  it('rejects a malformed body with 422 and does not crash', async () => {
    const res = await api().post('/api/v1/auth/login').send({ email: 'not-an-email' })
    expect(res.status).toBe(422)
  })
})

describe('protected routes', () => {
  it('refuses requests without a token', async () => {
    expect((await api().get('/api/v1/auth/me')).status).toBe(401)
  })

  it('refuses a garbage token', async () => {
    const res = await api().get('/api/v1/auth/me').set('Authorization', 'Bearer not.a.token')
    expect(res.status).toBe(401)
  })

  it('returns the signed-in user', async () => {
    const res = await api().get('/api/v1/auth/me').set('Authorization', await tokenFor('parent@test.demo'))
    expect(res.status).toBe(200)
    expect(res.body.data.user.role).toBe('parent')
  })

  it('answers unknown routes with a JSON 404', async () => {
    const res = await api().get('/api/v1/nope')
    expect(res.status).toBe(404)
    expect(res.body.success).toBe(false)
  })
})

describe('sign-up and approval', () => {
  const signup = { name: 'New Teacher', email: 'new.teacher@test.demo', password: PASSWORD, role: 'teacher' }

  it('creates a pending account that cannot sign in', async () => {
    const res = await api().post('/api/v1/auth/register').send(signup)
    expect(res.status).toBe(201)
    expect(res.body.data?.accessToken).toBeUndefined()

    const attempt = await login(signup.email)
    expect(attempt.status).toBe(403)
    expect(attempt.body.code).toBe('ACCOUNT_PENDING')
  })

  it('does not allow signing up as admin', async () => {
    const res = await api()
      .post('/api/v1/auth/register')
      .send({ ...signup, email: 'sneaky@test.demo', role: 'admin' })
    expect(res.status).toBe(422)
  })

  it('rejects a duplicate pending request', async () => {
    const res = await api().post('/api/v1/auth/register').send(signup)
    expect(res.status).toBe(409)
  })

  it('only an admin can see the queue, and approval lets the person sign in', async () => {
    const teacherToken = await tokenFor('teacher@test.demo')
    expect((await api().get('/api/v1/users').set('Authorization', teacherToken)).status).toBe(403)

    const adminToken = await tokenFor('admin@test.demo')
    const list = await api().get('/api/v1/users?status=pending').set('Authorization', adminToken)
    expect(list.status).toBe(200)
    const pending = (list.body.data as Array<{ _id: string; email: string }>).find((u) => u.email === signup.email)
    expect(pending).toBeDefined()

    const approve = await api().patch(`/api/v1/users/${pending!._id}/approve`).set('Authorization', adminToken).send({})
    expect(approve.status).toBe(200)

    expect((await login(signup.email)).status).toBe(200)
  })
})

describe('changing a password', () => {
  it('ends other sessions and accepts the new password', async () => {
    const first = await login('other.parent@test.demo')
    const oldCookie = ([] as string[]).concat(first.headers['set-cookie'] ?? [])
    const token = `Bearer ${first.body.data.accessToken}`

    const change = await api()
      .post('/api/v1/auth/change-password')
      .set('Authorization', token)
      .send({ currentPassword: PASSWORD, newPassword: 'Brand@New99' })
    expect(change.status).toBe(200)

    // The old refresh cookie belongs to the previous token version
    const refresh = await api().post('/api/v1/auth/refresh').set('Cookie', oldCookie)
    expect(refresh.status).toBe(401)

    expect((await login('other.parent@test.demo', PASSWORD)).status).toBe(401)
    expect((await login('other.parent@test.demo', 'Brand@New99')).status).toBe(200)
  })

  it('refuses the wrong current password', async () => {
    const res = await api()
      .post('/api/v1/auth/change-password')
      .set('Authorization', await tokenFor('parent@test.demo'))
      .send({ currentPassword: 'Wrong@1234', newPassword: 'Brand@New99' })
    expect([400, 401, 403]).toContain(res.status)
  })
})
