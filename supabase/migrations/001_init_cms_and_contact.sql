-- ==========================================================================
-- Charoensin Group — contact / whistleblowing submissions + CMS foundation
-- --------------------------------------------------------------------------
-- What this creates
--   user_roles              back-office roles: admin, assistant
--   contact_submissions     /contact form            (ticket CT-YYMMDD-XXXXXX)
--   complaint_submissions   /whistleblowing form     (ticket WB-YYMMDD-XXXXXX)
--   site_contents           editable site text   (future back office)
--   site_media              editable site images (future back office)
--   submit_contact(jsonb)   RPCs the static site calls with the anon key;
--   submit_complaint(jsonb) they insert and return the ticket number.
--
-- Security model
--   • The website only holds the PUBLIC anon key. `anon` can INSERT into the
--     two submission tables (a fixed list of columns) and nothing else: no
--     SELECT, UPDATE or DELETE, enforced by grants AND row level security.
--   • Because `anon` cannot read a row back, the ticket number is returned by
--     the SECURITY DEFINER functions submit_contact / submit_complaint.
--   • Everything the browser checks is checked again here: lengths and
--     formats (CHECK constraints), HTML stripping, the content hash (computed
--     here, never trusted from the client), the 15-minute duplicate window,
--     a flood brake, and the honeypot field.
--   • Not possible inside Postgres: per-IP rate limits and Cloudflare
--     Turnstile verification. Put an Edge Function in front of the RPCs for
--     those (see the note at the end of this file).
--   • Who sees what: assistant = contact submissions + site content;
--     admin = everything, including complaints and role management.
--     Complaints never store IP addresses or browser data.
--
-- After running this migration
--   1. Create the staff users in Supabase Auth, then give them a role:
--        insert into public.user_roles (user_id, role)
--        values ('<auth user uuid>', 'admin');
--   2. Database → Webhooks: on INSERT of contact_submissions and
--      complaint_submissions, call the Edge Function `notify-submission`
--      (see supabase/functions/notify-submission/index.ts).
--   3. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY for the
--      website build. Never expose the service-role key.
-- ==========================================================================

-- --------------------------------------------------------------------------
-- Roles
-- --------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'assistant');

create table public.user_roles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       public.app_role not null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);

comment on table public.user_roles is 'Back-office role per auth user. No row = no back-office access.';

-- SECURITY DEFINER so policies can ask "what is my role" without giving
-- every signed-in user SELECT on user_roles (and without RLS recursion).
create function public.has_role(wanted public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = wanted
  );
$$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select public.has_role('admin'); $$;

create function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select public.has_role('admin') or public.has_role('assistant'); $$;

-- --------------------------------------------------------------------------
-- Helpers
-- --------------------------------------------------------------------------

-- Plain text only: drop tags, stray angle brackets and control characters.
create function public.clean_text(value text, multiline boolean default false)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(
    btrim(
      case when multiline
        then regexp_replace(
               regexp_replace(
                 regexp_replace(
                   regexp_replace(coalesce(value, ''), '<[^>]*>', ' ', 'g'),
                   '[<>]|[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]', '', 'g'),
                 '[ \t]+', ' ', 'g'),
               '\n{3,}', E'\n\n', 'g')
        else regexp_replace(
               regexp_replace(
                 regexp_replace(coalesce(value, ''), '<[^>]*>', ' ', 'g'),
                 '[<>]|[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]', '', 'g'),
               '\s+', ' ', 'g')
      end
    ),
    ''
  );
$$;

-- SHA-256 (hex) of the normalised parts, joined with "|"
create function public.content_hash(variadic parts text[])
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(
    sha256(convert_to(
      (select string_agg(btrim(regexp_replace(lower(coalesce(p, '')), '\s+', ' ', 'g')), '|' order by ord)
         from unnest(parts) with ordinality as t(p, ord)),
      'UTF8')),
    'hex');
$$;

-- PREFIX-YYMMDD-XXXXXX. The tail is random (not a sequence) so ticket numbers
-- cannot be guessed and do not reveal how many submissions there are.
create function public.new_ticket_no(prefix text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; -- 32 chars, no 0/O/1/I
  raw bytea := uuid_send(gen_random_uuid());
  tail text := '';
begin
  for i in 0..5 loop
    tail := tail || substr(alphabet, (get_byte(raw, i) % 32) + 1, 1);
  end loop;
  return prefix || '-' || to_char(now() at time zone 'Asia/Bangkok', 'YYMMDD') || '-' || tail;
end;
$$;

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- --------------------------------------------------------------------------
-- Contact submissions
-- --------------------------------------------------------------------------
create type public.submission_status as enum ('new', 'in_progress', 'resolved', 'spam');

create table public.contact_submissions (
  id            uuid primary key default gen_random_uuid(),
  ticket_no     text not null unique,
  status        public.submission_status not null default 'new',
  full_name     text not null check (char_length(full_name) between 2 and 120),
  company       text check (company is null or char_length(company) <= 160),
  email         text not null check (char_length(email) <= 254 and email ~ '^[^\s@<>"'']+@[^\s@<>"'']+\.[^\s@<>"'']{2,}$'),
  phone         text not null check (phone ~ '^(\+[1-9][0-9]{7,14}|0[0-9]{8,9})$'),
  subject       text not null check (subject in ('business_info', 'sales', 'investor', 'office')),
  message       text not null check (char_length(message) between 10 and 3000),
  consent       boolean not null check (consent),
  lang          text check (lang is null or lang in ('th', 'en', 'zh-CN', 'zh-TW', 'ja')),
  content_hash  text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  handled_by    uuid references auth.users (id) on delete set null,
  internal_note text check (internal_note is null or char_length(internal_note) <= 4000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index contact_submissions_created_idx on public.contact_submissions (created_at desc);
create index contact_submissions_status_idx  on public.contact_submissions (status, created_at desc);
create index contact_submissions_hash_idx    on public.contact_submissions (content_hash, created_at desc);

-- --------------------------------------------------------------------------
-- Complaint (whistleblowing) submissions — a separate table on purpose, with
-- tighter access than contact_submissions.
-- --------------------------------------------------------------------------
create type public.complaint_status as enum ('new', 'reviewing', 'resolved', 'dismissed');

create table public.complaint_submissions (
  id              uuid primary key default gen_random_uuid(),
  ticket_no       text not null unique,
  status          public.complaint_status not null default 'new',
  complaint_type  text not null check (complaint_type in ('corruption', 'ethics', 'harassment', 'safety', 'privacy', 'other')),
  related_company text check (related_company is null or char_length(related_company) <= 160),
  is_anonymous    boolean not null default true,
  reporter_name   text check (reporter_name is null or char_length(reporter_name) <= 240),
  reporter_email  text check (reporter_email is null or (char_length(reporter_email) <= 254 and reporter_email ~ '^[^\s@<>"'']+@[^\s@<>"'']+\.[^\s@<>"'']{2,}$')),
  reporter_phone  text check (reporter_phone is null or reporter_phone ~ '^(\+[1-9][0-9]{7,14}|0[0-9]{8,9})$'),
  event_date      date check (event_date is null or event_date <= (now() at time zone 'Asia/Bangkok')::date + 1),
  event_place     text check (event_place is null or char_length(event_place) <= 200),
  details         text not null check (char_length(details) between 20 and 5000),
  consent         boolean not null check (consent),
  lang            text check (lang is null or lang in ('th', 'en', 'zh-CN', 'zh-TW', 'ja')),
  content_hash    text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  handled_by      uuid references auth.users (id) on delete set null,
  internal_note   text check (internal_note is null or char_length(internal_note) <= 8000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- Anonymous reports carry no identity; named reports need a name and a way to reply
  constraint complaint_identity_matches check (
    case when is_anonymous
      then reporter_name is null and reporter_email is null and reporter_phone is null
      else reporter_name is not null and (reporter_email is not null or reporter_phone is not null)
    end
  )
);

create index complaint_submissions_created_idx on public.complaint_submissions (created_at desc);
create index complaint_submissions_status_idx  on public.complaint_submissions (status, created_at desc);
create index complaint_submissions_hash_idx    on public.complaint_submissions (content_hash, created_at desc);

-- --------------------------------------------------------------------------
-- BEFORE INSERT guards — run for every insert path (RPC or direct REST), so
-- they cannot be skipped by calling the table instead of the function.
-- SECURITY DEFINER: they must read the table to find duplicates, which the
-- inserting role (anon) is not allowed to do.
-- --------------------------------------------------------------------------
create function public.guard_contact_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.full_name := public.clean_text(new.full_name);
  new.company   := public.clean_text(new.company);
  new.email     := lower(btrim(new.email));
  new.phone     := regexp_replace(coalesce(new.phone, ''), '[\s\-.()]', '', 'g');
  new.message   := public.clean_text(new.message, true);

  -- Server-owned fields: never taken from the caller
  new.id           := gen_random_uuid();
  new.ticket_no    := public.new_ticket_no('CT');
  new.content_hash := public.content_hash(new.email, new.subject, new.message);
  new.created_at   := now();
  new.updated_at   := now();
  if not public.is_staff() then
    new.status := 'new';
    new.handled_by := null;
    new.internal_note := null;
  end if;

  -- Same content twice within 15 minutes → reject (lock makes it race-safe)
  perform pg_advisory_xact_lock(hashtext(new.content_hash));
  if exists (
    select 1 from public.contact_submissions
    where content_hash = new.content_hash and created_at > now() - interval '15 minutes'
  ) then
    raise exception 'duplicate' using errcode = 'P0001';
  end if;

  -- Flood brake: more than 60 submissions in 10 minutes is not normal traffic.
  -- Tune the numbers once real volumes are known.
  if (select count(*) from public.contact_submissions where created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'busy' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger contact_submissions_guard
  before insert on public.contact_submissions
  for each row execute function public.guard_contact_submission();

create trigger contact_submissions_touch
  before update on public.contact_submissions
  for each row execute function public.touch_updated_at();

create function public.guard_complaint_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.related_company := public.clean_text(new.related_company);
  new.event_place     := public.clean_text(new.event_place);
  new.details         := public.clean_text(new.details, true);

  if new.is_anonymous then
    new.reporter_name  := null;
    new.reporter_email := null;
    new.reporter_phone := null;
  else
    new.reporter_name  := public.clean_text(new.reporter_name);
    new.reporter_email := nullif(lower(btrim(coalesce(new.reporter_email, ''))), '');
    new.reporter_phone := nullif(regexp_replace(coalesce(new.reporter_phone, ''), '[\s\-.()]', '', 'g'), '');
  end if;

  new.id           := gen_random_uuid();
  new.ticket_no    := public.new_ticket_no('WB');
  new.content_hash := public.content_hash(new.complaint_type, new.related_company, new.details);
  new.created_at   := now();
  new.updated_at   := now();
  if not public.is_admin() then
    new.status := 'new';
    new.handled_by := null;
    new.internal_note := null;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.content_hash));
  if exists (
    select 1 from public.complaint_submissions
    where content_hash = new.content_hash and created_at > now() - interval '15 minutes'
  ) then
    raise exception 'duplicate' using errcode = 'P0001';
  end if;

  if (select count(*) from public.complaint_submissions where created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'busy' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger complaint_submissions_guard
  before insert on public.complaint_submissions
  for each row execute function public.guard_complaint_submission();

create trigger complaint_submissions_touch
  before update on public.complaint_submissions
  for each row execute function public.touch_updated_at();

-- --------------------------------------------------------------------------
-- RPCs called by the website (anon key). They insert and return the ticket.
-- --------------------------------------------------------------------------
create function public.submit_contact(payload jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  ticket text;
begin
  -- Honeypot: real visitors never fill the hidden "website" field
  if coalesce(payload ->> 'website', '') <> '' then
    raise exception 'rejected' using errcode = 'P0001';
  end if;

  insert into public.contact_submissions (full_name, company, email, phone, subject, message, consent, lang, ticket_no, content_hash)
  values (
    payload ->> 'full_name',
    payload ->> 'company',
    payload ->> 'email',
    payload ->> 'phone',
    payload ->> 'subject',
    payload ->> 'message',
    coalesce((payload ->> 'consent')::boolean, false),
    payload ->> 'lang',
    'pending',                 -- replaced by the guard trigger
    repeat('0', 64)            -- replaced by the guard trigger
  )
  returning ticket_no into ticket;

  return ticket;
end;
$$;

create function public.submit_complaint(payload jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  ticket text;
begin
  if coalesce(payload ->> 'website', '') <> '' then
    raise exception 'rejected' using errcode = 'P0001';
  end if;

  insert into public.complaint_submissions (
    complaint_type, related_company, is_anonymous, reporter_name, reporter_email, reporter_phone,
    event_date, event_place, details, consent, lang, ticket_no, content_hash
  )
  values (
    payload ->> 'complaint_type',
    payload ->> 'related_company',
    coalesce((payload ->> 'is_anonymous')::boolean, true),
    payload ->> 'reporter_name',
    payload ->> 'reporter_email',
    payload ->> 'reporter_phone',
    nullif(payload ->> 'event_date', '')::date,
    payload ->> 'event_place',
    payload ->> 'details',
    coalesce((payload ->> 'consent')::boolean, false),
    payload ->> 'lang',
    'pending',
    repeat('0', 64)
  )
  returning ticket_no into ticket;

  return ticket;
end;
$$;

-- --------------------------------------------------------------------------
-- CMS foundation (for the future back office)
-- --------------------------------------------------------------------------
create table public.site_contents (
  id         uuid primary key default gen_random_uuid(),
  page       text not null check (page ~ '^[a-z0-9][a-z0-9\-/]{0,79}$'),   -- e.g. 'home', 'about', 'careers'
  key        text not null check (key ~ '^[a-zA-Z0-9][a-zA-Z0-9_.\-]{0,119}$'), -- e.g. 'hero.title'
  lang       text not null check (lang in ('th', 'en', 'zh-CN', 'zh-TW', 'ja')),
  value      text not null check (char_length(value) <= 20000),
  published  boolean not null default false,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (page, key, lang)
);

create table public.site_media (
  id          uuid primary key default gen_random_uuid(),
  slot        text not null unique check (slot ~ '^[a-z0-9][a-z0-9_.\-/]{0,119}$'), -- e.g. 'contact.hero'
  bucket      text not null default 'site-media',
  path        text not null check (char_length(path) <= 500),   -- object path inside the Storage bucket
  alt         jsonb not null default '{}'::jsonb,               -- {"th": "...", "en": "..."}
  mime_type   text check (mime_type is null or mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/svg+xml')),
  width       integer check (width is null or width > 0),
  height      integer check (height is null or height > 0),
  published   boolean not null default false,
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger site_contents_touch before update on public.site_contents
  for each row execute function public.touch_updated_at();
create trigger site_media_touch before update on public.site_media
  for each row execute function public.touch_updated_at();

-- --------------------------------------------------------------------------
-- Privileges: start from nothing, then grant the minimum
-- --------------------------------------------------------------------------
revoke all on public.user_roles, public.contact_submissions, public.complaint_submissions,
              public.site_contents, public.site_media
  from anon, authenticated, public;

revoke all on function
  public.has_role(public.app_role), public.is_admin(), public.is_staff(),
  public.clean_text(text, boolean), public.content_hash(text[]), public.new_ticket_no(text),
  public.touch_updated_at(), public.guard_contact_submission(), public.guard_complaint_submission(),
  public.submit_contact(jsonb), public.submit_complaint(jsonb)
  from public, anon, authenticated;

grant execute on function public.submit_contact(jsonb), public.submit_complaint(jsonb) to anon, authenticated;
grant execute on function public.has_role(public.app_role), public.is_admin(), public.is_staff() to authenticated;

-- anon / signed-in visitors: INSERT only, and only the columns a visitor fills in
grant insert (full_name, company, email, phone, subject, message, consent, lang, ticket_no, content_hash)
  on public.contact_submissions to anon, authenticated;
grant insert (complaint_type, related_company, is_anonymous, reporter_name, reporter_email, reporter_phone,
              event_date, event_place, details, consent, lang, ticket_no, content_hash)
  on public.complaint_submissions to anon, authenticated;

-- staff (narrowed further by RLS below): read, and change only the handling fields
grant select, delete on public.contact_submissions, public.complaint_submissions to authenticated;
grant update (status, handled_by, internal_note) on public.contact_submissions, public.complaint_submissions to authenticated;

grant select on public.site_contents, public.site_media to anon, authenticated;
grant insert, update, delete on public.site_contents, public.site_media to authenticated;
grant select, insert, update, delete on public.user_roles to authenticated;

-- --------------------------------------------------------------------------
-- Row level security
-- --------------------------------------------------------------------------
alter table public.user_roles            enable row level security;
alter table public.contact_submissions   enable row level security;
alter table public.complaint_submissions enable row level security;
alter table public.site_contents         enable row level security;
alter table public.site_media            enable row level security;

-- user_roles: a user sees their own role; only admins manage roles
create policy "roles: read own or admin" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy "roles: admin insert" on public.user_roles
  for insert to authenticated with check (public.is_admin());
create policy "roles: admin update" on public.user_roles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "roles: admin delete" on public.user_roles
  for delete to authenticated using (public.is_admin());

-- contact_submissions: anyone may INSERT; admin + assistant read and handle; admin deletes.
-- There is deliberately NO select / update / delete policy for anon.
create policy "contact: anyone can submit" on public.contact_submissions
  for insert to anon, authenticated with check (consent);
create policy "contact: staff read" on public.contact_submissions
  for select to authenticated using (public.is_staff());
create policy "contact: staff handle" on public.contact_submissions
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "contact: admin delete" on public.contact_submissions
  for delete to authenticated using (public.is_admin());

-- complaint_submissions: anyone may INSERT; ONLY admin reads, handles, deletes.
create policy "complaint: anyone can submit" on public.complaint_submissions
  for insert to anon, authenticated with check (consent);
create policy "complaint: admin read" on public.complaint_submissions
  for select to authenticated using (public.is_admin());
create policy "complaint: admin handle" on public.complaint_submissions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "complaint: admin delete" on public.complaint_submissions
  for delete to authenticated using (public.is_admin());

-- site_contents / site_media: the public reads published rows; staff edit; admin deletes
create policy "contents: public read published" on public.site_contents
  for select to anon, authenticated using (published or public.is_staff());
create policy "contents: staff insert" on public.site_contents
  for insert to authenticated with check (public.is_staff());
create policy "contents: staff update" on public.site_contents
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "contents: admin delete" on public.site_contents
  for delete to authenticated using (public.is_admin());

create policy "media: public read published" on public.site_media
  for select to anon, authenticated using (published or public.is_staff());
create policy "media: staff insert" on public.site_media
  for insert to authenticated with check (public.is_staff());
create policy "media: staff update" on public.site_media
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "media: admin delete" on public.site_media
  for delete to authenticated using (public.is_admin());

-- --------------------------------------------------------------------------
-- Later hardening (not in this migration)
--   • Cloudflare Turnstile + per-IP rate limit: add an Edge Function
--     `submit` that verifies `captcha_token` with Cloudflare, rate-limits by
--     IP, then calls submit_contact / submit_complaint with the service role.
--     When it is live, revoke EXECUTE on the two RPCs and the INSERT grants
--     from anon so the Edge Function is the only way in.
--   • Retention: decide how long submissions are kept (PDPA) and schedule a
--     purge with pg_cron.
-- --------------------------------------------------------------------------
