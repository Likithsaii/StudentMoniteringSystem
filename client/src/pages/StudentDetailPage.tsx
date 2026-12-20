import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { getErrorMessage } from '../api/axios'
import AlertsTab from '../components/students/AlertsTab'
import AttendanceTab from '../components/students/AttendanceTab'
import EditStudentModal from '../components/students/EditStudentModal'
import GradesTab from '../components/students/GradesTab'
import ProfileCard from '../components/students/ProfileCard'
import ConfirmModal from '../components/ui/ConfirmModal'
import { SkeletonGroup, SkeletonProfile, SkeletonTable } from '../components/ui/Skeleton'
import Tabs from '../components/ui/Tabs'
import { useAuth } from '../hooks/useAuth'
import { useFetch } from '../hooks/useFetch'
import type { Student, User } from '../types'
import { refObject } from '../utils/refs'
import '../styles/pages.css'
import { useToast, type ToastAction } from '../context/ToastContext'

type Dialog = 'edit' | 'deactivate' | 'reactivate' | null

const StudentDetailPage = () => {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { data, loading, error, refetch } = useFetch<{ student: Student }>(id ? `/students/${id}` : null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const { notify } = useToast()

  // Parents have no student list, so their way back is the dashboard
  const isStaff = user?.role === 'admin' || user?.role === 'teacher'
  const isAdmin = user?.role === 'admin'
  const back = isStaff ? { to: '/students', label: '← Back to students' } : { to: '/dashboard', label: '← Back to dashboard' }

  const student = data?.student
  const name = refObject<User>(student?.userId)?.name ?? 'this student'

  const done = (message: string, action?: ToastAction) => {
    setDialog(null)
    notify(message, 'success', action)
    refetch()
  }

  return (
    <div className="page">
      <Link to={back.to} className="back-link">
        {back.label}
      </Link>
      <header className="page__header">
        <h1 className="page__title">{isStaff || !student ? 'Student Detail' : `${name}'s records`}</h1>
        {student && id && (
          <div className="row-actions">
            <Link to={`/students/${id}/report-card`} className="btn-secondary link-btn">
              Report card
            </Link>
            {isAdmin && (
              <>
                <button type="button" className="btn-secondary" onClick={() => setDialog('edit')}>
                  Edit
                </button>
                {student.isActive ? (
                  <button type="button" className="btn-secondary btn-danger-outline" onClick={() => setDialog('deactivate')}>
                    Deactivate
                  </button>
                ) : (
                  <button type="button" className="btn-primary" onClick={() => setDialog('reactivate')}>
                    Reactivate
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </header>

      {loading && !data && (
        <SkeletonGroup label="Loading student">
          <SkeletonProfile />
          <SkeletonTable rows={5} columns={4} label="Loading records" />
        </SkeletonGroup>
      )}

      {error && (
        <p className="banner banner--error" role="alert">
          {error}
        </p>
      )}

      {student && id && (
        <div className="stack">
          {!student.isActive && (
            <p className="banner banner--info" role="status">
              This student is deactivated: they cannot sign in and are hidden from class lists. Their records are kept.
            </p>
          )}
          <ProfileCard student={student} />
          <Tabs
            ariaLabel="Student records"
            tabs={[
              { id: 'attendance', label: 'Attendance', panel: <AttendanceTab studentId={id} /> },
              { id: 'grades', label: 'Grades', panel: <GradesTab studentId={id} /> },
              {
                id: 'alerts',
                label: 'Alerts',
                panel: <AlertsTab studentId={id} studentName={name} canRaise={isStaff && student.isActive} />,
              },
            ]}
          />
        </div>
      )}

      {dialog === 'edit' && student && <EditStudentModal student={student} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === 'deactivate' && student && (
        <ConfirmModal
          title={`Deactivate ${name}?`}
          confirmLabel="Deactivate"
          busyLabel="Deactivating…"
          danger
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await api.delete(`/students/${student._id}`)
            done(`${name} was deactivated.`, {
              label: 'Undo',
              onClick: async () => {
                try {
                  await api.put(`/students/${student._id}`, { isActive: true })
                  notify(`${name} was reactivated.`)
                  refetch()
                } catch (err) {
                  notify(getErrorMessage(err), 'error')
                }
              },
            })
          }}
        >
          <p>
            {name} will no longer be able to sign in and will be hidden from class lists, attendance registers and grade
            entry. Their attendance, grades and alerts are kept, and you can reactivate them at any time.
          </p>
        </ConfirmModal>
      )}
      {dialog === 'reactivate' && student && (
        <ConfirmModal
          title={`Reactivate ${name}?`}
          confirmLabel="Reactivate"
          busyLabel="Reactivating…"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await api.put(`/students/${student._id}`, { isActive: true })
            done(`${name} was reactivated and can sign in again.`)
          }}
        >
          <p>
            {name} will be able to sign in again and will reappear in class {student.class}-{student.section}.
          </p>
        </ConfirmModal>
      )}
    </div>
  )
}

export default StudentDetailPage
