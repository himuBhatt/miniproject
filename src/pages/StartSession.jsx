import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { getPosition } from '../lib/geo'

export default function StartSession() {
  const { courseId } = useParams()
  const nav = useNavigate()
  const [pos, setPos] = useState(null)
  const [radius, setRadius] = useState(75)
  const [minutes, setMinutes] = useState(10)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function locate() {
    setError('')
    try { setPos(await getPosition()) } catch (e) { setError(e.message) }
  }

  async function start() {
    setBusy(true)
    setError('')
    const ends_at = new Date(Date.now() + minutes * 60000).toISOString()
    const { data, error } = await supabase
      .from('sessions')
      .insert({ course_id: courseId, ends_at, room_lat: pos.lat, room_lng: pos.lng, radius_m: radius })
      .select()
      .single()
    setBusy(false)
    if (error) return setError(error.message)
    nav(`/teacher/session/${data.id}`)
  }

  return (
    <div className="card narrow">
      <h1>Start attendance session</h1>
      <p className="muted">Stand in the classroom first. Your location becomes the centre of the geofence.</p>
      <button className="btn ghost" onClick={locate}>{pos ? 'Update my location' : 'Use my current location'}</button>
      {pos && <p>Location set (±{Math.round(pos.accuracy)} m)</p>}
      <div className="grid2">
        <label>Geofence radius (m)<input type="number" min="20" max="500" value={radius} onChange={(e) => setRadius(+e.target.value)} /></label>
        <label>Session length (min)<input type="number" min="1" max="120" value={minutes} onChange={(e) => setMinutes(+e.target.value)} /></label>
      </div>
      {error && <p className="error">{error}</p>}
      <button className="btn" disabled={!pos || busy} onClick={start}>{busy ? 'Starting…' : 'Start session'}</button>
    </div>
  )
}
