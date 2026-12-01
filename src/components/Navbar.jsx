import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Navbar() {
  const { profile, signOut } = useAuth()
  if (!profile) return null
  const home = profile.role === 'teacher' ? '/teacher' : '/student'
  return (
    <header className="nav">
      <Link to={home} className="brand">QR Attendance</Link>
      <div className="nav-right">
        <span className="muted">{profile.full_name} ({profile.role})</span>
        <button className="btn ghost" onClick={signOut}>Sign out</button>
      </div>
    </header>
  )
}
