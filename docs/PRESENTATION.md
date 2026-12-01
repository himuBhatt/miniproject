# Presentation script (8 slides, about 7 minutes)

| # | Slide | What to say |
|---|-------|-------------|
| 1 | Title | Project name, your name, guide. |
| 2 | Problem | Proxy attendance wastes lecture time and makes records unreliable. Static QR codes get shared on WhatsApp in seconds. |
| 3 | Existing solutions | Manual roll call (slow, proxy), static QR (shareable), biometric (expensive hardware). |
| 4 | Proposed solution | Rotating signed QR plus geofence plus device binding. One sentence, then go to the diagram. |
| 5 | Architecture | Teacher browser, Supabase (Auth, Postgres), student browser. Show the flow: teacher requests token, QR shown, student scans, `mark_attendance()` verifies. |
| 6 | Database | ER diagram from `docs/ER-diagram.md`. Mention 3NF and the unique constraint. |
| 7 | Anti-proxy logic | The 7 checks in README. Say GPS spoofing is possible and name your mitigations. |
| 8 | Demo + future scope | Live demo, then: native app with mock-location detection, BLE beacons, face verification, LMS integration. |

## Live demo order (2 minutes)

1. Teacher laptop: Start session, QR appears and refreshes.
2. Student phone: scan, "Attendance marked", name appears live on teacher screen.
3. Scan again: "Already marked present".
4. Show a screenshot of an old QR: "QR expired". Point at the Blocked attempts list.
5. Attendance report: percentages, red rows, Export CSV.

## Backup plan

Record a 60-second screen capture of the full flow tonight. If wifi or GPS fails in the room, play the video and still explain the checks.
