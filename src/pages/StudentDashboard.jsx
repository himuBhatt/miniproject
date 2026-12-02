import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export default function StudentDashboard() {
  const { user } = useAuth()
  const [mine, setMine] = useState([])
  const [all, setAll] = useState([])
  const [locations, setLocations] = useState([])
  const [error, setError] = useState('')

  async function load() {
    const [summaryResult, coursesResult, locationsResult] = await Promise.all([
      supabase.rpc('my_summary'),
      supabase.from('courses').select('*').order('code'),
      supabase.from('attendance')
        .select('id, lat, lng, marked_at')
        .not('lat', 'is', null)
        .not('lng', 'is', null)
        .order('marked_at', { ascending: false })
        .limit(5),
    ])
    setMine(summaryResult.data ?? [])
    setAll(coursesResult.data ?? [])
    setLocations(locationsResult.data ?? [])
    const loadError = summaryResult.error || coursesResult.error || locationsResult.error
    setError(loadError?.message ?? '')
  }
  useEffect(() => { load() }, [])

  async function enroll(courseId) {
    setError('')
    const { error } = await supabase.from('enrollments').insert({ course_id: courseId, student_id: user.id })
    if (error) setError(error.message)
    load()
  }

  const enrolledIds = new Set(mine.map((m) => m.course_id))
  const available = all.filter((c) => !enrolledIds.has(c.id))

  return (
    <>
      <div className="row">
        <h1>My attendance</h1>
        <Link className="btn" to="/student/scan">Scan QR</Link>
      </div>

      {error && <p className="error">{error}</p>}
      <section className="card">
        <h2>My recent attendance locations</h2>
        {locations.length === 0 ? (
          <p className="muted">No attendance location recorded yet. Scan an attendance QR to record your coordinates.</p>
        ) : (
          <ul className="plain">
            {locations.map((location) => (
              <li key={location.id}>
                <span>{new Date(location.marked_at).toLocaleString()}</span>
                <span className="muted small">
                  Latitude {location.lat.toFixed(6)}, Longitude {location.lng.toFixed(6)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {mine.length === 0 && <p className="muted">You are not enrolled in any course. Enroll below.</p>}
      <div className="list">
        {mine.map((m) => {
          const low = m.total > 0 && m.pct < 75
          return (
            <div className="card" key={m.course_id}>
              <div className="row">
                <div><strong>{m.code}</strong> <span className="muted">{m.name}</span></div>
                <strong className={low ? 'bad' : 'good'}>{m.pct}%</strong>
              </div>
              <div className="bar"><div className={low ? 'fill bad-bg' : 'fill'} style={{ width: `${Math.min(m.pct, 100)}%` }} /></div>
              <p className="muted small">
                {m.attended} of {m.total} sessions attended.{' '}
                {low && m.total > 0 && `Below 75%: attend the next ${Math.max(0, Math.ceil((0.75 * m.total - m.attended) / 0.25))} sessions in a row to recover.`}
              </p>
            </div>
          )
        })}
      </div>

      <h2>Available courses</h2>
      {error && <p className="error">{error}</p>}
      {available.length === 0 && <p className="muted">No other courses available.</p>}
      <div className="list">
        {available.map((c) => (
          <div className="card row" key={c.id}>
            <div><strong>{c.code}</strong> <span className="muted">{c.name}</span></div>
            <button className="btn ghost" onClick={() => enroll(c.id)}>Enroll</button>
          </div>
        ))}
      </div>
    </>
  )
}
