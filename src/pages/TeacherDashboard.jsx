import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export default function TeacherDashboard() {
  const { user } = useAuth()
  const [courses, setCourses] = useState([])
  const [locations, setLocations] = useState([])
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  async function load() {
    const { data, error: coursesError } = await supabase.from('courses').select('*').eq('teacher_id', user.id).order('created_at')
    if (coursesError) {
      setError(coursesError.message)
      return
    }

    const ownedCourses = data ?? []
    setCourses(ownedCourses)
    if (ownedCourses.length === 0) {
      setLocations([])
      setError('')
      return
    }

    const { data: sessions, error: sessionsError } = await supabase
      .from('sessions')
      .select('course_id, room_lat, room_lng, started_at')
      .in('course_id', ownedCourses.map((course) => course.id))
      .order('started_at', { ascending: false })
    if (sessionsError) {
      setError(sessionsError.message)
      return
    }

    const latestByCourse = new Map()
    for (const session of sessions ?? []) {
      if (!latestByCourse.has(session.course_id)) latestByCourse.set(session.course_id, session)
    }
    setLocations(Array.from(latestByCourse.entries()).map(([courseId, session]) => ({
      courseId,
      ...session,
    })))
    setError('')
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
      {error && <p className="error">{error}</p>}
      {courses.length === 0 && <p className="muted">No courses yet. Add your first course below.</p>}
      <div className="list">
        {courses.map((c) => {
          const location = locations.find((item) => item.courseId === c.id)
          return (
            <div className="card row" key={c.id}>
              <div>
                <strong>{c.code}</strong> <span className="muted">{c.name}</span>
                {location ? (
                  <p className="muted small">
                    Latest session location ({new Date(location.started_at).toLocaleString()}): Latitude {location.room_lat.toFixed(6)}, Longitude {location.room_lng.toFixed(6)}
                  </p>
                ) : <p className="muted small">No session location recorded yet.</p>
                }
              </div>
              <div className="actions">
                <Link className="btn" to={`/teacher/start/${c.id}`}>Start session</Link>
                <Link className="btn ghost" to={`/teacher/course/${c.id}`}>Attendance report</Link>
              </div>
            </div>
          )
        })}
      </div>

      <form className="card" onSubmit={addCourse}>
        <h2>Add course</h2>
        <div className="grid2">
          <label>Course code<input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="CS201" /></label>
          <label>Course name<input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Data Structures" /></label>
        </div>
        <button className="btn">Add course</button>
      </form>
    </>
  )
}
