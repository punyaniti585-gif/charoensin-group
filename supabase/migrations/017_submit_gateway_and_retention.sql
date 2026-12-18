-- ==========================================================================
-- 017 — What the two new Edge Functions need (audit of 2026-12-18, phase 3)
-- ==========================================================================
-- DRAFT — NOT APPLIED. Review first, then run AFTER 001–016, once, in the
-- Supabase SQL editor (the whole file). Safe to run again.
--
-- This file only ADDS things. It closes nothing and deletes nothing: the
-- public forms keep working exactly as they do today after it has run.
-- The order of all steps is in docs/security-phase3-setup.md.
--
-- What it adds
--   1. submit_rate_limits + submit_rate_check(): the per-address limit used
--      by the Edge Function `submit`. Only the service role can call it.
--   2. retention_due_applications() / retention_purge_applications(): used by
--      the Edge Function `purge-retention`. Job applications are kept for
--      ONE YEAR from the day they were sent (decided 2026-12-18); contact
--      messages and whistleblowing reports are not removed automatically.
--      Only the service role can call them, and nothing is deleted until
--      that function is deployed and scheduled.
--   3. EXECUTE on the three submit_* functions for the service role, stated
--      explicitly (the Edge Function calls them).
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. Per-address rate limit for the public forms
-- --------------------------------------------------------------------------
create table if not exists public.submit_rate_limits (
  id       bigint generated always as identity primary key,
  bucket   text        not null check (bucket in ('contact', 'complaint', 'job')),
  -- HMAC-SHA256 of the visitor's address, keyed with a secret only the Edge
  -- Function knows. Never the address itself, and never linked to a submission.
  key_hash text        not null check (key_hash ~ '^[0-9a-f]{64}$'),
  at       timestamptz not null default now()
);

create index if not exists submit_rate_limits_idx on public.submit_rate_limits (bucket, key_hash, at desc);

comment on table public.submit_rate_limits is
  'Attempts per form and hashed address, kept for one day — used by the Edge Function "submit" to limit how often one address can send a form.';

alter table public.submit_rate_limits enable row level security;
revoke all on public.submit_rate_limits from public, anon, authenticated;

-- true = this attempt is within the limit (and has been counted)
create or replace function public.submit_rate_check(p_bucket text, p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  win interval := make_interval(secs => greatest(60, least(coalesce(p_window_seconds, 3600), 86400)));
  used integer;
begin
  if p_bucket not in ('contact', 'complaint', 'job') or coalesce(p_key, '') !~ '^[0-9a-f]{64}$' or coalesce(p_max, 0) < 1 then
    return false;
  end if;

  -- One address at a time, so two requests cannot both slip under the limit
  perform pg_advisory_xact_lock(hashtext(p_bucket || ':' || p_key));

  select count(*) into used from public.submit_rate_limits r
   where r.bucket = p_bucket and r.key_hash = p_key and r.at > now() - win;
  if used >= p_max then
    return false;
  end if;

  insert into public.submit_rate_limits (bucket, key_hash) values (p_bucket, p_key);
  delete from public.submit_rate_limits where at < now() - interval '1 day';
  return true;
end;
$$;

revoke all on function public.submit_rate_check(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.submit_rate_check(text, text, integer, integer) to service_role;

-- --------------------------------------------------------------------------
-- 2. Retention: job applications older than one year
-- --------------------------------------------------------------------------
-- The age rule is written here, in one place, and checked by BOTH functions:
-- the purge deletes a row only if it is still past the limit, whatever ids
-- it is given.
create or replace function public.retention_limit()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '1 year'; $$;

-- The oldest applications that are due, with the resume file to remove first
create or replace function public.retention_due_applications(p_limit integer default 200)
returns table (id uuid, attachment_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.attachment_path
    from public.job_applications a
   where a.created_at < now() - public.retention_limit()
   order by a.created_at
   limit greatest(1, least(coalesce(p_limit, 200), 500));
$$;

-- Deletes the given applications that are past the limit; returns how many.
-- Writes ONE line to the audit log per run (a count — no names, no numbers).
create or replace function public.retention_purge_applications(p_ids uuid[])
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  with gone as (
    delete from public.job_applications a
     where a.id = any (coalesce(p_ids, '{}'::uuid[]))
       and a.created_at < now() - public.retention_limit()
    returning 1
  )
  select count(*) into removed from gone;

  if removed > 0 then
    insert into public.admin_audit_logs (actor_id, actor_email, category, action, entity_id, detail)
    values (null, 'system (retention)', 'applications', 'delete', null,
            'ลบอัตโนมัติตามอายุการเก็บข้อมูล (เกิน 1 ปี) ใบสมัคร: ' || removed || ' รายการ');
  end if;
  return removed;
end;
$$;

revoke all on function public.retention_limit(), public.retention_due_applications(integer), public.retention_purge_applications(uuid[])
  from public, anon, authenticated;
grant execute on function public.retention_limit(), public.retention_due_applications(integer), public.retention_purge_applications(uuid[])
  to service_role;

-- --------------------------------------------------------------------------
-- 3. The Edge Function calls the same RPCs the website calls today
-- --------------------------------------------------------------------------
grant execute on function public.submit_contact(jsonb), public.submit_complaint(jsonb), public.submit_job_application(jsonb) to service_role;

notify pgrst, 'reload schema';

-- --------------------------------------------------------------------------
-- After running this migration
--   • Nothing changes for visitors yet.
--   • To see what a purge WOULD remove (run in the SQL editor, read-only):
--       select count(*) from public.job_applications
--        where created_at < now() - public.retention_limit();
-- ==========================================================================
