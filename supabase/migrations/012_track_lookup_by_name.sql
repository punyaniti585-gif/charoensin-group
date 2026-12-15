-- ==========================================================================
-- 012 — /track: find a reference by name, and a calm "ended" status
-- --------------------------------------------------------------------------
--   1. track_status(ref): a rejected job application now reads 'ended'
--      ("consideration ended") instead of 'decided'. 'passed' stays 'decided'.
--   2. track_lookup(p_name, p_contact): for visitors who lost their number.
--      BOTH values must match the same row — the full name AND the phone
--      number or e-mail given when submitting. It returns only the reference,
--      kind, the job position title, the public status and the two dates;
--      never a name, phone, e-mail or message. At most 10 rows, newest first.
--
--      Whistleblowing reports are NOT searchable by name on purpose: someone
--      who knows a reporter's name and phone must not be able to learn that
--      a report exists. They can only be opened with the WB- number.
--
--   3. A small throttle, because the site has no server of its own to rate
--      limit: 5 searches that find nothing per name within 15 minutes, then
--      the function answers {"throttled": true} for that name until the
--      window passes. Only a SHA-256 of the normalised name is stored, and
--      rows older than a day are removed on every call.
--
-- Safe to run more than once. Run after 011.
-- ==========================================================================

create table if not exists public.track_lookup_attempts (
  id           bigint generated always as identity primary key,
  name_hash    text        not null,
  attempted_at timestamptz not null default now()
);
create index if not exists track_lookup_attempts_idx
  on public.track_lookup_attempts (name_hash, attempted_at desc);

comment on table public.track_lookup_attempts is
  'Failed /track name searches (hash of the name only) — used by track_lookup() to throttle guessing.';

-- Nobody reads or writes this table directly; only track_lookup() (definer) does
alter table public.track_lookup_attempts enable row level security;
revoke all on public.track_lookup_attempts from public, anon, authenticated;

-- --------------------------------------------------------------------------
-- track_status: same as 011, except job 'rejected' → 'ended'
-- --------------------------------------------------------------------------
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

  return result;
end;
$$;

-- --------------------------------------------------------------------------
-- track_lookup: name + (phone or e-mail) → list of the visitor's references
-- --------------------------------------------------------------------------
create or replace function public.track_lookup(p_name text, p_contact text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name    text := lower(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'));
  v_contact text := lower(btrim(coalesce(p_contact, '')));
  v_email   text;
  v_phone   text;
  v_phone2  text;           -- same number written the other way (+66… ↔ 0…)
  v_hash    text;
  v_items   jsonb;
  empty     constant jsonb := jsonb_build_object('throttled', false, 'items', '[]'::jsonb);
begin
  if char_length(v_name) not between 2 and 120 or char_length(v_contact) not between 5 and 254 then
    return empty;
  end if;

  if position('@' in v_contact) > 0 then
    v_email := v_contact;
  else
    v_phone := regexp_replace(v_contact, '[\s\-.()]', '', 'g');
    if v_phone !~ '^(\+[1-9][0-9]{7,14}|0[0-9]{8,9})$' then
      return empty;
    end if;
    v_phone2 := case
                  when v_phone like '+66%' then '0' || substr(v_phone, 4)
                  when v_phone like '0%'   then '+66' || substr(v_phone, 2)
                  else v_phone
                end;
  end if;

  v_hash := encode(sha256(convert_to(v_name, 'UTF8')), 'hex');
  delete from public.track_lookup_attempts where attempted_at < now() - interval '1 day';

  if (select count(*) from public.track_lookup_attempts t
       where t.name_hash = v_hash and t.attempted_at > now() - interval '15 minutes') >= 5 then
    return jsonb_build_object('throttled', true, 'items', '[]'::jsonb);
  end if;

  select coalesce(jsonb_agg(to_jsonb(m) order by m.created_at desc), '[]'::jsonb)
    into v_items
    from (
      select *
        from (
          select 'job'::text as kind,
                 a.application_no as ref,
                 a.position_title as title,
                 case a.status::text
                   when 'interview' then 'interview'
                   when 'passed' then 'decided'
                   when 'rejected' then 'ended'
                   else 'new'
                 end as status,
                 a.created_at,
                 a.updated_at
            from public.job_applications a
           where lower(regexp_replace(btrim(a.full_name), '\s+', ' ', 'g')) = v_name
             and ((v_email is not null and a.email = v_email)
               or (v_phone is not null and a.phone in (v_phone, v_phone2)))
          union all
          select 'contact'::text,
                 c.ticket_no,
                 null::text,
                 case c.status::text
                   when 'in_progress' then 'in_progress'
                   when 'resolved' then 'resolved'
                   else 'new'
                 end,
                 c.created_at,
                 case when c.status::text = 'spam' then c.created_at else c.updated_at end
            from public.contact_submissions c
           where lower(regexp_replace(btrim(c.full_name), '\s+', ' ', 'g')) = v_name
             and ((v_email is not null and c.email = v_email)
               or (v_phone is not null and c.phone in (v_phone, v_phone2)))
        ) u
       order by u.created_at desc
       limit 10
    ) m;

  if jsonb_array_length(v_items) = 0 then
    insert into public.track_lookup_attempts (name_hash) values (v_hash);
  end if;

  return jsonb_build_object('throttled', false, 'items', v_items);
end;
$$;

comment on function public.track_lookup(text, text) is
  'Public /track search by full name + phone or e-mail (both must match). Returns references, kind, job title, public status and dates only. Whistleblowing reports are excluded. Throttled per name.';

revoke all on function public.track_lookup(text, text) from public, anon, authenticated;
grant execute on function public.track_lookup(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
