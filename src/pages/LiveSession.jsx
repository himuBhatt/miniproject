import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from '../lib/supabase'

const WINDOW_S = 20

export default function LiveSession() {
  const { sessionId } = useParams()
  const nav = useNavigate()
  const [token, setToken] = useState('')
  const [left, setLeft] = useState(WINDOW_S)
  const [session, setSession] = useState(null)
  const [present, setPresent] = useState([])
  const [flags, setFlags] = useState([])
  const [error, setError] = useState('')
  const lastWindow = useRef(null)

  // Fetch a fresh token whenever a new 20s window starts.
  useEffect(() => {
    let alive = true
    async function tick() {
      const nowS = Date.now() / 1000
      setLeft(Math.ceil(WINDOW_S - (nowS % WINDOW_S)))
      const win = Math.floor(nowS / WINDOW_S)
      if (win !== lastWindow.current) {
        lastWindow.current = win
        const { data, error } = await supabase.rpc('issue_token', { p_session: sessionId })
        if (!alive) return
        if (error) setError(error.message)
        else { setToken(data); setError('') }
      }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => { alive = false; clearInterval(id) }
  }, [sessionId])

  async function refresh() {
    const { data: s } = await supabase.from('sessions').select('*, courses(code, name)').eq('id', sessionId).single()
    setSession(s)
    const { data: a } = await supabase
      .from('attendance')
      .select('marked_at, distance_m, lat, lng, profiles(full_name, roll_no)')
      .eq('session_id', sessionId)
      .order('marked_at', { ascending: false })
    setPresent(a ?? [])
    const { data: f } = await supabase
      .from('flags')
      .select('reason, created_at, profiles(full_name, roll_no)')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
    setFlags(f ?? [])
  }

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 4000)
    return () => clearInterval(id)
  }, [sessionId])

  async function endSession() {
    await supabase.from('sessions').update({ is_active: false }).eq('id', sessionId)
    nav(`/teacher/course/${session.course_id}`)
  }

  const over = session && (!session.is_active || new Date(session.ends_at) <= new Date())

  return (
    <>
      <h1>{session ? `${session.courses.code} · live attendance` : 'Live attendance'}</h1>
      <div className="split">
        <div className="card center">
          {over ? (
            <p className="muted">This session has ended.</p>
          ) : (
            <>
              {token ? <QRCodeSVG value={token} size={280} /> : <p className="muted">Generating code…</p>}
              <p className="countdown">Code changes in {left}s</p>
              <p className="muted small">Students must scan this live code. Screenshots expire in seconds.</p>
            </>
          )}
          {session && (
            <p className="muted small">
              Classroom location: Latitude {session.room_lat.toFixed(6)}, Longitude {session.room_lng.toFixed(6)}
            </p>
          )}
          {error && <p className="error">{error}</p>}
          {!over && <button className="btn danger" onClick={endSession}>End session</button>}
        </div>

        <div className="card">
          <h2>Present ({present.length})</h2>
          {present.length === 0 && <p className="muted">Waiting for students to scan.</p>}
          <ul className="plain">
            {present.map((p, i) => (
              <li key={i}>
                <span>
                  {p.profiles.roll_no} · {p.profiles.full_name}
                  {p.lat != null && p.lng != null && (
                    <span className="muted small">
                      <br />Latitude {p.lat.toFixed(6)}, Longitude {p.lng.toFixed(6)}
                    </span>
                  )}
                </span>
                <span className="muted small">{Math.round(p.distance_m)} m</span>
              </li>
            ))}
          </ul>

          <h2>Blocked attempts ({flags.length})</h2>
          {flags.length === 0 && <p className="muted">No suspicious activity.</p>}
          <ul className="plain">
            {flags.map((f, i) => (
              <li key={i}>
                <span>{f.profiles?.roll_no} · {f.profiles?.full_name}</span>
                <span className="tag">{f.reason.replace('_', ' ')}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  )
}
