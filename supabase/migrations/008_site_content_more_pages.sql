-- ============================================================================
-- 008_site_content_more_pages.sql
-- Run AFTER 007_about_assets.sql. Safe to run twice.
--
-- /admin/site-content gets three more tabs: มูลนิธิ (/foundation/),
-- ดาวน์โหลดเอกสาร (/downloads/) and ข้อมูลติดต่อและส่วนกลาง. Their texts are
-- ordinary site_contents rows (pages 'foundation', 'downloads', 'global');
-- the policies of 001 / 005 already cover every page. What is new:
--
--   1. The "site-assets" bucket also accepts PDF (documents of /downloads/).
--   2. Staff may upload into three more folders: foundation/, global/ and
--      docs/. Only docs/ may hold a .pdf, and a .pdf may sit nowhere else.
--   3. site_media may describe a PDF.
--
-- Unchanged: staff (admin / assistant) upload, admin deletes, no in-place
-- replacement. The bucket's size limit stays 50 MB (it is one limit for the
-- whole bucket); the back office refuses a PDF over 20 MB and a picture over
-- 5 MB before uploading. Everything in this bucket is PUBLIC: never upload
-- an internal document.
-- ============================================================================

update storage.buckets
   set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm', 'application/pdf']
 where id = 'site-assets';

drop policy if exists "site-assets: staff upload" on storage.objects;
create policy "site-assets: staff upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'site-assets'
    and public.is_staff()
    and (
      name ~ '^(news|home|businesses|ventures|about|foundation|global)/[a-z0-9][a-z0-9\-]{0,99}\.(jpg|png|webp|avif|mp4|webm)$'
      or name ~ '^docs/[a-z0-9][a-z0-9\-]{0,99}\.pdf$'
    )
  );

alter table public.site_media drop constraint if exists site_media_mime_type_check;
alter table public.site_media add constraint site_media_mime_type_check check (
  mime_type is null
  or mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/svg+xml', 'video/mp4', 'video/webm', 'application/pdf')
);
