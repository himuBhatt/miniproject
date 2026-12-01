import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
import Register from './pages/Register'
import TeacherDashboard from './pages/TeacherDashboard'
import StartSession from './pages/StartSession'
import LiveSession from './pages/LiveSession'
import CourseSummary from './pages/CourseSummary'
import StudentDashboard from './pages/StudentDashboard'
import ScanAttendance from './pages/ScanAttendance'

function Home() {
  const { user, profile, loading } = useAuth()
  if (loading) return <p className="muted center">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (!profile) return <p className="muted center">Loading profile…</p>
  return <Navigate to={profile.role === 'teacher' ? '/teacher' : '/student'} replace />
}

export default function App() {
  return (
    <>
      <Navbar />
      <main className="page">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route path="/teacher" element={<ProtectedRoute role="teacher"><TeacherDashboard /></ProtectedRoute>} />
          <Route path="/teacher/start/:courseId" element={<ProtectedRoute role="teacher"><StartSession /></ProtectedRoute>} />
          <Route path="/teacher/session/:sessionId" element={<ProtectedRoute role="teacher"><LiveSession /></ProtectedRoute>} />
          <Route path="/teacher/course/:courseId" element={<ProtectedRoute role="teacher"><CourseSummary /></ProtectedRoute>} />

          <Route path="/student" element={<ProtectedRoute role="student"><StudentDashboard /></ProtectedRoute>} />
          <Route path="/student/scan" element={<ProtectedRoute role="student"><ScanAttendance /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  )
}
