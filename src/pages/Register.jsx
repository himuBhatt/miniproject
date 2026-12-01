import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Register() {
  const { signUp } = useAuth()
  const nav = useNavigate()
  const [form, setForm] = useState({ full_name: '', email: '', password: '', role: 'student', roll_no: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await signUp(form.email, form.password, {
      full_name: form.full_name,
      role: form.role,
      roll_no: form.role === 'student' ? form.roll_no : '',
    })
    setBusy(false)
    if (error) setError(error.message)
    else nav('/')
  }

  return (
    <form className="card narrow" onSubmit={submit}>
      <h1>Create account</h1>
      <label>Full name<input required value={form.full_name} onChange={set('full_name')} /></label>
      <label>Email<input type="email" required value={form.email} onChange={set('email')} /></label>
      <label>Password<input type="password" minLength={6} required value={form.password} onChange={set('password')} /></label>
      <label>I am a
        <select value={form.role} onChange={set('role')}>
          <option value="student">Student</option>
          <option value="teacher">Teacher</option>
        </select>
      </label>
      {form.role === 'student' && (
        <label>Roll number<input required value={form.roll_no} onChange={set('roll_no')} /></label>
      )}
      {error && <p className="error">{error}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      <p className="muted">Already registered? <Link to="/login">Sign in</Link></p>
    </form>
  )
}
