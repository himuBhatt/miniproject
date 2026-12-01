-- =====================================================================
-- QR Attendance: full schema. Run once in Supabase > SQL Editor.
-- All verification (token signature, expiry, geofence, device binding)
-- runs INSIDE the database, so a modified client cannot bypass it.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Tables ----------
create type user_role as enum ('teacher', 'student');

create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null,
  role        user_role not null default 'student',
  roll_no     text unique,
  device_id   text,                       -- bound on first successful scan
  created_at  timestamptz not null default now()
);

create table courses (
  id          uuid primary key default gen_random_uuid(),
  code        text not null,
  name        text not null,
  teacher_id  uuid not null references profiles(id),
  created_at  timestamptz not null default now(),
  unique (teacher_id, code)
);

create table enrollments (
  course_id   uuid references courses(id) on delete cascade,
  student_id  uuid references profiles(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  primary key (course_id, student_id)
);

create table sessions (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references courses(id) on delete cascade,
  started_at  timestamptz not null default now(),
  ends_at     timestamptz not null,
  room_lat    double precision not null,
  room_lng    double precision not null,
  radius_m    int not null default 75,
  is_active   boolean not null default true
);

-- Secret lives in its own table with NO policies: clients can never read it.
create table session_secrets (
  session_id  uuid primary key references sessions(id) on delete cascade,
  secret      text not null default encode(extensions.gen_random_bytes(32), 'hex')
);

create table attendance (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references sessions(id) on delete cascade,
  student_id  uuid not null references profiles(id) on delete cascade,
  marked_at   timestamptz not null default now(),
  lat         double precision,
  lng         double precision,
  accuracy_m  double precision,
  distance_m  double precision,
  device_id   text,
  unique (session_id, student_id)
);

create table flags (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid references sessions(id) on delete cascade,
  student_id  uuid references profiles(id) on delete cascade,
  reason      text not null,
  details     jsonb,
  created_at  timestamptz not null default now()
);

create index idx_sessions_course     on sessions(course_id);
create index idx_attendance_session  on attendance(session_id);
create index idx_attendance_student  on attendance(student_id);
create index idx_enrollments_student on enrollments(student_id);
create index idx_flags_session       on flags(session_id);

-- ---------- Triggers ----------
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, role, roll_no)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Unnamed'),
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'student'),
    nullif(new.raw_user_meta_data->>'roll_no', '')
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

create or replace function create_session_secret() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  insert into session_secrets (session_id) values (new.id);
  return new;
end $$;

create trigger on_session_created
  after insert on sessions
  for each row execute function create_session_secret();

-- ---------- Row Level Security ----------
alter table profiles        enable row level security;
alter table courses         enable row level security;
alter table enrollments     enable row level security;
alter table sessions        enable row level security;
alter table session_secrets enable row level security;   -- no policies = no access
alter table attendance      enable row level security;
alter table flags           enable row level security;

create policy "profiles readable"   on profiles for select to authenticated using (true);
create policy "own profile update"  on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and role = (select role from profiles where id = auth.uid()));

create policy "courses readable"    on courses for select to authenticated using (true);
create policy "teacher adds course" on courses for insert to authenticated
  with check (teacher_id = auth.uid() and exists (select 1 from profiles where id = auth.uid() and role = 'teacher'));

create policy "own enrollments"     on enrollments for select to authenticated
  using (student_id = auth.uid() or exists (select 1 from courses c where c.id = course_id and c.teacher_id = auth.uid()));
create policy "student enrolls"     on enrollments for insert to authenticated
  with check (student_id = auth.uid());
create policy "student unenrolls"   on enrollments for delete to authenticated
  using (student_id = auth.uid());

create policy "sessions readable"   on sessions for select to authenticated using (true);
create policy "teacher adds session" on sessions for insert to authenticated
  with check (exists (select 1 from courses c where c.id = course_id and c.teacher_id = auth.uid()));
create policy "teacher edits session" on sessions for update to authenticated
  using (exists (select 1 from courses c where c.id = course_id and c.teacher_id = auth.uid()));

-- attendance: read-only for clients. Writes ONLY via mark_attendance().
create policy "student sees own attendance" on attendance for select to authenticated
  using (student_id = auth.uid());
create policy "teacher sees session attendance" on attendance for select to authenticated
  using (exists (select 1 from sessions s join courses c on c.id = s.course_id
                 where s.id = session_id and c.teacher_id = auth.uid()));

create policy "teacher sees flags" on flags for select to authenticated
  using (exists (select 1 from sessions s join courses c on c.id = s.course_id
                 where s.id = session_id and c.teacher_id = auth.uid()));

-- ---------- Helper: Haversine distance in metres ----------
create or replace function haversine_m(lat1 float8, lng1 float8, lat2 float8, lng2 float8)
returns float8 language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  ))
$$;

-- ---------- RPC 1: teacher asks for the current rotating token ----------
-- Token = <session_id>.<20s window number>.<HMAC-SHA256 signature>
create or replace function issue_token(p_session uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_owner  uuid;
  v_secret text;
  v_window bigint;
  v_sig    text;
begin
  select c.teacher_id into v_owner
    from sessions s join courses c on c.id = s.course_id
   where s.id = p_session and s.is_active and s.ends_at > now();

  if v_owner is null or v_owner <> auth.uid() then
    raise exception 'Session not found, ended, or not yours';
  end if;

  select secret into v_secret from session_secrets where session_id = p_session;
  v_window := floor(extract(epoch from now()) / 20);
  v_sig := encode(hmac(p_session::text || ':' || v_window, v_secret, 'sha256'), 'hex');
  return p_session::text || '.' || v_window || '.' || v_sig;
end $$;

-- ---------- RPC 2: student marks attendance ----------
-- Returns jsonb {ok, message, distance_m}. Rejections return normally (not
-- raise) so that the anti-proxy flags we insert are committed.
create or replace function mark_attendance(
  p_token text, p_lat float8, p_lng float8, p_accuracy float8, p_device text
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid       uuid := auth.uid();
  v_role      user_role;
  v_bound     text;
  v_sid       uuid;
  v_win       bigint;
  v_sig       text;
  v_secret    text;
  v_expected  text;
  v_now_win   bigint := floor(extract(epoch from now()) / 20);
  v_sess      sessions%rowtype;
  v_dist      float8;
  v_other     uuid;
  v_inserted  int;
begin
  select role, device_id into v_role, v_bound from profiles where id = v_uid;
  if v_role is distinct from 'student' then
    return jsonb_build_object('ok', false, 'message', 'Only students can mark attendance');
  end if;

  -- 1. Parse token
  begin
    v_sid := split_part(p_token, '.', 1)::uuid;
    v_win := split_part(p_token, '.', 2)::bigint;
    v_sig := split_part(p_token, '.', 3);
  exception when others then
    return jsonb_build_object('ok', false, 'message', 'Invalid QR code');
  end;

  select * into v_sess from sessions where id = v_sid;
  if not found or not v_sess.is_active or v_sess.ends_at <= now() then
    return jsonb_build_object('ok', false, 'message', 'Session is not active');
  end if;

  -- 2. Verify signature
  select secret into v_secret from session_secrets where session_id = v_sid;
  v_expected := encode(hmac(v_sid::text || ':' || v_win, v_secret, 'sha256'), 'hex');
  if v_expected <> v_sig then
    insert into flags (session_id, student_id, reason) values (v_sid, v_uid, 'forged_token');
    return jsonb_build_object('ok', false, 'message', 'Invalid QR code');
  end if;

  -- 3. Expiry: token must be from the current or previous 20s window (max ~40s old)
  if v_now_win - v_win not between 0 and 1 then
    insert into flags (session_id, student_id, reason, details)
    values (v_sid, v_uid, 'expired_token', jsonb_build_object('age_windows', v_now_win - v_win));
    return jsonb_build_object('ok', false, 'message', 'QR expired. Scan the live code on the screen');
  end if;

  -- 4. Enrollment
  if not exists (select 1 from enrollments where course_id = v_sess.course_id and student_id = v_uid) then
    return jsonb_build_object('ok', false, 'message', 'You are not enrolled in this course');
  end if;

  -- 5. Geofence
  if p_accuracy is null or p_accuracy > 150 then
    return jsonb_build_object('ok', false, 'message', 'GPS accuracy too low. Move near a window and retry');
  end if;
  v_dist := haversine_m(p_lat, p_lng, v_sess.room_lat, v_sess.room_lng);
  if v_dist > v_sess.radius_m then
    insert into flags (session_id, student_id, reason, details)
    values (v_sid, v_uid, 'outside_geofence',
            jsonb_build_object('distance_m', round(v_dist::numeric, 1), 'accuracy_m', p_accuracy));
    return jsonb_build_object('ok', false, 'message', 'You are outside the classroom area',
                              'distance_m', round(v_dist::numeric, 1));
  end if;

  -- 6. Device binding: one device per student, one student per device per session
  if p_device is null or length(p_device) < 8 then
    return jsonb_build_object('ok', false, 'message', 'Device check failed');
  end if;
  if v_bound is null then
    update profiles set device_id = p_device where id = v_uid;
  elsif v_bound <> p_device then
    insert into flags (session_id, student_id, reason) values (v_sid, v_uid, 'device_mismatch');
    return jsonb_build_object('ok', false, 'message', 'This account is bound to a different device');
  end if;

  select student_id into v_other from attendance
   where session_id = v_sid and device_id = p_device and student_id <> v_uid limit 1;
  if v_other is not null then
    insert into flags (session_id, student_id, reason, details)
    values (v_sid, v_uid, 'shared_device', jsonb_build_object('other_student', v_other));
    return jsonb_build_object('ok', false, 'message', 'This device already marked someone else');
  end if;

  -- 7. Record (unique constraint blocks duplicates)
  insert into attendance (session_id, student_id, lat, lng, accuracy_m, distance_m, device_id)
  values (v_sid, v_uid, p_lat, p_lng, p_accuracy, v_dist, p_device)
  on conflict (session_id, student_id) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    return jsonb_build_object('ok', true, 'message', 'Already marked present');
  end if;
  return jsonb_build_object('ok', true, 'message', 'Attendance marked',
                            'distance_m', round(v_dist::numeric, 1));
end $$;

-- ---------- RPC 3: teacher's per-course summary ----------
create or replace function course_summary(p_course uuid)
returns table (student_id uuid, full_name text, roll_no text, attended bigint, total bigint, pct numeric)
language sql security definer set search_path = public as $$
  with t as (select count(*)::bigint n from sessions where course_id = p_course),
  att as (
    select a.student_id, count(*)::bigint c
      from attendance a join sessions s on s.id = a.session_id
     where s.course_id = p_course group by a.student_id
  )
  select p.id, p.full_name, p.roll_no, coalesce(att.c, 0), t.n,
         case when t.n = 0 then 0 else round(100.0 * coalesce(att.c, 0) / t.n, 1) end
    from enrollments e
    join profiles p on p.id = e.student_id
    cross join t
    left join att on att.student_id = p.id
   where e.course_id = p_course
     and exists (select 1 from courses c where c.id = p_course and c.teacher_id = auth.uid())
   order by p.roll_no nulls last, p.full_name
$$;

-- ---------- RPC 4: student's own summary across courses ----------
create or replace function my_summary()
returns table (course_id uuid, code text, name text, attended bigint, total bigint, pct numeric)
language sql security definer set search_path = public as $$
  select c.id, c.code, c.name,
         (select count(*) from attendance a join sessions s on s.id = a.session_id
           where s.course_id = c.id and a.student_id = auth.uid()),
         (select count(*) from sessions s where s.course_id = c.id),
         case when (select count(*) from sessions s where s.course_id = c.id) = 0 then 0
              else round(100.0 * (select count(*) from attendance a join sessions s on s.id = a.session_id
                                   where s.course_id = c.id and a.student_id = auth.uid())
                         / (select count(*) from sessions s where s.course_id = c.id), 1) end
    from enrollments e join courses c on c.id = e.course_id
   where e.student_id = auth.uid()
   order by c.code
$$;

grant execute on function issue_token(uuid)                          to authenticated;
grant execute on function mark_attendance(text, float8, float8, float8, text) to authenticated;
grant execute on function course_summary(uuid)                       to authenticated;
grant execute on function my_summary()                               to authenticated;
