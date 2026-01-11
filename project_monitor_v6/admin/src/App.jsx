import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import OverviewPage from './pages/OverviewPage'
import DashboardPage from './pages/DashboardPage'
import FlaglistPage from './pages/FlaglistPage'
import SubmissionDetailPage from './pages/SubmissionDetailPage'
import StudentSubmissionsPage from './pages/StudentSubmissionsPage'
import SettingsPage from './pages/SettingsPage'
import ThresholdPage from './pages/ThresholdPage'
import AutoReportPage from './pages/AutoReportPage'
import AdminsPage from './pages/AdminsPage'
import BuildsPage from './pages/BuildsPage'
import RegistrationsPage from './pages/RegistrationsPage'
import IPWhitelistPage from './pages/IPWhitelistPage'
import BSSIDPoolPage from './pages/BSSIDPoolPage'
import AdminLogsPage from './pages/AdminLogsPage'
import PermissionRequestsPage from './pages/PermissionRequestsPage'

// Protected Route wrapper
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <Layout>{children}</Layout>
}

// Public Route wrapper (redirects to dashboard if already logged in)
function PublicRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}

export default function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route 
        path="/login" 
        element={
          <PublicRoute>
            <LoginPage />
          </PublicRoute>
        } 
      />

      {/* Protected Routes */}
      <Route 
        path="/overview" 
        element={
          <ProtectedRoute>
            <OverviewPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/flaglist" 
        element={
          <ProtectedRoute>
            <FlaglistPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/submission/:id" 
        element={
          <ProtectedRoute>
            <SubmissionDetailPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/student-submissions" 
        element={
          <ProtectedRoute>
            <StudentSubmissionsPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/settings" 
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/threshold" 
        element={
          <ProtectedRoute>
            <ThresholdPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/auto-report" 
        element={
          <ProtectedRoute>
            <AutoReportPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admins" 
        element={
          <ProtectedRoute>
            <AdminsPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/builds" 
        element={
          <ProtectedRoute>
            <BuildsPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/registrations" 
        element={
          <ProtectedRoute>
            <RegistrationsPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/ip-whitelist" 
        element={
          <ProtectedRoute>
            <IPWhitelistPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/bssid-pools" 
        element={
          <ProtectedRoute>
            <BSSIDPoolPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/admin-logs" 
        element={
          <ProtectedRoute>
            <AdminLogsPage />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/permission-requests" 
        element={
          <ProtectedRoute>
            <PermissionRequestsPage />
          </ProtectedRoute>
        } 
      />

      {/* Redirect root to overview */}
      <Route path="/" element={<Navigate to="/overview" replace />} />

      {/* 404 - Redirect to overview */}
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
  )
}
