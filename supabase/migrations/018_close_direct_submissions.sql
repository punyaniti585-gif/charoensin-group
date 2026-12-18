-- ==========================================================================
-- 018 — Close the direct ways into the public forms (phase 3, LAST step)
-- ==========================================================================
-- DRAFT — NOT APPLIED.
--
-- >>> DO NOT RUN THIS until ALL of the following are true <<<
--   1. 017 has been run.
--   2. The Edge Function `submit` is deployed with its secrets.
--   3. The website has been rebuilt with NEXT_PUBLIC_TURNSTILE_SITE_KEY and
--      is live (so its forms go through the Edge Function).
--   4. You have sent one test message from /contact, one report from
--      /whistleblowing and one application WITH a resume from /careers on the
--      live site, and each one arrived in /admin.
-- If this file is run before that, every public form stops working. The
-- last section shows how to undo it.
--
-- What it does
--   Until now a visitor's browser could, with the public key:
--     - call submit_contact / submit_complaint / submit_job_application
--     - insert straight into the three submission tables
--     - upload any number of files into the private "job-resumes" bucket
--   None of that could be limited per visitor or checked by a captcha. After
--   this file only the Edge Function (service role) can do those things.
--   The "job-resumes" bucket also stops accepting Word files (decided
--   2026-12-18: PDF and pictures only — a Word file can carry a macro).
--
-- What does NOT change
--   Staff read and handle submissions exactly as before (their SELECT /
--   UPDATE / DELETE grants and policies are untouched). /track is untouched.
--   Resumes already stored — Word files included — stay readable by HR.
-- ==========================================================================

-- 1. The three RPCs: only the service role
revoke execute on function public.submit_contact(jsonb), public.submit_complaint(jsonb), public.submit_job_application(jsonb)
  from public, anon, authenticated;
grant execute on function public.submit_contact(jsonb), public.submit_complaint(jsonb), public.submit_job_application(jsonb)
  to service_role;

-- 2. Direct inserts into the submission tables: nobody through the API
revoke insert on public.contact_submissions, public.complaint_submissions, public.job_applications
  from public, anon, authenticated;

drop policy if exists "contact: anyone can submit" on public.contact_submissions;
drop policy if exists "complaint: anyone can submit" on public.complaint_submissions;
drop policy if exists "applications: anyone can submit" on public.job_applications;

-- 3. Resume uploads: only the Edge Function (the service role needs no policy)
drop policy if exists "resumes: anyone can upload" on storage.objects;

update storage.buckets
   set allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png']
 where id = 'job-resumes';

notify pgrst, 'reload schema';

-- --------------------------------------------------------------------------
-- Check after running
--   • Send one message from /contact on the live site: it must still arrive.
--   • In the SQL editor (must answer "permission denied"):
--       begin; set local role anon;
--       select public.submit_contact('{}'::jsonb); rollback;
--
-- To undo (only if the forms must go back to the old direct path)
--   grant execute on function public.submit_contact(jsonb), public.submit_complaint(jsonb),
--     public.submit_job_application(jsonb) to anon, authenticated;
--   grant insert (full_name, company, email, phone, subject, message, consent, lang, ticket_no, content_hash)
--     on public.contact_submissions to anon, authenticated;
--   grant insert (complaint_type, related_company, is_anonymous, reporter_name, reporter_email, reporter_phone,
--                 event_date, event_place, details, consent, lang, ticket_no, content_hash)
--     on public.complaint_submissions to anon, authenticated;
--   grant insert (position_slug, position_title, company, full_name, email, phone, message,
--                 attachment_path, attachment_name, consent, lang, application_no, content_hash)
--     on public.job_applications to anon, authenticated;
--   create policy "contact: anyone can submit" on public.contact_submissions
--     for insert to anon, authenticated with check (consent);
--   create policy "complaint: anyone can submit" on public.complaint_submissions
--     for insert to anon, authenticated with check (consent);
--   create policy "applications: anyone can submit" on public.job_applications
--     for insert to anon, authenticated with check (consent);
--   create policy "resumes: anyone can upload" on storage.objects
--     for insert to anon, authenticated
--     with check (bucket_id = 'job-resumes'
--                 and name ~ '^[0-9]{4}-[0-9]{2}/[0-9a-f\-]{36}\.(pdf|jpg|jpeg|png|doc|docx)$');
--   and build the website WITHOUT NEXT_PUBLIC_TURNSTILE_SITE_KEY.
-- ==========================================================================
