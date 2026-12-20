import { useState } from 'react'
import AdminView from '../components/dashboard/AdminView'
import ParentView from '../components/dashboard/ParentView'
import StudentView from '../components/dashboard/StudentView'
import TeacherView from '../components/dashboard/TeacherView'
import WelcomeHint from '../components/ui/WelcomeHint'
import { SkeletonChart, SkeletonGroup, SkeletonStatCards } from '../components/ui/Skeleton'
import { useAuth } from '../hooks/useAuth'
import { useFetch } from '../hooks/useFetch'
import type { DashboardData } from '../types'
import '../styles/dashboard.css'

const DashboardPage = () => {
  const { user } = useAuth()
  // Only parents choose a child. Until they do, the server shows the first one.
  const [childId, setChildId] = useState<string | null>(null)

  const url = user?.role === 'parent' && childId ? `/dashboard?studentId=${childId}` : '/dashboard'
  const { data, loading, error, refetch } = useFetch<DashboardData>(url)

  return (
    <div className="dashboard">
      <header className="page-header">
        <h1>Dashboard</h1>
        {user && <p className="page-header__subtitle">Welcome back, {user.name}</p>}
      </header>

      {user && <WelcomeHint role={user.role} />}

      {error && (
        <div className="dashboard-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn-secondary" onClick={refetch}>
            Try again
          </button>
        </div>
      )}

      {/* Placeholders only on the first load. When a parent switches child, the old data stays until the new arrives */}
      {loading && !data && (
        <SkeletonGroup label="Loading dashboard">
          <SkeletonStatCards count={user?.role === 'admin' ? 5 : 3} />
          <div className={user?.role === 'admin' ? 'chart-grid' : 'chart-grid chart-grid--single'}>
            <SkeletonChart />
            {user?.role === 'admin' && <SkeletonChart />}
          </div>
        </SkeletonGroup>
      )}

      {data && (
        <div className={loading ? 'dashboard__content is-refreshing' : 'dashboard__content'} aria-busy={loading}>
          {data.role === 'admin' && <AdminView data={data} />}
          {data.role === 'teacher' && <TeacherView data={data} />}
          {data.role === 'student' &&
            (data.hasProfile ? (
              <StudentView
                stats={data.stats}
                gradesBySubject={data.gradesBySubject}
                gradeDetails={data.gradeDetails}
                attendanceByCourse={data.attendanceByCourse}
              />
            ) : (
              <p className="dashboard-note">
                Your account is not linked to a student profile yet. Please contact the school administrator.
              </p>
            ))}
          {data.role === 'parent' && <ParentView data={data} onSelectChild={setChildId} />}
        </div>
      )}
    </div>
  )
}

export default DashboardPage
