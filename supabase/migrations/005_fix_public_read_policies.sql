-- ==========================================================================
-- Charoensin Group — fix: public pages could not read job_positions /
-- site_contents / site_media
-- --------------------------------------------------------------------------
-- NOT APPLIED YET. Safe to run on its own (needs 001 and 003 only) and safe
-- to run twice.
--
-- Symptom
--   /careers kept showing the four built-in positions. The request the page
--   sends with the public key was answered with
--     401 {"code":"42501","message":"permission denied for function is_staff"}
--   so the page fell back to the list in the code. Same for the editable
--   careers texts (site_contents).
--
-- Cause
--   001 and 003 created ONE select policy for both roles:
--     for select to anon, authenticated using (published or public.is_staff())
--   but 001 grants EXECUTE on is_staff() to `authenticated` only. Postgres
--   evaluates the whole expression for `anon`, hits the function it may not
--   call, and fails the query instead of returning the published rows.
--
-- Fix
--   One policy per role. Visitors (`anon`) get a policy that only looks at
--   `published` and never calls a role function; signed-in users keep
--   "published or staff". No new privilege is granted to anyone: anon still
--   sees published rows only, and still cannot execute is_staff().
-- ==========================================================================

-- job_positions (003)
drop policy if exists "positions: public read published" on public.job_positions;
drop policy if exists "positions: visitors read published" on public.job_positions;
drop policy if exists "positions: signed-in read published or staff" on public.job_positions;

create policy "positions: visitors read published" on public.job_positions
  for select to anon using (published);
create policy "positions: signed-in read published or staff" on public.job_positions
  for select to authenticated using (published or public.is_staff());

-- site_contents (001)
drop policy if exists "contents: public read published" on public.site_contents;
drop policy if exists "contents: visitors read published" on public.site_contents;
drop policy if exists "contents: signed-in read published or staff" on public.site_contents;

create policy "contents: visitors read published" on public.site_contents
  for select to anon using (published);
create policy "contents: signed-in read published or staff" on public.site_contents
  for select to authenticated using (published or public.is_staff());

-- site_media (001)
drop policy if exists "media: public read published" on public.site_media;
drop policy if exists "media: visitors read published" on public.site_media;
drop policy if exists "media: signed-in read published or staff" on public.site_media;

create policy "media: visitors read published" on public.site_media
  for select to anon using (published);
create policy "media: signed-in read published or staff" on public.site_media
  for select to authenticated using (published or public.is_staff());

-- --------------------------------------------------------------------------
-- Check after running (SQL editor):
--   set local role anon;
--   select slug, published from public.job_positions;   -- published rows, no error
--   reset role;
-- A position appears on /careers only when `published` is true (the
-- "เปิดรับสมัคร" switch in /admin/careers/positions/).
-- ==========================================================================
