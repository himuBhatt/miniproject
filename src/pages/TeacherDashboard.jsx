import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export default function TeacherDashboard() {
  const { user } = useAuth()
  const [courses, setCourses] = useState([])
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  async function load() {
    const { data } = await supabase.from('courses').select('*').eq('teacher_id', user.id).order('created_at')
    setCourses(data ?? [])
  }
  useEffect(() => { load() }, [])

  async function addCourse(e) {
    e.preventDefault()
    setError('')
    const { error } = await supabase.from('courses').insert({ code, name, teacher_id: user.id })
    if (error) return setError(error.message)
    setCode(''); setName('')
    load()
  }

  return (
    <>
      <h1>Your courses</h1>
      {courses.length === 0 && <p className="muted">No courses yet. Add your first course below.</p>}
      <div className="list">
        {courses.map((c) => (
          <div className="card row" key={c.id}>
            <div>
              <strong>{c.code}</strong> <span className="muted">{c.name}</span>
            </div>
            <div className="actions">
              <Link className="btn" to={`/teacher/start/${c.id}`}>Start session</Link>
              <Link className="btn ghost" to={`/teacher/course/${c.id}`}>Attendance report</Link>
            </div>
          </div>
        ))}
      </div>

      <form className="card" onSubmit={addCourse}>
        <h2>Add course</h2>
        <div className="grid2">
          <label>Course code<input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="CS201" /></label>
          <label>Course name<input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Data Structures" /></label>
        </div>
        {error && <p className="error">{error}</p>}
        <button className="btn">Add course</button>
      </form>
    </>
  )
}
