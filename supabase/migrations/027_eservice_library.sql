-- ==========================================================================
-- 027 — E-Service: library of company policies and handbooks (PDF)
--
-- APPLIED on Supabase by the owner (2026-12-28).
-- Needs 016, 019, 021. Test on staging first. Safe to run twice.
-- Only adds: no existing table, policy or function is changed.
--
--   library_documents   one row per subject (title, category, summary, search words)
--   library_versions    the PDF files of it: draft → current → replaced
--   bucket "library-files"   private, PDF only, 20 MB
--
-- Who gets what
--   active employee     the current version of documents that are in use
--   HR / admin          everything, drafts and old versions too
--   anyone else         nothing
-- Every active employee can read what is published here: it is not a place for
-- confidential papers or papers about one person.
--
-- All changes go through the functions below (HR / admin only); each one writes
-- a line in the audit log. A version that has been published is never changed or
-- deleted, neither the row nor the file: it can only be replaced or taken out of use.
-- ==========================================================================

create table if not exists public.library_documents (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(btrim(title)) between 1 and 160),
  category   text not null check (category in ('work_rules', 'leave_benefits', 'safety', 'it_privacy', 'handbook')),
  summary    text check (char_length(summary) <= 600),
  keywords   text check (char_length(keywords) <= 300),
  retired_at timestamptz,          -- null = in use
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.library_versions (
  id             uuid primary key default gen_random_uuid(),
  document_id    uuid not null references public.library_documents (id) on delete cascade,
  label          text not null check (char_length(btrim(label)) between 1 and 20),   -- '1.0', '2/2569'
  effective_date date not null,
  file_path      text not null unique check (file_path ~ '^[0-9a-f\-]{36}\.pdf$'),    -- in bucket "library-files"
  file_name      text not null check (char_length(file_name) between 1 and 200),
  status         text not null default 'draft' check (status in ('draft', 'current', 'replaced')),
  published_at   timestamptz,
  created_at     timestamptz not null default now(),
  unique (document_id, label),
  check ((status = 'draft') = (published_at is null))
);
create unique index if not exists library_versions_one_current on public.library_versions (document_id) where status = 'current';
create unique index if not exists library_versions_one_draft   on public.library_versions (document_id) where status = 'draft';

drop trigger if exists library_documents_touch on public.library_documents;
create trigger library_documents_touch before update on public.library_documents
  for each row execute function public.touch_updated_at();

-- --------------------------------------------------------------------------
-- Reading
-- --------------------------------------------------------------------------
-- In use and published? SECURITY DEFINER, so that the two policies below do not call each other.
create or replace function public.eservice_library_open(p_document uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.library_documents d
    join public.library_versions v on v.document_id = d.id and v.status = 'current'
    where d.id = p_document and d.retired_at is null
  );
$$;

revoke all on public.library_documents, public.library_versions from public, anon, authenticated;
grant select on public.library_documents, public.library_versions to authenticated;
alter table public.library_documents enable row level security;
alter table public.library_versions  enable row level security;

drop policy if exists "library: read" on public.library_documents;
create policy "library: read" on public.library_documents for select to authenticated
  using ((select public.can_eservice_hr())
      or ((select public.is_eservice_member()) and public.eservice_library_open(id)));

drop policy if exists "library: read" on public.library_versions;
create policy "library: read" on public.library_versions for select to authenticated
  using ((select public.can_eservice_hr())
      or ((select public.is_eservice_member()) and status = 'current' and public.eservice_library_open(document_id)));

-- --------------------------------------------------------------------------
-- Changing (HR / admin)
-- --------------------------------------------------------------------------
-- Internal: refuses everyone but HR
create or replace function public.eservice_library_guard()
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.can_eservice_hr() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

-- Internal: one line in the audit log
create or replace function public.eservice_library_log(p_action text, p_document uuid, p_detail text)
returns void language sql security definer set search_path = ''
as $$
  insert into public.admin_audit_logs (actor_id, actor_email, category, action, entity_id, detail)
  values ((select auth.uid()), left(coalesce(nullif((select auth.jwt()) ->> 'email', ''), 'unknown'), 320),
          'eservice', p_action, p_document::text, left(p_detail, 500));
$$;

-- Internal: checks the texts of a document
create or replace function public.eservice_library_check_texts(p_title text, p_category text, p_summary text, p_keywords text)
returns void language plpgsql immutable set search_path = ''
as $$
begin
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 160 then
    raise exception 'CSG_LIB_TITLE' using errcode = 'P0001';
  end if;
  if coalesce(p_category, '') not in ('work_rules', 'leave_benefits', 'safety', 'it_privacy', 'handbook') then
    raise exception 'CSG_LIB_CATEGORY' using errcode = 'P0001';
  end if;
  if char_length(coalesce(p_summary, '')) > 600 or char_length(coalesce(p_keywords, '')) > 300 then
    raise exception 'CSG_TOO_LONG' using errcode = 'P0001';
  end if;
end;
$$;

-- Internal: adds the draft row for a file that has just been uploaded
create or replace function public.eservice_library_put_draft(p_document uuid, p_label text, p_effective date, p_path text, p_file_name text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if char_length(btrim(coalesce(p_label, ''))) not between 1 and 20 then
    raise exception 'CSG_LIB_LABEL' using errcode = 'P0001';
  end if;
  if p_effective is null then
    raise exception 'CSG_LIB_DATE' using errcode = 'P0001';
  end if;
  if coalesce(p_path, '') !~ '^[0-9a-f\-]{36}\.pdf$'
     or not exists (select 1 from storage.objects o where o.bucket_id = 'library-files' and o.name = p_path) then
    raise exception 'CSG_LIB_FILE' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.library_versions v where v.document_id = p_document and v.status = 'draft') then
    raise exception 'CSG_LIB_HAS_DRAFT' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.library_versions v where v.document_id = p_document and v.label = btrim(p_label)) then
    raise exception 'CSG_LIB_SAME_LABEL' using errcode = 'P0001';
  end if;
  insert into public.library_versions (document_id, label, effective_date, file_path, file_name)
  values (p_document, btrim(p_label), p_effective, p_path, left(coalesce(nullif(btrim(p_file_name), ''), 'document.pdf'), 200));
end;
$$;

-- A new document with its first file, as a draft
create or replace function public.eservice_library_add(
  p_title text, p_category text, p_summary text, p_keywords text,
  p_label text, p_effective date, p_path text, p_file_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  doc uuid;
begin
  perform public.eservice_library_guard();
  perform public.eservice_library_check_texts(p_title, p_category, p_summary, p_keywords);
  insert into public.library_documents (title, category, summary, keywords)
  values (btrim(p_title), p_category, nullif(btrim(coalesce(p_summary, '')), ''), nullif(btrim(coalesce(p_keywords, '')), ''))
  returning id into doc;
  perform public.eservice_library_put_draft(doc, p_label, p_effective, p_path, p_file_name);
  perform public.eservice_library_log('create', doc, 'เพิ่มเอกสารในคลัง “' || btrim(p_title) || '” ฉบับ ' || btrim(p_label) || ' (ฉบับร่าง)');
  return doc;
end;
$$;

-- Title, category, summary and search words
create or replace function public.eservice_library_edit(p_document uuid, p_title text, p_category text, p_summary text, p_keywords text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform public.eservice_library_guard();
  perform public.eservice_library_check_texts(p_title, p_category, p_summary, p_keywords);
  update public.library_documents
     set title = btrim(p_title), category = p_category,
         summary = nullif(btrim(coalesce(p_summary, '')), ''), keywords = nullif(btrim(coalesce(p_keywords, '')), '')
   where id = p_document;
  if not found then
    raise exception 'CSG_LIB_NOT_FOUND' using errcode = 'P0001';
  end if;
  perform public.eservice_library_log('update', p_document, 'แก้ไขข้อมูลเอกสารในคลัง “' || btrim(p_title) || '”');
end;
$$;

-- Another version, as a draft; the current one stays until this one is published
create or replace function public.eservice_library_add_version(p_document uuid, p_label text, p_effective date, p_path text, p_file_name text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  doc public.library_documents;
begin
  perform public.eservice_library_guard();
  select * into doc from public.library_documents where id = p_document for update;
  if not found then
    raise exception 'CSG_LIB_NOT_FOUND' using errcode = 'P0001';
  end if;
  perform public.eservice_library_put_draft(p_document, p_label, p_effective, p_path, p_file_name);
  perform public.eservice_library_log('create', p_document, 'เพิ่มฉบับร่าง ' || btrim(p_label) || ' ของเอกสาร “' || doc.title || '”');
end;
$$;

-- Draft → current; the version before it becomes "replaced".
-- A version that replaces another cannot be published before its date, or staff
-- would lose the rules that still apply.
create or replace function public.eservice_library_publish(p_document uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  doc public.library_documents;
  ver public.library_versions;
begin
  perform public.eservice_library_guard();
  select * into doc from public.library_documents where id = p_document for update;
  if not found then
    raise exception 'CSG_LIB_NOT_FOUND' using errcode = 'P0001';
  end if;
  select * into ver from public.library_versions v where v.document_id = p_document and v.status = 'draft';
  if not found then
    raise exception 'CSG_LIB_NO_DRAFT' using errcode = 'P0001';
  end if;
  if doc.retired_at is not null then
    raise exception 'CSG_LIB_RETIRED' using errcode = 'P0001';
  end if;
  if ver.effective_date > (now() at time zone 'Asia/Bangkok')::date
     and exists (select 1 from public.library_versions v where v.document_id = p_document and v.status = 'current') then
    raise exception 'CSG_LIB_TOO_EARLY' using errcode = 'P0001';
  end if;
  update public.library_versions set status = 'replaced' where document_id = p_document and status = 'current';
  update public.library_versions set status = 'current', published_at = now() where id = ver.id;
  perform public.eservice_library_log('status', p_document, 'เผยแพร่เอกสาร “' || doc.title || '” ฉบับ ' || ver.label);
end;
$$;

-- Deletes the draft, and the document with it when nothing was ever published.
-- Returns the path of the file, for the browser to remove.
create or replace function public.eservice_library_delete_draft(p_document uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  doc public.library_documents;
  ver public.library_versions;
begin
  perform public.eservice_library_guard();
  select * into doc from public.library_documents where id = p_document for update;
  if not found then
    raise exception 'CSG_LIB_NOT_FOUND' using errcode = 'P0001';
  end if;
  delete from public.library_versions v where v.document_id = p_document and v.status = 'draft' returning * into ver;
  if not found then
    raise exception 'CSG_LIB_NO_DRAFT' using errcode = 'P0001';
  end if;
  delete from public.library_documents d
   where d.id = p_document and not exists (select 1 from public.library_versions v where v.document_id = d.id);
  perform public.eservice_library_log('delete', p_document, 'ลบฉบับร่าง ' || ver.label || ' ของเอกสาร “' || doc.title || '”');
  return ver.file_path;
end;
$$;

-- Take a document out of use, or bring it back
create or replace function public.eservice_library_retire(p_document uuid, p_retired boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  doc public.library_documents;
begin
  perform public.eservice_library_guard();
  update public.library_documents
     set retired_at = case when p_retired then coalesce(retired_at, now()) end
   where id = p_document
  returning * into doc;
  if not found then
    raise exception 'CSG_LIB_NOT_FOUND' using errcode = 'P0001';
  end if;
  perform public.eservice_library_log('status', p_document,
    case when p_retired then 'เลิกใช้เอกสาร “' else 'นำเอกสารกลับมาใช้ “' end || doc.title || '”');
end;
$$;

revoke all on function
  public.eservice_library_open(uuid), public.eservice_library_guard(), public.eservice_library_log(text, uuid, text),
  public.eservice_library_check_texts(text, text, text, text), public.eservice_library_put_draft(uuid, text, date, text, text),
  public.eservice_library_add(text, text, text, text, text, date, text, text),
  public.eservice_library_edit(uuid, text, text, text, text),
  public.eservice_library_add_version(uuid, text, date, text, text),
  public.eservice_library_publish(uuid), public.eservice_library_delete_draft(uuid), public.eservice_library_retire(uuid, boolean)
  from public, anon, authenticated;
-- The internal ones stay closed; "open" is needed by the read policies
grant execute on function
  public.eservice_library_open(uuid),
  public.eservice_library_add(text, text, text, text, text, date, text, text),
  public.eservice_library_edit(uuid, text, text, text, text),
  public.eservice_library_add_version(uuid, text, date, text, text),
  public.eservice_library_publish(uuid), public.eservice_library_delete_draft(uuid), public.eservice_library_retire(uuid, boolean)
  to authenticated;

-- --------------------------------------------------------------------------
-- Storage: "<uuid>.pdf". No update policy: a file is never overwritten.
-- --------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('library-files', 'library-files', false, 20971520, array['application/pdf'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "library files: hr upload" on storage.objects;
create policy "library files: hr upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'library-files' and (select public.can_eservice_hr())
    and name ~ '^[0-9a-f\-]{36}\.pdf$');

-- The row level security of library_versions decides which files an employee gets
drop policy if exists "library files: read" on storage.objects;
create policy "library files: read" on storage.objects for select to authenticated
  using (bucket_id = 'library-files'
    and ((select public.can_eservice_hr())
         or exists (select 1 from public.library_versions v where v.file_path = objects.name)));

-- Only files that no version uses: a deleted draft, or an upload that went wrong
drop policy if exists "library files: hr delete unused" on storage.objects;
create policy "library files: hr delete unused" on storage.objects for delete to authenticated
  using (bucket_id = 'library-files' and (select public.can_eservice_hr())
    and not exists (select 1 from public.library_versions v where v.file_path = objects.name));

notify pgrst, 'reload schema';

-- ==========================================================================
-- Test after running (on staging; sign in as each kind of account)
--  1. HR adds a document with a PDF: it is a draft. An employee does not see it.
--  2. HR publishes it: the employee sees it and can open the file.
--  3. HR adds a second version dated today and publishes it: the employee sees
--     only the new one; HR still sees both and can open the old file.
--  4. A second version dated next month: publishing answers CSG_LIB_TOO_EARLY and
--     the first one stays in force.
--  5. HR takes the document out of use: it is gone for the employee; the old
--     link of step 2 stops working after a few minutes.
--  6. Employee, manager, viewer: eservice_library_add / _publish / _retire answer
--     42501; insert into library_documents is refused; uploading to library-files
--     is refused.
--  7. HR deletes the first draft of a new document: row and file are gone.
--     Deleting the file of a published version is refused (nothing is deleted).
--  8. A signed-in account that is neither an employee nor HR: no rows.
--  9. The audit log has one line for each change of steps 1–7.
-- ==========================================================================
