# QR Attendance: rotating QR + geofencing

Proxy-proof classroom attendance. The teacher's screen shows a QR that changes every 20 seconds. Students scan it in a web app, and the **database** verifies the signature, expiry, location and device before marking them present.

## Folder structure

```
qr-attendance/
├── supabase/schema.sql        Tables, RLS policies, verification functions (run once)
├── src/
│   ├── main.jsx, App.jsx      Entry + role-based routing
│   ├── index.css              All styles
│   ├── context/AuthContext    Login state + profile (teacher/student)
│   ├── lib/                   supabase client, geolocation, device id, csv export
│   ├── components/            Navbar, ProtectedRoute, QRScanner
│   └── pages/
│       ├── Login, Register
│       ├── TeacherDashboard   Courses
│       ├── StartSession       Set geofence centre, radius, duration
│       ├── LiveSession        Rotating QR, live present list, blocked attempts
│       ├── CourseSummary      Per-student %, red below 75%, CSV export
│       ├── StudentDashboard   Enroll, attendance %, recovery hint
│       └── ScanAttendance     Camera scan + GPS + submit
└── docs/                      ER diagram, presentation script, viva Q&A
```

## Setup (15 minutes)

1. Create a free project at supabase.com.
2. Supabase > **SQL Editor** > paste all of `supabase/schema.sql` > Run.
3. Supabase > **Authentication > Providers > Email**: turn **off** "Confirm email" (so demo signups work instantly).
4. Copy `.env.example` to `.env` and fill in the Project URL and anon key (Settings > API).
5. `npm install` then `npm run dev`.

## Demo setup (important)

- **Camera and GPS need HTTPS** on phones. `localhost` works on your laptop, but a phone hitting `http://192.168.x.x:5173` will be blocked. Easiest fix: deploy to Vercel/Netlify (free), add the two env vars there, and open the https link on your phone.
- Use two devices: laptop as teacher (shows QR), phone as student (scans).
- Create accounts beforehand: 1 teacher, 3+ students. Enroll students in a course.

## How verification works (all inside `mark_attendance()`)

1. Token = `session_id.window.HMAC-SHA256`, signed with a per-session secret the client never sees.
2. Token must be from the current or previous 20s window (max about 40s old).
3. Student must be enrolled.
4. Haversine distance from the classroom point must be within the radius, and GPS accuracy must be 150 m or better.
5. Device binding: one device per account, one account per device per session.
6. Unique constraint (session, student) blocks duplicates.
7. Every rejection is written to `flags` so the teacher sees blocked attempts live.

## Known limitations (say these in your presentation)

- Browser GPS can be spoofed on rooted/jailbroken phones or with mock-location apps. Mitigations here are accuracy limits, device binding and anomaly flags. Production fix: native app with mock-location detection or Wi-Fi/BLE beacon check.
- Indoor GPS can be inaccurate, so keep the radius at 50-100 m.
- Device ID is stored in the browser, so clearing site data resets it. Teacher can review flags.
