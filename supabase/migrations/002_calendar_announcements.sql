-- Desk calendar announcements on /news (read by src/lib/calendar-feed.ts).
-- DRAFT — not applied yet. Editors add rows in the Supabase dashboard (or a
-- future admin screen); the public site reads published rows with the anon key.

create table if not exists public.calendar_announcements (
  id          uuid primary key default gen_random_uuid(),
  date        date not null,                 -- the day the notice refers to
  title       text not null check (char_length(title) between 1 and 200),
  body        text check (char_length(body) <= 2000),
  link        text check (char_length(link) <= 500),   -- optional: page with the full story (/news/... or https://...)
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists calendar_announcements_date_idx on public.calendar_announcements (date);
create index if not exists calendar_announcements_created_idx on public.calendar_announcements (created_at desc);

alter table public.calendar_announcements enable row level security;

-- Visitors: read published notices only. No insert/update/delete for anon.
drop policy if exists "anon reads published announcements" on public.calendar_announcements;
create policy "anon reads published announcements"
  on public.calendar_announcements
  for select
  to anon
  using (published);

grant select on public.calendar_announcements to anon;
