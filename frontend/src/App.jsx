import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'

// Pages
import LandingPage           from './pages/LandingPage'
import LoginPage             from './pages/LoginPage'
import RegisterPage          from './pages/RegisterPage'
import AdminLoginPage        from './pages/AdminLoginPage'
import StudentDashboard      from './pages/StudentDashboard'
import InstructorDashboard   from './pages/InstructorDashboard'
import AdminDashboard        from './pages/AdminDashboard'
import InstructorStatusPage  from './pages/InstructorStatusPage'
import PlaygroundPage        from './pages/PlaygroundPage'
import CoursesPage           from './pages/CoursesPage'
import CourseDetailPage      from './pages/CourseDetailPage'
import CourseManagePage      from './pages/CourseManagePage'
import DataStructuresPage    from './pages/DataStructuresPage'
import ProfilePage           from './pages/ProfilePage'
import NotFoundPage          from './pages/NotFoundPage'

// ── Status-aware instructor gate ──────────────────────────────────────────

const INSTRUCTOR_BLOCKED = ['pending', 'on_hold', 'rejected', 'inactive']

function ProtectedRoute({ children, allowedRoles }) {
  const { user, role, status } = useAuth()

  if (!user) return <Navigate to="/login" replace />

  // Instructor with non-active status → show status page
  if (role === 'instructor' && INSTRUCTOR_BLOCKED.includes(status)) {
    return <InstructorStatusPage />
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}

// ── Route that redirects logged-in users away ─────────────────────────────

function GuestRoute({ children }) {
  const { user } = useAuth()
  return user ? <Navigate to="/dashboard" replace /> : children
}

// ── Picks the right dashboard for the user's role ─────────────────────────

function RoleDashboard() {
  const { role } = useAuth()
  if (role === 'admin')      return <AdminDashboard />
  if (role === 'instructor') return <InstructorDashboard />
  return <StudentDashboard />
}

// ── All routes ────────────────────────────────────────────────────────────

function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/"             element={<LandingPage />} />
      <Route path="/login"        element={<GuestRoute><LoginPage /></GuestRoute>} />
      <Route path="/register"     element={<GuestRoute><RegisterPage /></GuestRoute>} />
      <Route path="/admin/login"  element={<AdminLoginPage />} />

      {/* Protected — any authenticated user */}
      <Route path="/dashboard"    element={<ProtectedRoute><RoleDashboard /></ProtectedRoute>} />
      <Route path="/playground"   element={<ProtectedRoute><PlaygroundPage /></ProtectedRoute>} />
      <Route path="/courses"      element={<ProtectedRoute><CoursesPage /></ProtectedRoute>} />
      <Route path="/courses/:id"  element={<ProtectedRoute><CourseDetailPage /></ProtectedRoute>} />
      <Route path="/ds-lab"       element={<ProtectedRoute><DataStructuresPage /></ProtectedRoute>} />
      <Route path="/profile"      element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

      {/* Role-specific */}
      <Route path="/admin"        element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
      <Route path="/instructor"   element={<ProtectedRoute allowedRoles={['instructor','admin']}><InstructorDashboard /></ProtectedRoute>} />
      <Route path="/instructor/course/:courseId" element={<ProtectedRoute allowedRoles={['instructor','admin']}><CourseManagePage /></ProtectedRoute>} />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </ThemeProvider>
  )
}
