-- ==========================================================================
-- 010 — Media library (/admin/media)
-- ==========================================================================
-- Run AFTER 009 (it uses can_content() and the audit log), once, in the
-- Supabase SQL editor. Safe to run again.
--
-- The files themselves stay in the public "site-assets" bucket (006–008).
-- This file adds the INDEX of that bucket the back office works with:
--
--   media_files   one row per uploaded file: where it is, what the user's
--                 file was called, its type, size and upload date.
--
-- Why a table and not just the bucket listing
--   - Supabase Storage refuses object names with Thai (non-ASCII) characters.
--     A file is therefore stored under a random ASCII name and its real name
--     (Thai or not) is kept here, where it can be shown and searched.
--   - Row level security on a table is simpler to reason about than a bucket
--     listing, and every upload / removal lands in the audit log.
--
-- Who may do what
--   read, add      content roles (can_content(): super admin, content, legacy assistant)
--   remove         the same roles — but never a file that a page or a news
--                  story still uses (the trigger below refuses it)
-- ==========================================================================

create table if not exists public.media_files (
  id            uuid primary key default gen_random_uuid(),
  -- Object name inside the site-assets bucket: <folder>/<random>.<ext>
  path          text not null unique check (
                  path ~ '^(news|home|businesses|ventures|about|foundation|global|library)/[a-z0-9][a-z0-9\-]{0,99}\.(jpg|png|webp|avif|mp4|webm)$'
                  or path ~ '^docs/[a-z0-9][a-z0-9\-]{0,99}\.pdf$'
                ),
  -- The name the file had on the uploader's computer (any language)
  original_name text not null check (char_length(original_name) between 1 and 200),
  mime_type     text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm', 'application/pdf')),
  size_bytes    bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  width         integer check (width is null or (width > 0 and width <= 20000)),
  height        integer check (height is null or (height > 0 and height <= 20000)),
  uploaded_by   uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now()
);

create index if not exists media_files_created_idx on public.media_files (created_at desc);

-- Is this object still shown somewhere on the website?
create or replace function public.media_in_use(object_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.site_media m where m.path = object_path)
      or exists (
           select 1 from public.news_articles n
           where n.cover_image_url like '%/' || object_path
              or n.gallery::text like '%/' || object_path || '%'
         );
$$;

-- Insert: plain-text name, and the uploader is always the caller.
-- Delete: refused while a page or a news story still uses the file.
create or replace function public.guard_media_files()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.original_name := coalesce(left(public.clean_text(new.original_name), 200), 'file');
    new.uploaded_by := coalesce((select auth.uid()), new.uploaded_by);
    new.created_at := now();
    return new;
  end if;
  if public.media_in_use(old.path) then
    raise exception 'CSG_IN_USE: this file is still used on the website' using errcode = 'P0001';
  end if;
  return old;
end;
$$;

drop trigger if exists media_files_guard on public.media_files;
create trigger media_files_guard
  before insert or delete on public.media_files
  for each row execute function public.guard_media_files();

revoke all on function public.guard_media_files(), public.media_in_use(text) from public, anon, authenticated;
grant execute on function public.media_in_use(text) to authenticated;

-- No UPDATE at all: a row describes a file that never changes.
revoke all on public.media_files from anon, authenticated, public;
grant select, delete on public.media_files to authenticated;
grant insert (path, original_name, mime_type, size_bytes, width, height) on public.media_files to authenticated;

alter table public.media_files enable row level security;

drop policy if exists "media library: content read" on public.media_files;
create policy "media library: content read" on public.media_files
  for select to authenticated using (public.can_content());

drop policy if exists "media library: content insert" on public.media_files;
create policy "media library: content insert" on public.media_files
  for insert to authenticated with check (public.can_content());

drop policy if exists "media library: content delete" on public.media_files;
create policy "media library: content delete" on public.media_files
  for delete to authenticated using (public.can_content());

-- --------------------------------------------------------------------------
-- Storage (bucket "site-assets")
-- --------------------------------------------------------------------------
-- Pictures uploaded on /admin/media go to the "library" folder; PDF files go
-- to "docs", which 008 already allows. Names are random ASCII (see above).
drop policy if exists "site-assets: library upload" on storage.objects;
create policy "site-assets: library upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'site-assets'
    and public.can_content()
    and name ~ '^library/[a-z0-9][a-z0-9\-]{0,99}\.(jpg|png|webp|avif)$'
  );

-- Removing the object itself: content roles may do it only once the file is
-- no longer listed in media_files and nothing on the website uses it — so the
-- row (with its "in use" guard and its audit entry) always goes first.
-- Super admins keep the wider "site-assets: admin delete" policy from 006.
drop policy if exists "site-assets: library delete" on storage.objects;
create policy "site-assets: library delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'site-assets'
    and public.can_content()
    and not exists (select 1 from public.media_files f where f.path = name)
    and not public.media_in_use(name)
  );

-- --------------------------------------------------------------------------
-- Audit log: a "media" category, and uploads / removals are recorded
-- --------------------------------------------------------------------------
alter table public.admin_audit_logs drop constraint if exists admin_audit_logs_category_check;
alter table public.admin_audit_logs add constraint admin_audit_logs_category_check
  check (category in ('site', 'news', 'calendar', 'positions', 'applications', 'inbox', 'users', 'media'));

drop trigger if exists audit_media_files on public.media_files;
create trigger audit_media_files after insert or delete on public.media_files
  for each row execute function public.audit_row_change('media', 'ไฟล์ในคลังสื่อ', 'original_name');

notify pgrst, 'reload schema';
