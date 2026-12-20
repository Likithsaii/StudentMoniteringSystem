import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ChartCard from '../components/dashboard/ChartCard'
import GradeHistory from '../components/grades/GradeHistory'
import Table from '../components/ui/Table'
import WelcomeHint from '../components/ui/WelcomeHint'
import { ToastProvider, useToast } from '../context/ToastContext'

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  del: vi.fn(),
  refetch: vi.fn(),
  rows: [] as unknown[],
}))

vi.mock('../api/axios', () => ({
  default: { post: mocks.post, delete: mocks.del, put: vi.fn(), get: vi.fn() },
  getErrorMessage: (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong'),
}))
vi.mock('../hooks/useFetch', () => ({
  useFetch: () => ({ data: mocks.rows, loading: false, error: null, pagination: null, refetch: mocks.refetch }),
}))

describe('toasts', () => {
  const Trigger = () => {
    const { notify } = useToast()
    return (
      <>
        <button onClick={() => notify('Saved it')}>ok</button>
        <button onClick={() => notify('Went wrong', 'error')}>bad</button>
      </>
    )
  }

  it('announces success as a status and errors as an alert', () => {
    render(<ToastProvider><Trigger /></ToastProvider>)
    fireEvent.click(screen.getByText('ok'))
    expect(screen.getByRole('status').textContent).toContain('Saved it')
    fireEvent.click(screen.getByText('bad'))
    expect(screen.getByRole('alert').textContent).toContain('Went wrong')
  })

  it('shows the same message twice when it happens twice', () => {
    render(<ToastProvider><Trigger /></ToastProvider>)
    fireEvent.click(screen.getByText('ok'))
    fireEvent.click(screen.getByText('ok'))
    expect(screen.getAllByRole('status')).toHaveLength(2)
  })

  it('closes with the dismiss button', () => {
    render(<ToastProvider><Trigger /></ToastProvider>)
    fireEvent.click(screen.getByText('ok'))
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss message' }))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('closes by itself after a few seconds', () => {
    vi.useFakeTimers()
    try {
      render(<ToastProvider><Trigger /></ToastProvider>)
      fireEvent.click(screen.getByText('ok'))
      expect(screen.getByRole('status')).toBeTruthy()
      act(() => {
        vi.advanceTimersByTime(5100)
      })
      expect(screen.queryByRole('status')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('refuses to be used outside the provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Trigger />)).toThrow(/ToastProvider/)
    spy.mockRestore()
  })
})

describe('welcome hint', () => {
  it('shows once per role and stays dismissed', () => {
    const { unmount } = render(<WelcomeHint role="parent" />)
    expect(screen.getByText(/A\+ button/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Got it/ }))
    expect(screen.queryByText(/A\+ button/)).toBeNull()
    expect(localStorage.getItem('sms-hint-dismissed-parent')).toBe('1')

    unmount()
    render(<WelcomeHint role="parent" />)
    expect(screen.queryByText(/A\+ button/)).toBeNull()
  })

  it('is tracked separately for each role', () => {
    localStorage.setItem('sms-hint-dismissed-parent', '1')
    render(<WelcomeHint role="teacher" />)
    expect(screen.getByText(/take the register/)).toBeTruthy()
  })
})

describe('tables and empty states', () => {
  it('shows what is missing when a table is empty', () => {
    render(<Table columns={[{ key: 'a', header: 'A' }]} rows={[]} getRowKey={() => 'x'} emptyMessage="No records found" />)
    expect(screen.getByText('No records found')).toBeTruthy()
  })

  it('marks secondary columns so narrow screens can hide them', () => {
    const { container } = render(
      <Table
        columns={[{ key: 'a', header: 'A' }, { key: 'b', header: 'B', secondary: true }]}
        rows={[{ a: 1, b: 2 }]}
        getRowKey={() => 'r'}
      />
    )
    expect(container.querySelectorAll('.col--secondary')).toHaveLength(2)
  })

  it('puts a data-label on every cell for the parent card layout', () => {
    const { container } = render(<Table columns={[{ key: 'a', header: 'Name' }]} rows={[{ a: 'x' }]} getRowKey={() => 'r'} />)
    expect(container.querySelector('td')?.getAttribute('data-label')).toBe('Name')
  })

  it('shows a hint under an empty chart card without needing children', () => {
    render(<ChartCard title="Courses" empty emptyMessage="No courses" emptyHint="Ask an admin." />)
    expect(screen.getByText('No courses')).toBeTruthy()
    expect(screen.getByText('Ask an admin.')).toBeTruthy()
  })
})

describe('undo on grade delete', () => {
  const grade = {
    _id: 'g1',
    studentId: { _id: 's1', rollNumber: '7', userId: { _id: 'u1', name: 'Aarav Sharma' } },
    courseId: 'c1',
    examType: 'quiz',
    marks: 18,
    maxMarks: 20,
    gradeLetter: 'A',
    remarks: 'Well done',
    createdAt: '2026-01-05T10:00:00.000Z',
  }

  beforeEach(() => {
    mocks.rows = [grade]
    mocks.post.mockReset().mockResolvedValue({})
    mocks.del.mockReset().mockResolvedValue({})
    mocks.refetch.mockReset()
  })
  afterEach(() => {
    mocks.rows = []
  })

  const deleteIt = async () => {
    render(<ToastProvider><GradeHistory courseId="c1" examType="" /></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: /Delete Quiz grade for Aarav Sharma/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete grade' }))
    return screen.findByRole('button', { name: 'Undo' })
  }

  it('offers Undo after a delete, and Undo recreates the grade with the same values', async () => {
    const undo = await deleteIt()
    expect(mocks.del).toHaveBeenCalledWith('/grades/g1')

    fireEvent.click(undo)
    await screen.findByText(/grade was restored/)
    expect(mocks.post).toHaveBeenCalledWith('/grades', {
      studentId: 's1',
      courseId: 'c1',
      examType: 'quiz',
      marks: 18,
      maxMarks: 20,
      remarks: 'Well done',
    })
    expect(mocks.refetch).toHaveBeenCalledTimes(2)
  })

  it('shows an error toast when Undo fails', async () => {
    const undo = await deleteIt()
    mocks.post.mockRejectedValueOnce(new Error('boom'))
    fireEvent.click(undo)
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('boom'))
  })
})
