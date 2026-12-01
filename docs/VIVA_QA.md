# Likely viva questions

**Why not a static QR?** It can be forwarded to absent friends. Ours changes every 20s and is HMAC-signed, so it can't be forged or reused.

**Can a student screenshot the QR and send it?** The token is accepted only for about 40 seconds, so a forwarded image is dead on arrival. They would also have to be inside the geofence.

**Can GPS be spoofed?** Yes, on rooted phones with mock-location apps. We reduce this with accuracy limits, device binding and flagged anomalies. A native app or BLE beacons would close the gap.

**Why verify in the database, not the frontend?** Anything in the browser can be modified. The signature check, geofence and device rules run in a Postgres function; clients have no insert permission on attendance.

**How is the QR secure?** HMAC-SHA256 over session id and time window using a per-session secret stored in a table with no client access.

**What is the Haversine formula?** Great-circle distance between two lat/lng points on a sphere (Earth radius 6,371 km). Used to compare the student's location with the classroom point.

**What if GPS is inaccurate indoors?** We reject readings worse than 150 m accuracy and recommend a 50-100 m radius.

**Which normal form is your schema?** 3NF. Enrollments is a junction table, no transitive dependencies.

**How do you stop duplicate marking?** Unique constraint on (session_id, student_id) plus `on conflict do nothing`.

**What is RLS?** Row Level Security: Postgres policies that decide which rows each user can read or write, enforced even if the client is tampered with.

**Scalability?** Indexes on session, student and course keys; token generation is one HMAC per 20s per session; Supabase scales vertically.

**Future scope?** BLE beacon proximity, face match, LMS/ERP integration, push notifications for low attendance.
