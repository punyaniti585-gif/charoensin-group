-- ==========================================================================
-- 011 — Public status tracking (/track)
-- --------------------------------------------------------------------------
-- Visitors type the reference number they were given (JOB-… / CT-… / WB-…)
-- and see how far their application, message or report has got.
--
--   1. public_note on the three submission tables: a short reply the staff
--      WRITE FOR THE VISITOR. It is the only free text /track ever shows.
--      internal_note stays internal and is never returned.
--   2. track_status(ref): the one function the website calls (anon key).
--      It returns kind, a PUBLIC status, the two dates and public_note —
--      no name, e-mail, phone, company or message content.
--
-- What the public status hides on purpose (anyone holding the number can
-- open the page, so the page must not announce a verdict):
--   job        passed / rejected  → 'decided'   ("HR will contact you")
--   contact    spam               → 'new'       (and no later date, no note)
--   complaint  resolved/dismissed → 'closed'
--
-- An unknown or malformed number returns NULL — the same answer in every
-- case, so the function cannot be used to learn which numbers exist beyond
-- guessing a 6-character random tail (32^6 per prefix and day).
--
-- Safe to run more than once. Run after 001 and 003 (004 is not required:
-- statuses are compared as text).
-- ==========================================================================

alter table public.job_applications
  add column if not exists public_note text check (public_note is null or char_length(public_note) <= 1000);
alter table public.contact_submissions
  add column if not exists public_note text check (public_note is null or char_length(public_note) <= 1000);
alter table public.complaint_submissions
  add column if not exists public_note text check (public_note is null or char_length(public_note) <= 1000);

comment on column public.job_applications.public_note is
  'Reply shown to the applicant on /track. Never put personal data or internal remarks here.';
comment on column public.contact_submissions.public_note is
  'Reply shown to the sender on /track. Never put personal data or internal remarks here.';
comment on column public.complaint_submissions.public_note is
  'Reply shown to the reporter on /track. Never put personal data or internal remarks here.';

-- Staff may edit it (row access is still decided by the RLS policies of 009)
grant update (public_note) on public.job_applications, public.contact_submissions, public.complaint_submissions to authenticated;

create or replace function public.track_status(ref text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  code text := upper(btrim(coalesce(ref, '')));
  result jsonb;
begin
  -- Same shape new_ticket_no() produces; anything else is not looked up at all
  if code !~ '^(JOB|CT|WB)-[0-9]{6}-[2-9A-HJ-NP-Z]{6}$' then
    return null;
  end if;

  if code like 'JOB-%' then
    select jsonb_build_object(
             'kind', 'job',
             'ref', a.application_no,
             'status', case a.status::text
                         when 'interview' then 'interview'
                         when 'passed' then 'decided'
                         when 'rejected' then 'decided'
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

  return result;
end;
$$;

comment on function public.track_status(text) is
  'Public status lookup for /track. Returns kind, public status, created_at, updated_at and public_note only; NULL when the reference is unknown.';

revoke all on function public.track_status(text) from public, anon, authenticated;
grant execute on function public.track_status(text) to anon, authenticated;

-- Let PostgREST see the new column and function straight away
notify pgrst, 'reload schema';
