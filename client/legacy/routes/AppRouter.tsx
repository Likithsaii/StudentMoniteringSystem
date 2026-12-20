import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from '../components/common/ProtectedRoute'
import LoadingSpinner from '../components/common/LoadingSpinner'
import { Role } from '../types'

// Lazy-loaded pages — reduces initial bundle size
const LoginPage           = lazy(() => import('../pages/auth/LoginPage'))
const AdminDashboard      = lazy(() => import('../pages/admin/AdminDashboard'))
const TeacherDashboard    = lazy(() => import('../pages/teacher/TeacherDashboard'))
const StudentDashboard    = lazy(() => import('../pages/student/StudentDashboard'))
const ParentDashboard     = lazy(() => import('../pages/parent/ParentDashboard'))

const AppRouter = () => (
  <BrowserRouter>
    <Suspense fallback={<LoadingSpinner fullPage />}>
      <Routes>
        {/* Public */}
        <Route path="/login" element={<LoginPage />} />

        {/* Admin */}
        <Route element={<ProtectedRoute allowedRoles={[Role.ADMIN]} />}>
          <Route path="/admin" element={<AdminDashboard />} />
        </Route>

        {/* Teacher */}
        <Route element={<ProtectedRoute allowedRoles={[Role.TEACHER]} />}>
          <Route path="/teacher" element={<TeacherDashboard />} />
        </Route>

        {/* Student */}
        <Route element={<ProtectedRoute allowedRoles={[Role.STUDENT]} />}>
          <Route path="/student" element={<StudentDashboard />} />
        </Route>

        {/* Parent */}
        <Route element={<ProtectedRoute allowedRoles={[Role.PARENT]} />}>
          <Route path="/parent" element={<ParentDashboard />} />
        </Route>

        {/* Catch-all */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/unauthorized" element={<div style={{ padding: '2rem' }}>403 — Not authorised</div>} />
        <Route path="*" element={<div style={{ padding: '2rem' }}>404 — Page not found</div>} />
      </Routes>
    </Suspense>
  </BrowserRouter>
)

export default AppRouter
