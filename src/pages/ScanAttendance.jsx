import { useState } from 'react'
import { Link } from 'react-router-dom'
import QRScanner from '../components/QRScanner'
import GalleryScan from '../components/GalleryScan'
import { supabase } from '../lib/supabase'
import { getPosition } from '../lib/geo'
import { getDeviceId } from '../lib/device'

export default function ScanAttendance() {
  const [status, setStatus] = useState('scanning') // scanning | checking | done
  const [result, setResult] = useState(null)
  const [position, setPosition] = useState(null)

  async function onScan(text) {
    setStatus('checking')
    try {
      const pos = await getPosition()
      setPosition(pos)
      const { data, error } = await supabase.rpc('mark_attendance', {
        p_token: text,
        p_lat: pos.lat,
        p_lng: pos.lng,
        p_accuracy: pos.accuracy,
        p_device: getDeviceId(),
      })
      if (error) throw error
      setResult(data)
      if (data.ok) setStatus('done')
      else setTimeout(() => setStatus('scanning'), 2500)
    } catch (e) {
      setResult({ ok: false, message: e.message })
      setTimeout(() => setStatus('scanning'), 2500)
    }
  }

  return (
    <div className="card narrow center">
      <h1>Scan attendance QR</h1>
      {status !== 'done' && <QRScanner onScan={onScan} paused={status !== 'scanning'} />}
      {status !== 'done' && (
        <>
          <GalleryScan onScan={onScan} disabled={status !== 'scanning'} />
          <p className="muted small">
            Took a screenshot of the QR? Scan it from your gallery within ~40 seconds, before the code expires.
          </p>
        </>
      )}
      {status === 'checking' && <p className="muted">Checking your location…</p>}
      {position && (
  <p className="muted small">
    Your location: Latitude {position.lat.toFixed(6)},
    Longitude {position.lng.toFixed(6)}
    <br />
    GPS accuracy: ±{Math.round(position.accuracy)} metres
  </p>
)}
      {result && (
        <p className={result.ok ? 'good big' : 'error big'}>{result.message}</p>
      )}
      <Link className="btn ghost" to="/student">Back to dashboard</Link>
    </div>
  )
}
