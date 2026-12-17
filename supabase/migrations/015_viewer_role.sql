-- ==========================================================================
-- 015 — "viewer": a read-only back-office role
-- ==========================================================================
-- DRAFT — NOT APPLIED. Review first, then run AFTER 001–014, once, in the
-- Supabase SQL editor (the whole file). Safe to run again: every statement is
-- "if not exists" / "or replace" / "drop … if exists".
--
-- What it does
--   1. A sixth role, `viewer`, for accounts that may look but never change
--      anything (e.g. a test or demo account).
--   2. What a viewer can READ, drafts included:
--        news_articles, calendar_announcements, site_contents, site_media,
--        media_files (the media library list), job_positions
--   3. What a viewer can NOT read (personal data and administration):
--        job_applications and the job-resumes bucket, contact_submissions,
--        complaint_submissions, user_roles of other people, admin_audit_logs
--      To widen this later, change the SELECT policies — never the write ones.
--   4. What a viewer can WRITE: nothing. 001–010 already refuse it (every
--      write needs can_hr() / can_content() / can_inbox() / is_admin(), and a
--      viewer has none of them). Section 3 adds RESTRICTIVE "viewer: no …"
--      policies on top, so a permissive policy added by mistake in the future
--      still cannot give a viewer write access.
--   5. admin_add_user() accepts 'viewer'; the audit log knows its Thai label.
--
-- A viewer still counts as is_staff() (an active back-office account). That
-- is harmless: every policy that uses is_staff() is ANDed with a restrictive
-- policy from 009 or from this file.
--
-- NOTE on the enum: as in 009, the new value is only compared as text
-- (role::text) in this file, because Postgres does not allow a value added by
-- ALTER TYPE to be used as an enum literal inside the same transaction.
--
-- The website needs a matching change before a viewer can sign in to /admin:
-- web/src/lib/admin/types.ts does not know the role yet, so until then such an
-- account lands on the "no role" screen (it fails closed).
-- ==========================================================================

alter type public.app_role add value if not exists 'viewer';

-- --------------------------------------------------------------------------
-- 1. Role check
-- --------------------------------------------------------------------------
create or replace function public.is_viewer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select coalesce(public.current_app_role() = 'viewer', false); $$;

revoke all on function public.is_viewer() from public, anon, authenticated;
grant execute on function public.is_viewer() to authenticated;

-- --------------------------------------------------------------------------
-- 2. Read access — the RESTRICTIVE select policies from 009, plus the viewer
-- --------------------------------------------------------------------------
-- The permissive select policies (005, 004, 006) say "published or is_staff()",
-- which a viewer already passes; only the department boundary has to open.

drop policy if exists "rbac positions: read" on public.job_positions;
create policy "rbac positions: read" on public.job_positions
  as restrictive for select to authenticated using (published or public.can_hr() or public.is_viewer());

drop policy if exists "rbac calendar: read" on public.calendar_announcements;
create policy "rbac calendar: read" on public.calendar_announcements
  as restrictive for select to authenticated using (published or public.can_content() or public.is_viewer());

drop policy if exists "rbac news: read" on public.news_articles;
create policy "rbac news: read" on public.news_articles
  as restrictive for select to authenticated using (published or public.can_content() or public.is_viewer());

drop policy if exists "rbac contents: read" on public.site_contents;
create policy "rbac contents: read" on public.site_contents
  as restrictive for select to authenticated using (published or public.can_content() or public.is_viewer());

drop policy if exists "rbac media: read" on public.site_media;
create policy "rbac media: read" on public.site_media
  as restrictive for select to authenticated using (published or public.can_content() or public.is_viewer());

-- media_files (010) has a permissive policy of its own
drop policy if exists "media library: content read" on public.media_files;
create policy "media library: content read" on public.media_files
  for select to authenticated using (public.can_content() or public.is_viewer());

-- Not changed on purpose: job_applications, contact_submissions,
-- complaint_submissions, admin_audit_logs, user_roles and storage.objects.
-- The site-assets bucket is public, so its pictures still show by URL.

-- --------------------------------------------------------------------------
-- 3. Write access — none, stated explicitly
-- --------------------------------------------------------------------------
-- UPDATE and DELETE on every back-office table; INSERT on every table that is
-- not fed by a public form (a viewer may still send the contact / complaint /
-- job application form like any visitor — those rows are never audited as
-- staff work and give no access to anything).
do $$
declare
  t text;
  all_tables text[] := array[
    'site_contents', 'site_media', 'news_articles', 'calendar_announcements', 'media_files',
    'job_positions', 'job_applications', 'contact_submissions', 'complaint_submissions', 'user_roles'
  ];
  public_forms text[] := array['job_applications', 'contact_submissions', 'complaint_submissions'];
begin
  foreach t in array all_tables loop
    execute format('drop policy if exists "viewer: no update" on public.%I', t);
    execute format('create policy "viewer: no update" on public.%I as restrictive for update to authenticated using (not public.is_viewer()) with check (not public.is_viewer())', t);

    execute format('drop policy if exists "viewer: no delete" on public.%I', t);
    execute format('create policy "viewer: no delete" on public.%I as restrictive for delete to authenticated using (not public.is_viewer())', t);

    execute format('drop policy if exists "viewer: no insert" on public.%I', t);
    if not (t = any (public_forms)) then
      execute format('create policy "viewer: no insert" on public.%I as restrictive for insert to authenticated with check (not public.is_viewer())', t);
    end if;
  end loop;
end;
$$;

-- Storage: no upload to site-assets, no delete anywhere. (Uploading a resume
-- to job-resumes stays open — that is the public application form.)
drop policy if exists "viewer: no upload" on storage.objects;
create policy "viewer: no upload" on storage.objects
  as restrictive for insert to authenticated
  with check (bucket_id = 'job-resumes' or not public.is_viewer());

drop policy if exists "viewer: no file update" on storage.objects;
create policy "viewer: no file update" on storage.objects
  as restrictive for update to authenticated
  using (not public.is_viewer()) with check (not public.is_viewer());

drop policy if exists "viewer: no file delete" on storage.objects;
create policy "viewer: no file delete" on storage.objects
  as restrictive for delete to authenticated
  using (not public.is_viewer());

-- --------------------------------------------------------------------------
-- 4. Staff management: 'viewer' can be handed out in /admin/users
-- --------------------------------------------------------------------------
-- Same function as in 009; only the list of accepted roles changed.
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
  if wanted not in ('super_admin', 'hr', 'content', 'viewer') then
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

revoke all on function public.admin_add_user(text, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_add_user(text, text, text, text) to authenticated;

-- --------------------------------------------------------------------------
-- 5. Audit log: the Thai label of the new role
-- --------------------------------------------------------------------------
-- Same function as in 009, plus one line.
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
    when 'viewer' then 'ผู้ชม (อ่านอย่างเดียว)'
    else coalesce(value, '-')
  end;
$$;

revoke all on function public.audit_status_label(text) from public, anon, authenticated;

-- Ask PostgREST to pick up the new function straight away
notify pgrst, 'reload schema';

-- --------------------------------------------------------------------------
-- After running this migration
--   • Run it on its own, then give the role in a SEPARATE query (the new enum
--     value cannot be used in the transaction that created it).
--   • An account that has no role yet: /admin/users → เพิ่มผู้ดูแล → role
--     "viewer" (once the website knows the role), or in the SQL editor:
--       insert into public.user_roles (user_id, role)
--       select id, 'viewer' from auth.users where lower(email) = lower('<e-mail>');
--   • An account that already has a role (it can write today!):
--       update public.user_roles set role = 'viewer'
--        where user_id = (select id from auth.users where lower(email) = lower('<e-mail>'));
--   • Check: sign in as the viewer and try to save a news story — the
--     database must answer with a row level security error.
-- ==========================================================================
