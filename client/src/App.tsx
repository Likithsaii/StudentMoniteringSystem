import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/layout/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import { ROUTE_ROLES } from './config/access'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import AccountPage from './pages/AccountPage'
import AlertsPage from './pages/AlertsPage'
import ApprovalsPage from './pages/ApprovalsPage'
import AttendancePage from './pages/AttendancePage'
import ClassesPage from './pages/ClassesPage'
import DashboardPage from './pages/DashboardPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import GradesPage from './pages/GradesPage'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import ReportCardPage from './pages/ReportCardPage'
import ReportsPage from './pages/ReportsPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import SignupPage from './pages/SignupPage'
import StudentDetailPage from './pages/StudentDetailPage'
import StudentsPage from './pages/StudentsPage'
import './styles/globals.css'
import './styles/layout.css'
import './styles/ui.css'
import './styles/dashboard.css'
import './styles/pages.css'
import './styles/feedback.css'
import './styles/experience-staff.css'
import './styles/experience-student.css'
import './styles/experience-parent.css'

const App = () => (
  <AuthProvider>
    <ToastProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<ProtectedRoute />}>
          {/* Report cards are full-page print views, outside the Navbar + Sidebar shell */}
          <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.reportCard} />}>
            <Route path="/students/:id/report-card" element={<ReportCardPage />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.myReportCard} />}>
            <Route path="/report-card" element={<ReportCardPage />} />
          </Route>

          <Route element={<Layout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/account" element={<AccountPage />} />

            <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.students} />}>
              <Route path="/students" element={<StudentsPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.studentDetail} />}>
              <Route path="/students/:id" element={<StudentDetailPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.attendance} />}>
              <Route path="/attendance" element={<AttendancePage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.grades} />}>
              <Route path="/grades" element={<GradesPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.alerts} />}>
              <Route path="/alerts" element={<AlertsPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.reports} />}>
              <Route path="/reports" element={<ReportsPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.classes} />}>
              <Route path="/classes" element={<ClassesPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.approvals} />}>
              <Route path="/approvals" element={<ApprovalsPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
    </ToastProvider>
  </AuthProvider>
)

export default App
