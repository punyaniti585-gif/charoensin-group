-- ==========================================================================
-- 009 — Roles per department (RBAC), staff management and the audit log
-- ==========================================================================
-- Run AFTER 001–008, once, in the Supabase SQL editor (the whole file).
-- Safe to run again: every statement is "if not exists" / "or replace" /
-- "drop … if exists".
--
-- What it does
--   1. Three new roles next to the two old ones:
--        super_admin  everything, incl. whistleblowing reports, staff, audit log
--        hr           job applications + job positions
--        content      news + calendar + site content (texts, pictures, files)
--      The old roles keep working exactly as before:
--        admin      = same as super_admin
--        assistant  = everything except complaints, deletes, staff, audit log
--   2. user_roles gets a name, a job title and an "active" switch. A suspended
--      account keeps its row but has no rights at all.
--   3. RESTRICTIVE policies narrow each table to the department that owns it.
--      They are ANDed with the policies from 001–008, so nothing that was
--      closed before is opened by this file.
--   4. admin_list_users() / admin_add_user(): staff management without the
--      service-role key. An account must already exist in Supabase Auth
--      (Dashboard → Authentication → Users → Add user); this only gives it a role.
--   5. admin_audit_logs + triggers: every create / edit / delete / status
--      change made by a signed-in staff member is written by the DATABASE.
--      Nobody can insert, change or delete a log row through the API.
--
-- NOTE on the enum: the new values are only compared as text in this file
-- (role::text), because Postgres does not allow a value added by ALTER TYPE
-- to be used as an enum literal inside the same transaction.
-- ==========================================================================

alter type public.app_role add value if not exists 'super_admin';
alter type public.app_role add value if not exists 'hr';
alter type public.app_role add value if not exists 'content';

-- --------------------------------------------------------------------------
-- 1. user_roles: profile columns + active switch
-- --------------------------------------------------------------------------
alter table public.user_roles add column if not exists full_name      text;
alter table public.user_roles add column if not exists position_title text;
alter table public.user_roles add column if not exists active         boolean not null default true;
alter table public.user_roles add column if not exists updated_at     timestamptz not null default now();

alter table public.user_roles drop constraint if exists user_roles_full_name_len;
alter table public.user_roles add  constraint user_roles_full_name_len check (full_name is null or char_length(full_name) <= 120);
alter table public.user_roles drop constraint if exists user_roles_position_len;
alter table public.user_roles add  constraint user_roles_position_len check (position_title is null or char_length(position_title) <= 120);

-- --------------------------------------------------------------------------
-- 2. Role checks (SECURITY DEFINER: they read user_roles past its own RLS)
-- --------------------------------------------------------------------------
-- Same signature as in 001; now also requires the account to be active.
create or replace function public.has_role(wanted public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = wanted and active
  );
$$;

-- The caller's role as text, or null (no role / suspended)
create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role::text from public.user_roles
  where user_id = (select auth.uid()) and active;
$$;

-- Highest level: everything, incl. complaints, deletes, staff and the audit log
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select coalesce(public.current_app_role() in ('admin', 'super_admin'), false); $$;

-- Any active back-office account
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select public.current_app_role() is not null; $$;

-- Job applications, resumes and job positions
create or replace function public.can_hr()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select coalesce(public.current_app_role() in ('admin', 'super_admin', 'assistant', 'hr'), false); $$;

-- News, calendar, site texts and site files
create or replace function public.can_content()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select coalesce(public.current_app_role() in ('admin', 'super_admin', 'assistant', 'content'), false); $$;

-- Contact messages (whistleblowing reports stay is_admin() only)
create or replace function public.can_inbox()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select coalesce(public.current_app_role() in ('admin', 'super_admin', 'assistant'), false); $$;

revoke all on function public.current_app_role(), public.can_hr(), public.can_content(), public.can_inbox() from public, anon, authenticated;
grant execute on function public.current_app_role(), public.can_hr(), public.can_content(), public.can_inbox() to authenticated;

-- --------------------------------------------------------------------------
-- 3. Department boundaries — RESTRICTIVE policies (ANDed with 001–008)
-- --------------------------------------------------------------------------
-- Only the `authenticated` role is restricted. Visitors (anon) keep exactly
-- the policies they had: read published rows, submit forms, upload a resume.

-- HR: job_positions
drop policy if exists "rbac positions: read" on public.job_positions;
create policy "rbac positions: read" on public.job_positions
  as restrictive for select to authenticated using (published or public.can_hr());
drop policy if exists "rbac positions: insert" on public.job_positions;
create policy "rbac positions: insert" on public.job_positions
  as restrictive for insert to authenticated with check (public.can_hr());
drop policy if exists "rbac positions: update" on public.job_positions;
create policy "rbac positions: update" on public.job_positions
  as restrictive for update to authenticated using (public.can_hr()) with check (public.can_hr());

-- HR: job_applications (INSERT is left alone — that is the public form)
drop policy if exists "rbac applications: read" on public.job_applications;
create policy "rbac applications: read" on public.job_applications
  as restrictive for select to authenticated using (public.can_hr());
drop policy if exists "rbac applications: update" on public.job_applications;
create policy "rbac applications: update" on public.job_applications
  as restrictive for update to authenticated using (public.can_hr()) with check (public.can_hr());

-- Inbox: contact_submissions (INSERT is the public form)
drop policy if exists "rbac contact: read" on public.contact_submissions;
create policy "rbac contact: read" on public.contact_submissions
  as restrictive for select to authenticated using (public.can_inbox());
drop policy if exists "rbac contact: update" on public.contact_submissions;
create policy "rbac contact: update" on public.contact_submissions
  as restrictive for update to authenticated using (public.can_inbox()) with check (public.can_inbox());

-- Content: calendar_announcements
drop policy if exists "rbac calendar: read" on public.calendar_announcements;
create policy "rbac calendar: read" on public.calendar_announcements
  as restrictive for select to authenticated using (published or public.can_content());
drop policy if exists "rbac calendar: insert" on public.calendar_announcements;
create policy "rbac calendar: insert" on public.calendar_announcements
  as restrictive for insert to authenticated with check (public.can_content());
drop policy if exists "rbac calendar: update" on public.calendar_announcements;
create policy "rbac calendar: update" on public.calendar_announcements
  as restrictive for update to authenticated using (public.can_content()) with check (public.can_content());
drop policy if exists "rbac calendar: delete" on public.calendar_announcements;
create policy "rbac calendar: delete" on public.calendar_announcements
  as restrictive for delete to authenticated using (public.can_content());

-- Content: news_articles
drop policy if exists "rbac news: read" on public.news_articles;
create policy "rbac news: read" on public.news_articles
  as restrictive for select to authenticated using (published or public.can_content());
drop policy if exists "rbac news: insert" on public.news_articles;
create policy "rbac news: insert" on public.news_articles
  as restrictive for insert to authenticated with check (public.can_content());
drop policy if exists "rbac news: update" on public.news_articles;
create policy "rbac news: update" on public.news_articles
  as restrictive for update to authenticated using (public.can_content()) with check (public.can_content());

-- Content: site_contents
drop policy if exists "rbac contents: read" on public.site_contents;
create policy "rbac contents: read" on public.site_contents
  as restrictive for select to authenticated using (published or public.can_content());
drop policy if exists "rbac contents: insert" on public.site_contents;
create policy "rbac contents: insert" on public.site_contents
  as restrictive for insert to authenticated with check (public.can_content());
drop policy if exists "rbac contents: update" on public.site_contents;
create policy "rbac contents: update" on public.site_contents
  as restrictive for update to authenticated using (public.can_content()) with check (public.can_content());

-- Content: site_media
drop policy if exists "rbac media: read" on public.site_media;
create policy "rbac media: read" on public.site_media
  as restrictive for select to authenticated using (published or public.can_content());
drop policy if exists "rbac media: insert" on public.site_media;
create policy "rbac media: insert" on public.site_media
  as restrictive for insert to authenticated with check (public.can_content());
drop policy if exists "rbac media: update" on public.site_media;
create policy "rbac media: update" on public.site_media
  as restrictive for update to authenticated using (public.can_content()) with check (public.can_content());

-- Storage. One restrictive policy per command for the two buckets this project
-- owns; any other bucket is not touched (the "bucket_id <> …" escape).
--   job-resumes  private  — signed-in users read it only with can_hr()
--   site-assets  public   — signed-in users upload / list it only with can_content()
drop policy if exists "rbac storage: read" on storage.objects;
create policy "rbac storage: read" on storage.objects
  as restrictive for select to authenticated
  using (
    (bucket_id <> 'job-resumes' or public.can_hr())
    and (bucket_id <> 'site-assets' or public.can_content())
  );
drop policy if exists "rbac storage: upload" on storage.objects;
create policy "rbac storage: upload" on storage.objects
  as restrictive for insert to authenticated
  with check (bucket_id <> 'site-assets' or public.can_content());

-- --------------------------------------------------------------------------
-- 4. Staff management
-- --------------------------------------------------------------------------
-- Guard on user_roles, for the API and for the two functions below alike:
--   - nobody changes their own role, suspends or removes themselves
--   - the last active super admin cannot be demoted, suspended or removed
--   - the name and job title are stored as plain text
-- Work done in the SQL editor (no auth.uid()) skips the "self" rules, so a
-- locked-out project can always be repaired by its owner.
create or replace function public.guard_user_roles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  was_top boolean;
  stays_top boolean;
begin
  if tg_op in ('INSERT', 'UPDATE') then
    new.full_name := public.clean_text(new.full_name);
    new.position_title := public.clean_text(new.position_title);
    new.updated_at := now();
  end if;
  if tg_op = 'INSERT' then
    return new;
  end if;

  if tg_op = 'UPDATE' and new.user_id <> old.user_id then
    raise exception 'user_id cannot be changed' using errcode = '23514';
  end if;

  if actor is not null and old.user_id = actor then
    if tg_op = 'DELETE' then
      raise exception 'CSG_SELF: you cannot remove your own access' using errcode = 'P0001';
    elsif new.role is distinct from old.role or new.active is distinct from old.active then
      raise exception 'CSG_SELF: you cannot change your own role or status' using errcode = 'P0001';
    end if;
  end if;

  was_top := old.active and old.role::text in ('admin', 'super_admin');
  stays_top := false;
  if tg_op = 'UPDATE' then
    stays_top := new.active and new.role::text in ('admin', 'super_admin');
  end if;
  if was_top and not stays_top and not exists (
    select 1 from public.user_roles
    where user_id <> old.user_id and active and role::text in ('admin', 'super_admin')
  ) then
    raise exception 'CSG_LAST_ADMIN: at least one active super admin is required' using errcode = 'P0001';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists user_roles_guard on public.user_roles;
create trigger user_roles_guard
  before insert or update or delete on public.user_roles
  for each row execute function public.guard_user_roles();

-- The staff list with e-mail addresses (auth.users is not readable through the API)
create or replace function public.admin_list_users()
returns table (
  user_id uuid,
  email text,
  full_name text,
  position_title text,
  role text,
  active boolean,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select r.user_id, u.email::text, r.full_name, r.position_title, r.role::text, r.active, r.created_at, u.last_sign_in_at
    from public.user_roles r
    join auth.users u on u.id = r.user_id
    order by r.created_at;
end;
$$;

-- Gives a role to an account that already exists in Supabase Auth
create or replace function public.admin_add_user(p_email text, p_role text, p_full_name text default null, p_position text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid;
  wanted text := lower(btrim(coalesce(p_role, '')));
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if wanted not in ('super_admin', 'hr', 'content') then
    raise exception 'CSG_BAD_ROLE: unknown role' using errcode = 'P0001';
  end if;

  select u.id into target from auth.users u where lower(u.email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if target is null then
    raise exception 'CSG_NO_ACCOUNT: no Supabase Auth account with this e-mail' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.user_roles where user_id = target) then
    raise exception 'CSG_HAS_ROLE: this account already has a role' using errcode = 'P0001';
  end if;

  insert into public.user_roles (user_id, role, full_name, position_title, active, created_by)
  values (target, wanted::public.app_role, p_full_name, p_position, true, (select auth.uid()));
  return target;
end;
$$;

revoke all on function public.guard_user_roles(), public.admin_list_users(), public.admin_add_user(text, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_list_users(), public.admin_add_user(text, text, text, text) to authenticated;

-- --------------------------------------------------------------------------
-- 5. Audit log
-- --------------------------------------------------------------------------
create table if not exists public.admin_audit_logs (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  -- No foreign key on purpose: the log must survive the deletion of an account
  actor_id    uuid,
  actor_email text not null check (char_length(actor_email) <= 320),
  category    text not null check (category in ('site', 'news', 'calendar', 'positions', 'applications', 'inbox', 'users')),
  action      text not null check (action in ('create', 'update', 'delete', 'status')),
  entity_id   text check (entity_id is null or char_length(entity_id) <= 80),
  detail      text not null check (char_length(detail) <= 500)
);

create index if not exists admin_audit_logs_created_idx  on public.admin_audit_logs (created_at desc, id desc);
create index if not exists admin_audit_logs_category_idx on public.admin_audit_logs (category, created_at desc);
create index if not exists admin_audit_logs_email_idx    on public.admin_audit_logs (lower(actor_email));

-- Read-only through the API, and only for super admins. There is NO insert /
-- update / delete grant or policy: rows are written by the trigger function
-- below, which runs with its owner's rights.
revoke all on public.admin_audit_logs from anon, authenticated, public;
grant select on public.admin_audit_logs to authenticated;
alter table public.admin_audit_logs enable row level security;

drop policy if exists "audit: super admin read" on public.admin_audit_logs;
create policy "audit: super admin read" on public.admin_audit_logs
  for select to authenticated using (public.is_admin());

-- Status codes → the words the back office shows
create or replace function public.audit_status_label(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case value
    when 'new' then 'ใหม่'
    when 'interview' then 'นัดสัมภาษณ์'
    when 'passed' then 'ผ่านการคัดเลือก'
    when 'rejected' then 'ไม่ผ่าน'
    when 'in_progress' then 'กำลังดำเนินการ'
    when 'resolved' then 'เสร็จสิ้น'
    when 'spam' then 'สแปม'
    when 'reviewing' then 'กำลังตรวจสอบ'
    when 'dismissed' then 'ยุติเรื่อง'
    when 'super_admin' then 'ผู้ดูแลระบบสูงสุด'
    when 'admin' then 'ผู้ดูแลระบบสูงสุด'
    when 'hr' then 'ฝ่ายบุคคล'
    when 'content' then 'ฝ่ายสื่อสารองค์กร'
    when 'assistant' then 'ผู้ช่วย'
    else coalesce(value, '-')
  end;
$$;

-- One function for every audited table.
--   TG_ARGV[0]  category (see the CHECK above)
--   TG_ARGV[1]  what the record is called in the log, e.g. 'ข่าว'
--   TG_ARGV[2]  columns that name the record, comma separated, e.g. 'date,title'
-- The log names the record (title, ticket number …) and what happened to it.
-- It never copies message bodies, notes, phone numbers or e-mail addresses of
-- applicants and reporters.
create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  who text;
  o jsonb;
  n jsonb;
  r jsonb;
  ignored text[] := array['updated_at', 'updated_by', 'handled_by'];
  name_of text;
  act text;
  what text;
begin
  -- Only what a signed-in staff member does through the API is logged. Public
  -- form submissions (anon) and work in the SQL editor have no staff session.
  if actor is null or not public.is_staff() then
    return null;
  end if;

  if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
  -- An "upsert" that changed nothing is not an event
  if tg_op = 'UPDATE' and (o - ignored) = (n - ignored) then
    return null;
  end if;
  r := coalesce(n, o);

  if tg_table_name = 'user_roles' then
    select u.email::text into name_of from auth.users u where u.id = (r ->> 'user_id')::uuid;
    name_of := coalesce(name_of, r ->> 'user_id') || ' (' || public.audit_status_label(r ->> 'role') || ')';
  else
    select string_agg(nullif(r ->> c.col, ''), ' · ' order by c.pos)
      into name_of
      from unnest(string_to_array(tg_argv[2], ',')) with ordinality as c (col, pos);
  end if;

  if tg_op = 'INSERT' then
    act := 'create'; what := 'สร้าง';
  elsif tg_op = 'DELETE' then
    act := 'delete'; what := 'ลบ';
  elsif (o ->> 'status') is distinct from (n ->> 'status') then
    act := 'status';
    what := 'เปลี่ยนสถานะจาก “' || public.audit_status_label(o ->> 'status') || '” เป็น “' || public.audit_status_label(n ->> 'status') || '” —';
  elsif tg_table_name = 'user_roles' and (o ->> 'role') is distinct from (n ->> 'role') then
    act := 'status';
    what := 'เปลี่ยนบทบาทจาก “' || public.audit_status_label(o ->> 'role') || '” —';
  elsif tg_table_name = 'user_roles' and (o ->> 'active') is distinct from (n ->> 'active') then
    act := 'status';
    what := case when (n ->> 'active')::boolean then 'เปิดใช้งานบัญชี' else 'ระงับบัญชี' end;
  elsif (o ->> 'published') is distinct from (n ->> 'published') then
    act := 'status';
    what := case when (n ->> 'published')::boolean then 'เผยแพร่ / เปิดแสดง' else 'ยกเลิกเผยแพร่ / ซ่อน' end;
  else
    act := 'update'; what := 'แก้ไข';
  end if;

  who := coalesce(
    nullif((select auth.jwt()) ->> 'email', ''),
    (select u.email::text from auth.users u where u.id = actor),
    'unknown'
  );

  insert into public.admin_audit_logs (actor_id, actor_email, category, action, entity_id, detail)
  values (
    actor,
    left(who, 320),
    tg_argv[0],
    act,
    left(coalesce(r ->> 'id', r ->> 'user_id'), 80),
    left(what || ' ' || tg_argv[1] || ': ' || coalesce(name_of, '-'), 500)
  );
  return null;
end;
$$;

revoke all on function public.audit_row_change(), public.audit_status_label(text) from public, anon, authenticated;

drop trigger if exists audit_site_contents on public.site_contents;
create trigger audit_site_contents after insert or update or delete on public.site_contents
  for each row execute function public.audit_row_change('site', 'ข้อความหน้าเว็บ', 'page,key,lang');

drop trigger if exists audit_site_media on public.site_media;
create trigger audit_site_media after insert or update or delete on public.site_media
  for each row execute function public.audit_row_change('site', 'รูป/ไฟล์หน้าเว็บ', 'slot');

drop trigger if exists audit_news_articles on public.news_articles;
create trigger audit_news_articles after insert or update or delete on public.news_articles
  for each row execute function public.audit_row_change('news', 'ข่าว', 'title_th');

drop trigger if exists audit_calendar_announcements on public.calendar_announcements;
create trigger audit_calendar_announcements after insert or update or delete on public.calendar_announcements
  for each row execute function public.audit_row_change('calendar', 'ประกาศ', 'date,title');

drop trigger if exists audit_job_positions on public.job_positions;
create trigger audit_job_positions after insert or update or delete on public.job_positions
  for each row execute function public.audit_row_change('positions', 'ตำแหน่งงาน', 'title');

-- Applications and messages arrive from the public forms, so INSERT is not audited
drop trigger if exists audit_job_applications on public.job_applications;
create trigger audit_job_applications after update or delete on public.job_applications
  for each row execute function public.audit_row_change('applications', 'ใบสมัคร', 'application_no,position_title');

drop trigger if exists audit_contact_submissions on public.contact_submissions;
create trigger audit_contact_submissions after update or delete on public.contact_submissions
  for each row execute function public.audit_row_change('inbox', 'ข้อความติดต่อ', 'ticket_no');

drop trigger if exists audit_complaint_submissions on public.complaint_submissions;
create trigger audit_complaint_submissions after update or delete on public.complaint_submissions
  for each row execute function public.audit_row_change('inbox', 'เรื่องร้องเรียน', 'ticket_no');

drop trigger if exists audit_user_roles on public.user_roles;
create trigger audit_user_roles after insert or update or delete on public.user_roles
  for each row execute function public.audit_row_change('users', 'ผู้ดูแลระบบ', 'user_id');

-- Ask PostgREST to pick up the new table and functions straight away
notify pgrst, 'reload schema';
