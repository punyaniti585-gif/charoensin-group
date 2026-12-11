-- ============================================================================
-- 007_about_assets.sql
-- Run AFTER 006_news_and_cms.sql. Safe to run twice.
--
-- /admin/site-content gets a third tab, "เกี่ยวกับเรา (/about/)". Its texts
-- are ordinary site_contents rows (page 'about') and need nothing new: the
-- policies of 001 / 005 already cover every page. Its pictures go to the
-- public "site-assets" bucket under the folder "about/", which the upload
-- policy of 006 does not allow yet. This file only widens that folder list.
--
-- Unchanged: staff (admin / assistant) upload, admin deletes, no in-place
-- replacement, images and video types and size limits as set on the bucket.
-- ============================================================================

drop policy if exists "site-assets: staff upload" on storage.objects;
create policy "site-assets: staff upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'site-assets'
    and public.is_staff()
    and name ~ '^(news|home|businesses|ventures|about)/[a-z0-9][a-z0-9\-]{0,99}\.(jpg|png|webp|avif|mp4|webm)$'
  );
