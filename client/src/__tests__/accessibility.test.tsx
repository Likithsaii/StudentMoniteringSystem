import axe from 'axe-core'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import Layout from '../components/layout/Layout'
import ParentView from '../components/dashboard/ParentView'
import StudentView from '../components/dashboard/StudentView'
import { ToastProvider } from '../context/ToastContext'
import type { Role } from '../types'
import { attendanceByCourse, gradeDetails, makeUser, parentData, stats } from '../test/fixtures'

const auth = vi.hoisted(() => ({ user: null as unknown }))
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: auth.user, logout: async () => {} }) }))

/**
 * Structure, names, roles and ARIA. jsdom has no layout engine, so colour contrast cannot be
 * measured here; the palette's contrast ratios were checked separately.
 */
const violations = async (): Promise<string[]> => {
  const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
  return result.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 90)}`)
}

describe('accessibility (axe)', () => {
  it.each(['admin', 'teacher', 'student', 'parent'] as Role[])('%s layout has no violations', async (role) => {
    auth.user = makeUser(role)
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <ToastProvider>
          <Layout />
        </ToastProvider>
      </MemoryRouter>
    )
    expect(await violations()).toEqual([])
  })

  it('student dashboard has no violations', async () => {
    auth.user = makeUser('student', 'Aarav Sharma')
    render(
      <MemoryRouter>
        <StudentView stats={stats} gradesBySubject={[{ subject: 'Maths', average: 70 }]} gradeDetails={gradeDetails} attendanceByCourse={attendanceByCourse} />
      </MemoryRouter>
    )
    expect(await violations()).toEqual([])
  })

  it('parent dashboard has no violations', async () => {
    render(
      <MemoryRouter>
        <ParentView data={parentData()} onSelectChild={() => {}} />
      </MemoryRouter>
    )
    expect(await violations()).toEqual([])
  })
})
