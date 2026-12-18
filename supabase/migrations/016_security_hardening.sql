-- ==========================================================================
-- 016 — Security hardening (audit of 2026-12-18, phase 2)
-- ==========================================================================
-- DRAFT — NOT APPLIED. Review first, then run AFTER 001–015, once, in the
-- Supabase SQL editor (the whole file). Safe to run again: every statement is
-- "if not exists" / "or replace" / "drop … if exists".
--
-- Nothing in this file deletes or changes a stored row.
--
-- What it does
--   1. calendar_announcements.link must be a page of this site ("/…") or an
--      https address. The back-office form and the website already check
--      this; now the database refuses it too (a link written straight
--      through the API could otherwise hold "javascript:…").
--   2. site_media.mime_type no longer accepts image/svg+xml. The bucket never
--      accepted SVG (006); the table's list was simply wider than the bucket.
--   3. track_status(ref) is throttled. /track is open to everyone, and a
--      reference number is the only secret a whistleblowing report has. After
--      20 lookups that find nothing for the same kind + day (e.g. "WB-261218")
--      within 15 minutes, the function answers {"throttled": true} for that
--      kind + day until the window passes. The website already shows such an
--      answer as "cannot check right now, please try again later".
--        - It counts by kind + day, not by visitor: the database cannot see a
--          trustworthy IP address. A real per-IP limit belongs in the Edge
--          Function planned for the public forms.
--        - Trade-off: while someone is guessing numbers of one day, people who
--          really submitted on that day wait up to 15 minutes. Nothing is
--          lost and no status changes.
--   4. Access log. admin_audit_logs (009) only records changes. This adds
--      three read events, written by admin_log_access():
--        view      a whistleblowing report was opened / a resume was viewed
--        download  a resume was downloaded
--        export    a CSV of applications or contact messages was exported
--      The back office calls it when a staff member does one of these. It is
--      a record of normal use, not a control: the rows themselves are still
--      read with a plain query that row level security allows, so someone
--      calling the API by hand is not logged. Sign-ins are already recorded
--      by Supabase itself (Dashboard → Authentication → Audit Logs).
--
-- Not in this file (needs a decision or another tool)
--   - Retention / automatic deletion of old submissions and resumes. Resume
--     files must be removed through the Storage API (Supabase blocks direct
--     deletes on storage.objects), so the purge belongs in a scheduled Edge
--     Function, once the retention periods are decided.
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. calendar_announcements.link — a site path or https only
-- --------------------------------------------------------------------------
-- NOT VALID: enforced for every new or edited row from now on, without failing
-- this migration if an old row breaks the rule. To see such rows:
--   select id, date, title, link from public.calendar_announcements
--    where link is not null and link <> ''
--      and link !~ '^(/(?!/)|https://)[^\s<>"''\\]*$';
-- After fixing them (or if there are none), optionally run:
--   alter table public.calendar_announcements validate constraint calendar_announcements_link_safe;
alter table public.calendar_announcements drop constraint if exists calendar_announcements_link_safe;
alter table public.calendar_announcements add constraint calendar_announcements_link_safe
  check (link is null or link = '' or link ~ '^(/(?!/)|https://)[^\s<>"''\\]*$') not valid;

-- --------------------------------------------------------------------------
-- 2. site_media.mime_type — the same list as the bucket (no SVG)
-- --------------------------------------------------------------------------
-- NOT VALID for the same reason. To see rows that still say SVG:
--   select slot, path from public.site_media where mime_type = 'image/svg+xml';
alter table public.site_media drop constraint if exists site_media_mime_type_check;
alter table public.site_media add constraint site_media_mime_type_check check (
  mime_type is null
  or mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm', 'application/pdf')
) not valid;

-- --------------------------------------------------------------------------
-- 3. track_status: throttle guessing
-- --------------------------------------------------------------------------
create table if not exists public.track_status_attempts (
  id           bigint generated always as identity primary key,
  -- kind + day of the number that was not found, e.g. 'WB-261218'. Never the full number.
  ref_key      text        not null check (ref_key ~ '^(JOB|CT|WB)-[0-9]{6}$'),
  attempted_at timestamptz not null default now()
);

create index if not exists track_status_attempts_idx
  on public.track_status_attempts (ref_key, attempted_at desc);

comment on table public.track_status_attempts is
  'Failed /track lookups by reference number (kind + day only) — used by track_status() to throttle guessing.';

-- Nobody reads or writes this table directly; only track_status() (definer) does
alter table public.track_status_attempts enable row level security;
revoke all on public.track_status_attempts from public, anon, authenticated;

-- Same answers as in 012. New: VOLATILE (it records failed lookups) and the
-- throttle at the top. A throttled call looks up nothing at all.
create or replace function public.track_status(ref text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  code text := upper(btrim(coalesce(ref, '')));
  key text;
  result jsonb;
begin
  if code !~ '^(JOB|CT|WB)-[0-9]{6}-[2-9A-HJ-NP-Z]{6}$' then
    return null;
  end if;

  key := split_part(code, '-', 1) || '-' || split_part(code, '-', 2);
  if (select count(*) from public.track_status_attempts t
       where t.ref_key = key and t.attempted_at > now() - interval '15 minutes') >= 20 then
    return jsonb_build_object('throttled', true);
  end if;

  if code like 'JOB-%' then
    select jsonb_build_object(
             'kind', 'job',
             'ref', a.application_no,
             'status', case a.status::text
                         when 'interview' then 'interview'
                         when 'passed' then 'decided'
                         when 'rejected' then 'ended'
                         else 'new'
                       end,
             'created_at', a.created_at,
             'updated_at', a.updated_at,
             'note', nullif(btrim(coalesce(a.public_note, '')), ''))
      into result
      from public.job_applications a
     where a.application_no = code;
  elsif code like 'CT-%' then
    select jsonb_build_object(
             'kind', 'contact',
             'ref', c.ticket_no,
             'status', case c.status::text
                         when 'in_progress' then 'in_progress'
                         when 'resolved' then 'resolved'
                         else 'new'
                       end,
             'created_at', c.created_at,
             'updated_at', case when c.status::text = 'spam' then c.created_at else c.updated_at end,
             'note', case when c.status::text = 'spam' then null else nullif(btrim(coalesce(c.public_note, '')), '') end)
      into result
      from public.contact_submissions c
     where c.ticket_no = code;
  else
    select jsonb_build_object(
             'kind', 'complaint',
             'ref', w.ticket_no,
             'status', case w.status::text
                         when 'reviewing' then 'reviewing'
                         when 'resolved' then 'closed'
                         when 'dismissed' then 'closed'
                         else 'new'
                       end,
             'created_at', w.created_at,
             'updated_at', w.updated_at,
             'note', nullif(btrim(coalesce(w.public_note, '')), ''))
      into result
      from public.complaint_submissions w
     where w.ticket_no = code;
  end if;

  if result is null then
    insert into public.track_status_attempts (ref_key) values (key);
    delete from public.track_status_attempts where attempted_at < now() - interval '1 day';
  end if;

  return result;
end;
$$;

-- Grants are kept by "create or replace"; stated again so this file stands on its own
revoke all on function public.track_status(text) from public, anon, authenticated;
grant execute on function public.track_status(text) to anon, authenticated;

-- --------------------------------------------------------------------------
-- 4. Access log: view / download / export
-- --------------------------------------------------------------------------
alter table public.admin_audit_logs drop constraint if exists admin_audit_logs_action_check;
alter table public.admin_audit_logs add constraint admin_audit_logs_action_check
  check (action in ('create', 'update', 'delete', 'status', 'view', 'download', 'export'));

-- One function for every read event. The caller names the event and the
-- record; the wording of the log line and the actor are decided HERE, so a
-- caller cannot write free text into the log or log on someone else's behalf.
--   p_event  complaint_view | resume_view | resume_download |
--            applications_export | contacts_export
--   p_ref    WB-… ticket (complaint_view) or JOB-… number (resume_*)
--   p_count  number of rows in the file (…_export)
-- A caller may only log what its role may read: complaints = super admin,
-- applications = HR roles, contact messages = inbox roles. A viewer (015) has
-- none of these and is refused.
create or replace function public.admin_log_access(p_event text, p_ref text default null, p_count integer default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  code text := upper(btrim(coalesce(p_ref, '')));
  n integer := greatest(0, least(coalesce(p_count, 0), 100000));
  who text;
  cat text;
  act text;
  ent text;
  msg text;
begin
  if actor is null or not public.is_staff() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if p_event = 'complaint_view' then
    if not public.is_admin() then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    select w.id::text into ent from public.complaint_submissions w where w.ticket_no = code;
    if ent is null then
      return;
    end if;
    cat := 'inbox'; act := 'view';
    msg := 'เปิดอ่าน เรื่องร้องเรียน: ' || code;
  elsif p_event in ('resume_view', 'resume_download') then
    if not public.can_hr() then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    select a.id::text into ent from public.job_applications a
     where a.application_no = code and a.attachment_path is not null;
    if ent is null then
      return;
    end if;
    cat := 'applications';
    if p_event = 'resume_view' then
      act := 'view';     msg := 'เปิดดูเรซูเม่ของใบสมัคร: ' || code;
    else
      act := 'download'; msg := 'ดาวน์โหลดเรซูเม่ของใบสมัคร: ' || code;
    end if;
  elsif p_event = 'applications_export' then
    if not public.can_hr() then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    cat := 'applications'; act := 'export';
    msg := 'ส่งออกไฟล์ CSV ใบสมัครงาน: ' || n || ' รายการ';
  elsif p_event = 'contacts_export' then
    if not public.can_inbox() then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    cat := 'inbox'; act := 'export';
    msg := 'ส่งออกไฟล์ CSV ข้อความติดต่อ: ' || n || ' รายการ';
  else
    raise exception 'CSG_BAD_EVENT: unknown event' using errcode = 'P0001';
  end if;

  -- Opening the same record again within two minutes is one event, not many
  if exists (
    select 1 from public.admin_audit_logs l
     where l.actor_id = actor and l.action = act and l.detail = msg
       and l.created_at > now() - interval '2 minutes'
  ) then
    return;
  end if;

  who := coalesce(
    nullif((select auth.jwt()) ->> 'email', ''),
    (select u.email::text from auth.users u where u.id = actor),
    'unknown'
  );

  insert into public.admin_audit_logs (actor_id, actor_email, category, action, entity_id, detail)
  values (actor, left(who, 320), cat, act, left(ent, 80), left(msg, 500));
end;
$$;

revoke all on function public.admin_log_access(text, text, integer) from public, anon, authenticated;
grant execute on function public.admin_log_access(text, text, integer) to authenticated;

-- Ask PostgREST to pick up the new function straight away
notify pgrst, 'reload schema';

-- --------------------------------------------------------------------------
-- After running this migration
--   • /track: type a well-formed number that does not exist (e.g.
--     WB-260101-ABCDEF) 21 times in a row — the 21st answer must be the
--     "cannot check right now" message, and a real number of another day must
--     still open.
--   • /admin/inbox → เรื่องร้องเรียน → open a report, then /admin/audit-logs:
--     a line "เปิดอ่าน เรื่องร้องเรียน: WB-…" must appear.
--   • A viewer (015) cannot open reports, resumes or exports, so the back
--     office never calls admin_log_access for one; a call made by hand must
--     answer "not allowed".
-- ==========================================================================
