import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { downloadCsv } from '../lib/csv'

export default function CourseSummary() {
  const { courseId } = useParams()
  const [course, setCourse] = useState(null)
  const [rows, setRows] = useState([])

  useEffect(() => {
    supabase.from('courses').select('*').eq('id', courseId).single().then(({ data }) => setCourse(data))
    supabase.rpc('course_summary', { p_course: courseId }).then(({ data }) => setRows(data ?? []))
  }, [courseId])

  function exportCsv() {
    downloadCsv(`${course?.code ?? 'course'}-attendance.csv`, [
      ['Roll no', 'Name', 'Attended', 'Total', 'Percent'],
      ...rows.map((r) => [r.roll_no, r.full_name, r.attended, r.total, r.pct]),
    ])
  }

  return (
    <>
      <h1>{course ? `${course.code} · attendance report` : 'Attendance report'}</h1>
      <div className="actions">
        <Link className="btn ghost" to="/teacher">Back</Link>
        <button className="btn" onClick={exportCsv} disabled={!rows.length}>Export CSV</button>
      </div>
      <div className="card table-wrap">
        {rows.length === 0 ? (
          <p className="muted">No enrolled students yet.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Roll no</th><th>Name</th><th>Attended</th><th>Total</th><th>%</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.student_id} className={r.pct < 75 && r.total > 0 ? 'low' : ''}>
                  <td>{r.roll_no}</td><td>{r.full_name}</td><td>{r.attended}</td><td>{r.total}</td><td>{r.pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="muted small">Rows in red are below the 75% eligibility line.</p>
    </>
  )
}
