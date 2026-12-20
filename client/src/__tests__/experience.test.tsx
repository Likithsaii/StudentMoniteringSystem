import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import Layout from '../components/layout/Layout'
import type { Role } from '../types'
import { makeUser } from '../test/fixtures'

const auth = vi.hoisted(() => ({ user: null as unknown }))
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: auth.user, logout: async () => {} }) }))

const renderAs = (role: Role) => {
  auth.user = makeUser(role)
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Layout />
    </MemoryRouter>
  )
}

const root = () => document.documentElement

describe('role-based look', () => {
  it.each(['admin', 'teacher'] as const)('%s gets the compact staff look with a grouped sidebar', (role) => {
    renderAs(role)
    expect(root().getAttribute('data-experience')).toBe('staff')
    expect(document.querySelectorAll('.sidebar__heading').length).toBeGreaterThanOrEqual(3)
    expect(screen.getByRole('link', { name: 'Students' })).toBeTruthy()
    expect(document.querySelector('.navbar__text-size')).toBeNull()
  })

  it('student gets the playful look with emoji navigation and still-readable link names', () => {
    renderAs('student')
    expect(root().getAttribute('data-experience')).toBe('student')
    expect(document.querySelector('.sidebar__emoji')).not.toBeNull()
    expect(document.querySelectorAll('.sidebar__heading')).toHaveLength(0)
    expect(screen.getByRole('link', { name: 'Report card' })).toBeTruthy()
  })

  it('parent gets a three-link nav with plain labels', () => {
    renderAs('parent')
    expect(root().getAttribute('data-experience')).toBe('parent')
    expect(screen.getByRole('link', { name: 'Home' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'My account' })).toBeTruthy()
    expect(document.querySelectorAll('.sidebar__link')).toHaveLength(3)
  })

  it('removes the look when the layout unmounts', () => {
    const { unmount } = renderAs('student')
    unmount()
    expect(root().getAttribute('data-experience')).toBeNull()
  })
})

describe('parent text size', () => {
  it('cycles normal, large, extra large, normal and remembers the choice', () => {
    renderAs('parent')
    const button = () => screen.getByRole('button', { name: /Text size/ })

    expect(root().getAttribute('data-text-size')).toBe('normal')
    fireEvent.click(button())
    expect(root().getAttribute('data-text-size')).toBe('large')
    fireEvent.click(button())
    expect(root().getAttribute('data-text-size')).toBe('xlarge')
    expect(localStorage.getItem('sms-text-size')).toBe('xlarge')
    fireEvent.click(button())
    expect(root().getAttribute('data-text-size')).toBe('normal')
  })

  it('is cleaned up when a parent leaves', () => {
    const { unmount } = renderAs('parent')
    unmount()
    expect(root().getAttribute('data-text-size')).toBeNull()
  })
})

describe('theme toggle', () => {
  it('switches between light and dark and saves the choice', () => {
    renderAs('teacher')
    fireEvent.click(screen.getByRole('button', { name: /dark theme/ }))
    expect(root().getAttribute('data-theme')).toBe('dark')
    expect(localStorage.getItem('sms-theme')).toBe('dark')

    fireEvent.click(screen.getByRole('button', { name: /light theme/ }))
    expect(root().getAttribute('data-theme')).toBe('light')
    expect(localStorage.getItem('sms-theme')).toBe('light')
  })

  it('uses the saved choice on the next visit', () => {
    localStorage.setItem('sms-theme', 'dark')
    renderAs('admin')
    expect(root().getAttribute('data-theme')).toBe('dark')
  })
})
