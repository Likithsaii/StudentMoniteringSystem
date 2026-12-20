import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import ParentView from '../components/dashboard/ParentView'
import StudentView from '../components/dashboard/StudentView'
import { attendanceByCourse, gradeDetails, makeUser, parentData, stats } from '../test/fixtures'
import { getAchievements } from '../utils/achievements'
import { subjectColor } from '../utils/ui'

vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: makeUser('student', 'Aarav Sharma') }) }))

const ids = (s: Parameters<typeof getAchievements>[0]) => getAchievements(s).map((a) => a.id)

describe('student badges', () => {
  it('awards badges from attendance, marks and alerts', () => {
    expect(ids({ attendancePercentage: 96, averageGrade: 91, unreadAlerts: 0 })).toEqual([
      'attendance-star',
      'top-scorer',
      'all-clear',
    ])
    expect(ids({ attendancePercentage: 88, averageGrade: 78, unreadAlerts: 1 })).toEqual(['regular', 'great-marks'])
  })

  it('awards nothing for weak or missing data', () => {
    expect(ids({ attendancePercentage: 60, averageGrade: 30, unreadAlerts: 2 })).toEqual([])
    expect(ids({ attendancePercentage: null, averageGrade: null, unreadAlerts: 0 })).toEqual([])
  })

  it('gives a subject the same colour every time', () => {
    expect(subjectColor('Maths')).toBe(subjectColor('Maths'))
  })
})

describe('student dashboard', () => {
  it('greets the student and shows rings, badges, grades and attendance', () => {
    const { container } = render(
      <MemoryRouter>
        <StudentView
          stats={{ attendancePercentage: 96, averageGrade: 91, unreadAlerts: 0 }}
          gradesBySubject={[{ subject: 'Maths', average: 91 }]}
          gradeDetails={gradeDetails}
          attendanceByCourse={attendanceByCourse}
        />
      </MemoryRouter>
    )
    expect(screen.getByText('Hi Aarav!')).toBeTruthy()
    expect(screen.getByText('96%')).toBeTruthy()
    expect(screen.getByText('Top scorer')).toBeTruthy()
    expect(container.querySelectorAll('.grade-course')).toHaveLength(1)
    expect(screen.getByText('Attendance by course')).toBeTruthy()
  })

  it('says "No records yet" instead of a red 0% when a course has no attendance', () => {
    render(
      <MemoryRouter>
        <StudentView
          stats={{ attendancePercentage: null, averageGrade: null, unreadAlerts: 0 }}
          gradesBySubject={[]}
          gradeDetails={[]}
          attendanceByCourse={[{ courseId: 'c1', courseName: 'Mathematics', total: 0, present: 0, late: 0, absent: 0, percentage: 0 }]}
        />
      </MemoryRouter>
    )
    expect(screen.getByText('No records yet')).toBeTruthy()
    expect(screen.queryByText('0%')).toBeNull()
  })

  it('shows dashes and a friendly empty message when there is no data yet', () => {
    render(
      <MemoryRouter>
        <StudentView
          stats={{ attendancePercentage: null, averageGrade: null, unreadAlerts: 0 }}
          gradesBySubject={[]}
          gradeDetails={[]}
          attendanceByCourse={[]}
        />
      </MemoryRouter>
    )
    expect(screen.getAllByText('–')).toHaveLength(2)
    expect(screen.getByText(/Badges show up here/)).toBeTruthy()
  })
})

describe('parent dashboard', () => {
  const renderParent = (data = parentData(), onSelect = vi.fn()) =>
    render(
      <MemoryRouter>
        <ParentView data={data} onSelectChild={onSelect} />
      </MemoryRouter>
    )

  it('explains each number in a plain sentence with a word status', () => {
    renderParent()
    expect(screen.getByText('Aarav was present on 60% of school days.')).toBeTruthy()
    expect(screen.getByText('The average mark is 35%.')).toBeTruthy()
    expect(screen.getByText('You have 2 new alerts from school.')).toBeTruthy()
    expect(screen.getAllByText(/Needs attention/)).toHaveLength(3)
  })

  it('lets the parent switch child with large buttons', () => {
    const onSelect = vi.fn()
    renderParent(parentData(), onSelect)

    const group = screen.getByRole('group', { name: 'Choose a child' })
    expect(group.querySelectorAll('button')).toHaveLength(2)
    expect(screen.getByRole('button', { name: /Aarav/ }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: /Diya/ }))
    expect(onSelect).toHaveBeenCalledWith('s2')
  })

  it('links to the selected child’s detail page and report card', () => {
    renderParent()
    expect(screen.getByRole('link', { name: 'Open report card' }).getAttribute('href')).toBe('/students/s1/report-card')
    expect(screen.getByRole('link', { name: 'See full profile' }).getAttribute('href')).toBe('/students/s1')
  })

  it('shows detail sections built from the per-course data', () => {
    const { container } = renderParent()
    expect(screen.getByText('Grades by exam')).toBeTruthy()
    expect(screen.getByText('Attendance by course')).toBeTruthy()
    // data-label is what lets the table turn into cards on small screens
    expect(container.querySelectorAll('td[data-label="Exam"]').length).toBeGreaterThan(0)
  })

  it('says so when there is no data', () => {
    renderParent(parentData({ stats: { attendancePercentage: null, averageGrade: null, unreadAlerts: 0 }, gradeDetails: [], attendanceByCourse: [], gradesBySubject: [] }))
    expect(screen.getByText('No attendance has been recorded yet.')).toBeTruthy()
    expect(screen.getByText('There are no new alerts.')).toBeTruthy()
  })

  it('handles a parent with no linked child', () => {
    renderParent(parentData({ children: [], selectedStudentId: null }))
    expect(screen.getByText(/No student is linked/)).toBeTruthy()
  })

  it('does not show a red 0% for a course with no attendance yet', () => {
    renderParent(parentData({ attendanceByCourse: [{ courseId: 'c1', courseName: 'Mathematics', total: 0, present: 0, late: 0, absent: 0, percentage: 0 }] }))
    expect(screen.getByText('Attendance has not been marked for this course yet.')).toBeTruthy()
    expect(screen.queryByText('0%')).toBeNull()
  })

  it('uses the shared stats fixture type', () => {
    expect(stats.unreadAlerts).toBe(1)
  })
})
