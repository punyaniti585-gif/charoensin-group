-- ==========================================================================
-- Charoensin Group — back office (/admin) access
-- --------------------------------------------------------------------------
-- NOT APPLIED YET. Review, then run after 001, 002 and 003.
--
-- Why this file exists
--   The back office is part of the static site: it signs staff in with
--   Supabase Auth and talks to the tables from the browser, so row level
--   security is the real access control. 001 and 003 already give staff
--   (user_roles: admin / assistant) what they need on contact_submissions,
--   complaint_submissions, job_positions, job_applications and the
--   "job-resumes" bucket. Two things were missing:
--
--   1. calendar_announcements (002) only lets `anon` read published rows.
--      Staff could not list drafts, add, edit or delete — and a signed-in
--      staff member visiting /news got an empty calendar, because the
--      `authenticated` role had no grant at all.
--   2. job_applications.status reused submission_status
--      (new / in_progress / resolved / spam), which has no way to say
--      "interview scheduled", "passed" or "not selected".
--
-- Who can do what after this migration
--   calendar_announcements   read published: everyone
--                            read drafts, insert, update, delete: admin + assistant
--   job_applications.status  new / interview / passed / rejected
--   (unchanged) complaint_submissions: admin only.
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. Calendar announcements: staff manage, signed-in users can read
-- --------------------------------------------------------------------------
grant select on public.calendar_announcements to authenticated;
grant insert (date, title, body, link, published),
      update (date, title, body, link, published),
      delete
  on public.calendar_announcements to authenticated;

drop policy if exists "calendar: signed-in read published or staff" on public.calendar_announcements;
create policy "calendar: signed-in read published or staff" on public.calendar_announcements
  for select to authenticated using (published or public.is_staff());

drop policy if exists "calendar: staff insert" on public.calendar_announcements;
create policy "calendar: staff insert" on public.calendar_announcements
  for insert to authenticated with check (public.is_staff());

drop policy if exists "calendar: staff update" on public.calendar_announcements;
create policy "calendar: staff update" on public.calendar_announcements
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "calendar: staff delete" on public.calendar_announcements;
create policy "calendar: staff delete" on public.calendar_announcements
  for delete to authenticated using (public.is_staff());

drop trigger if exists calendar_announcements_touch on public.calendar_announcements;
create trigger calendar_announcements_touch
  before update on public.calendar_announcements
  for each row execute function public.touch_updated_at();

-- --------------------------------------------------------------------------
-- 2. Job applications: a recruitment status of their own
--    Existing rows are converted: in_progress → interview, resolved → passed,
--    spam → rejected, anything else → new. The guard trigger from 003 keeps
--    working (it only ever writes 'new'), and so does the column-level
--    UPDATE grant on (status, handled_by, internal_note).
-- --------------------------------------------------------------------------
create type public.application_status as enum ('new', 'interview', 'passed', 'rejected');

alter table public.job_applications alter column status drop default;

alter table public.job_applications
  alter column status type public.application_status
  using (
    case status::text
      when 'in_progress' then 'interview'
      when 'resolved'    then 'passed'
      when 'spam'        then 'rejected'
      else 'new'
    end
  )::public.application_status;

alter table public.job_applications alter column status set default 'new';

comment on column public.job_applications.status is
  'Recruitment status set in the back office: new, interview (นัดสัมภาษณ์), passed (ผ่านการคัดเลือก), rejected (ไม่ผ่าน).';

-- --------------------------------------------------------------------------
-- After running this migration
--   • Staff accounts: create the user in Supabase Auth (Dashboard →
--     Authentication → Users), then give it a role — there is no sign-up
--     page on purpose:
--       insert into public.user_roles (user_id, role)
--       values ('<auth user uuid>', 'admin');      -- or 'assistant'
--   • Authentication → Sign In / Providers: turn OFF "Allow new users to
--     sign up" so nobody can create an account with the public anon key.
--     (An account without a user_roles row sees nothing either way.)
--   • /news reads published announcements from this table whenever the
--     website is built with the two public Supabase variables.
-- ==========================================================================
