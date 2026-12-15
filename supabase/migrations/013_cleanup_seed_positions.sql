-- ==========================================================================
-- 013 — Remove the sample positions copied from the old E-Service system
-- --------------------------------------------------------------------------
-- HR no longer uses or refers to eservice.charoensingroup.com/e-recruit.
-- Positions are now entered only in /admin. This file removes what 003 used
-- to seed, so the table starts clean:
--
--   STEP 1  the four sample positions (matched by slug, and by an E-Service
--           link in case a slug was edited)
--   STEP 2  job applications sent to those four positions — these were test
--           submissions. THIS DELETES EVERY APPLICATION FOR THOSE SLUGS.
--           Check the list first (query below) and skip STEP 2 if any of
--           them is a real applicant.
--   STEP 3  any remaining E-Service link on other positions is cleared.
--
-- Before running, look at what will go:
--
--   select slug, title, published from public.job_positions
--    where slug in ('sales-coordinator-japanese-speaking', 'hr-admin-officer',
--                   'safety-officer-professional', 'corporate-communications-multimedia-officer')
--       or eservice_url ilike '%eservice.charoensingroup.com%';
--
--   select application_no, position_title, status, created_at from public.job_applications
--    where position_slug in ('sales-coordinator-japanese-speaking', 'hr-admin-officer',
--                            'safety-officer-professional', 'corporate-communications-multimedia-officer')
--    order by created_at;
--
-- Not touched:
--   • Résumé files in the private `job-resumes` bucket. Files of deleted
--     applications stay in storage; remove them from Supabase → Storage if
--     wanted (deleting storage rows by SQL leaves the files behind).
--   • The column job_positions.eservice_url. The website no longer reads or
--     writes it, but the version of /admin that is live until this branch is
--     deployed still sends it when a position is saved. Drop it afterwards:
--       alter table public.job_positions drop column if exists eservice_url;
--
-- Deleting cannot be undone. Safe to run more than once.
-- ==========================================================================

begin;

-- STEP 2 (run before STEP 1 only for clarity; the two tables are not linked by a key)
delete from public.job_applications
 where position_slug in (
   'sales-coordinator-japanese-speaking',
   'hr-admin-officer',
   'safety-officer-professional',
   'corporate-communications-multimedia-officer'
 );

-- STEP 1
delete from public.job_positions
 where slug in (
   'sales-coordinator-japanese-speaking',
   'hr-admin-officer',
   'safety-officer-professional',
   'corporate-communications-multimedia-officer'
 )
    or eservice_url ilike '%eservice.charoensingroup.com%';

-- STEP 3
update public.job_positions
   set eservice_url = null
 where eservice_url is not null;

commit;

-- What is left
select (select count(*) from public.job_positions)    as positions_left,
       (select count(*) from public.job_applications) as applications_left;
