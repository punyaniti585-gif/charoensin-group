-- ==========================================================================
-- Charoensin Group — news articles + editable site content / media
-- --------------------------------------------------------------------------
-- NOT APPLIED YET. Run after 001, 003 and 005 (005 lets visitors read
-- site_contents / site_media at all). Safe to run twice.
--
-- What this adds
--   1. public.news_articles        press releases shown on /news and the
--                                  home page, managed in /admin/news.
--   2. storage bucket "site-assets" PUBLIC bucket for cover photos, logos,
--                                  slides and presentation clips uploaded
--                                  from the back office.
--   3. site_media                  may now describe a video, and points at
--                                  "site-assets" by default.
--
-- Who can do what
--   news_articles   read published: everyone (anon looks at `published` only)
--                   read drafts, insert, update: admin + assistant
--                   delete: admin
--   site-assets     download: everyone (public bucket — never put anything
--                   private in it)
--                   upload: admin + assistant, only jpg / png / webp / avif /
--                   mp4 / webm, 50 MB, into a known folder
--                   delete: admin
--   SVG is deliberately NOT allowed: an SVG file can carry script, and this
--   bucket is public.
--
-- The back office runs in the browser, so these policies — not the forms —
-- are what actually stops an unauthorised write.
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. news_articles
-- --------------------------------------------------------------------------
create table if not exists public.news_articles (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9][a-z0-9\-]{1,79}$'),
  -- executive = ข่าวสารผู้บริหาร, announcements = ประกาศบริษัท,
  -- activities = กิจกรรมองค์กร, sustainability = ความยั่งยืน
  category        text not null check (category in ('executive', 'announcements', 'activities', 'sustainability')),
  title_th        text not null check (char_length(title_th) between 2 and 200),
  title_en        text check (title_en is null or char_length(title_en) <= 200),
  excerpt_th      text check (excerpt_th is null or char_length(excerpt_th) <= 400),
  excerpt_en      text check (excerpt_en is null or char_length(excerpt_en) <= 400),
  -- Plain text; a blank line starts a new paragraph. Never rendered as HTML.
  content_th      text not null default '' check (char_length(content_th) <= 20000),
  content_en      text check (content_en is null or char_length(content_en) <= 20000),
  highlights      text[] not null default '{}' check (cardinality(highlights) <= 8),
  highlights_en   text[] not null default '{}' check (cardinality(highlights_en) <= 8),
  -- A file of this website (/img/…) or an https address (the site-assets bucket)
  cover_image_url text check (
    cover_image_url is null
    or (char_length(cover_image_url) <= 500 and cover_image_url ~ '^(/img/|https://)[^\s<>"'']+$')
  ),
  gallery         text[] not null default '{}' check (cardinality(gallery) <= 12),
  external_url    text check (
    external_url is null
    or (char_length(external_url) <= 500 and external_url ~ '^https://[^\s<>"'']+$')
  ),
  published_at    date not null default ((now() at time zone 'Asia/Bangkok')::date),
  published       boolean not null default false,
  featured        boolean not null default false,
  updated_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists news_articles_public_idx
  on public.news_articles (published_at desc) where published;

drop trigger if exists news_articles_touch on public.news_articles;
create trigger news_articles_touch before update on public.news_articles
  for each row execute function public.touch_updated_at();

revoke all on public.news_articles from anon, authenticated, public;
grant select on public.news_articles to anon, authenticated;
grant insert (slug, category, title_th, title_en, excerpt_th, excerpt_en, content_th, content_en,
              highlights, highlights_en, cover_image_url, gallery, external_url,
              published_at, published, featured, updated_by),
      update (category, title_th, title_en, excerpt_th, excerpt_en, content_th, content_en,
              highlights, highlights_en, cover_image_url, gallery, external_url,
              published_at, published, featured, updated_by),
      delete
  on public.news_articles to authenticated;

alter table public.news_articles enable row level security;

drop policy if exists "news: visitors read published" on public.news_articles;
create policy "news: visitors read published" on public.news_articles
  for select to anon using (published);

drop policy if exists "news: signed-in read published or staff" on public.news_articles;
create policy "news: signed-in read published or staff" on public.news_articles
  for select to authenticated using (published or public.is_staff());

drop policy if exists "news: staff insert" on public.news_articles;
create policy "news: staff insert" on public.news_articles
  for insert to authenticated with check (public.is_staff());

drop policy if exists "news: staff update" on public.news_articles;
create policy "news: staff update" on public.news_articles
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "news: admin delete" on public.news_articles;
create policy "news: admin delete" on public.news_articles
  for delete to authenticated using (public.is_admin());

-- --------------------------------------------------------------------------
-- 2. Storage: PUBLIC bucket "site-assets" (50 MB; images + mp4 / webm)
--    The bucket itself rejects any other content type and anything larger.
-- --------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-assets', 'site-assets', true, 52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Staff upload to "<folder>/<random name>.<ext>" only. There is no UPDATE
-- policy: a file is never replaced in place, a new upload gets a new name.
drop policy if exists "site-assets: staff upload" on storage.objects;
create policy "site-assets: staff upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'site-assets'
    and public.is_staff()
    and name ~ '^(news|home|businesses|ventures)/[a-z0-9][a-z0-9\-]{0,99}\.(jpg|png|webp|avif|mp4|webm)$'
  );

-- Listing through the API is for staff; visitors use the public file URL,
-- which needs no policy.
drop policy if exists "site-assets: staff read" on storage.objects;
create policy "site-assets: staff read" on storage.objects
  for select to authenticated using (bucket_id = 'site-assets' and public.is_staff());

drop policy if exists "site-assets: admin delete" on storage.objects;
create policy "site-assets: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'site-assets' and public.is_admin());

-- --------------------------------------------------------------------------
-- 3. site_media: allow presentation clips, default to the new bucket
--    (001 allowed images only and named a bucket that was never created.)
-- --------------------------------------------------------------------------
alter table public.site_media alter column bucket set default 'site-assets';

alter table public.site_media drop constraint if exists site_media_mime_type_check;
alter table public.site_media add constraint site_media_mime_type_check check (
  mime_type is null
  or mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/svg+xml', 'video/mp4', 'video/webm')
);

-- --------------------------------------------------------------------------
-- 4. Seed: the six stories that are built into the website today, so /news
--    is not empty after this migration. Edit or unpublish them in /admin/news.
--    Skipped for any slug that already exists.
-- --------------------------------------------------------------------------
insert into public.news_articles
  (slug, category, title_th, excerpt_th, content_th, highlights, cover_image_url, gallery,
   external_url, published_at, featured, published)
values
  ('corporate-activity-latest',
   'activities',
   'กิจกรรมองค์กรล่าสุดของกลุ่มบริษัทเจริญสิน',
   'ประมวลภาพบรรยากาศกิจกรรมองค์กรล่าสุด จากเพจทางการของกลุ่มบริษัทเจริญสิน',
   'กลุ่มบริษัทเจริญสินจัดกิจกรรมองค์กรเพื่อเสริมสร้างความสัมพันธ์ระหว่างพนักงานทุกกลุ่มธุรกิจ พร้อมถ่ายทอดค่านิยมองค์กรด้านความซื่อสัตย์และการใส่ใจคุณภาพ

ติดตามภาพบรรยากาศและรายละเอียดเพิ่มเติมได้จากโพสต์ต้นฉบับบนเพจทางการของกลุ่มบริษัทเจริญสิน',
   array['กิจกรรมเสริมสร้างความสัมพันธ์ระหว่างพนักงานทุกกลุ่มธุรกิจ', 'ถ่ายทอดค่านิยมองค์กรด้านความซื่อสัตย์และการใส่ใจคุณภาพ'],
   '/img/businesses/building.webp',
   '{}',
   'https://www.facebook.com/CharoensinGroup/posts/pfbid0FW9daEYB5PydsQwWyVNminAgi8TTsmwMrF3WAPmqzq5LmbTRLsv7i7CVdMR56pBJl',
   '2026-11-18',
   true,
   true),
  ('business-group-update',
   'announcements',
   'อัปเดตความเคลื่อนไหวจากกลุ่มธุรกิจในเครือ',
   'ข่าวสารและความคืบหน้าจากบริษัทในเครือทั้ง 5 กลุ่มธุรกิจของเจริญสิน',
   'บริษัทในเครือทั้ง 5 กลุ่มธุรกิจอัปเดตความคืบหน้าด้านการผลิต การขยายตลาด และการพัฒนาผลิตภัณฑ์ใหม่ เพื่อตอบโจทย์ลูกค้าในประเทศและต่างประเทศ

รายละเอียดฉบับเต็มสามารถอ่านได้จากโพสต์ต้นฉบับบนเพจทางการ',
   array['อัปเดตความคืบหน้าจากบริษัทในเครือทั้ง 5 กลุ่มธุรกิจ', 'ครอบคลุมการผลิต การขยายตลาด และผลิตภัณฑ์ใหม่'],
   '/img/businesses/leather.webp',
   '{}',
   'https://www.facebook.com/CharoensinGroup/posts/pfbid0mnFKdu35RDH4vmENDzmet3YuEF15QvKHVyDStmLY4jTJ1WJJTQN7zyvRDKXPqX2jl',
   '2026-11-12',
   false,
   true),
  ('innovation-sustainability',
   'sustainability',
   'นวัตกรรมและความยั่งยืน เพื่อการเติบโตอย่างมั่นคง',
   'แนวทางการพัฒนานวัตกรรมและการดำเนินธุรกิจอย่างยั่งยืนของกลุ่มบริษัทเจริญสิน',
   'กลุ่มบริษัทเจริญสินเดินหน้าพัฒนานวัตกรรมควบคู่กับการดำเนินธุรกิจอย่างยั่งยืน ทั้งการลดของเสียในกระบวนการผลิตและการพัฒนาวัสดุที่เป็นมิตรต่อสิ่งแวดล้อม

อ่านรายละเอียดและชมภาพประกอบเพิ่มเติมได้จากโพสต์ต้นฉบับ',
   array['ลดของเสียในกระบวนการผลิต', 'พัฒนาวัสดุที่เป็นมิตรต่อสิ่งแวดล้อม'],
   '/img/businesses/other.webp',
   '{}',
   'https://www.facebook.com/CharoensinGroup/posts/pfbid02AAKTeopJ26fkmqK9bqZcU7BAxVBd4kodHXsvPPAmV47ogyKbRzVAbCELvJkpvXCal',
   '2026-11-05',
   false,
   true),
  ('executive-news',
   'executive',
   'ข่าวสารผู้บริหารและประกาศบริษัท',
   'รวมข่าวสารจากผู้บริหารและประกาศสำคัญของกลุ่มบริษัทเจริญสิน',
   'รวบรวมข่าวสารจากผู้บริหารและประกาศสำคัญของกลุ่มบริษัทเจริญสิน เพื่อให้พนักงาน คู่ค้า และผู้สนใจติดตามทิศทางขององค์กรได้อย่างใกล้ชิด

ดูประกาศทั้งหมดได้ที่หน้าข่าวสารและกิจกรรมบนเว็บไซต์เดิม',
   array['รวมข่าวสารจากผู้บริหารและประกาศสำคัญ', 'ติดตามทิศทางขององค์กรได้อย่างใกล้ชิด'],
   '/img/businesses/chemical.webp',
   '{}',
   'https://csgok.sfinsulations.com/new2026/',
   '2026-10-28',
   false,
   true),
  ('careers-open-positions',
   'announcements',
   'เปิดรับสมัครงาน ร่วมเติบโตไปกับเจริญสิน',
   'ตำแหน่งงานที่เปิดรับ พร้อมข้อมูลการอบรมและสัมมนาสำหรับพนักงาน',
   'กลุ่มบริษัทเจริญสินเปิดรับบุคลากรที่มีความสามารถเข้าร่วมเติบโตไปด้วยกัน พร้อมโอกาสในการพัฒนาทักษะผ่านการอบรมและสัมมนาอย่างต่อเนื่อง

ดูตำแหน่งงานที่เปิดรับและรายละเอียดการสมัครได้ที่หน้าร่วมงานกับเรา',
   array['เปิดรับบุคลากรร่วมเติบโตไปกับกลุ่มบริษัท', 'มีการอบรมและสัมมนาพัฒนาทักษะอย่างต่อเนื่อง'],
   '/img/businesses/textile.webp',
   '{}',
   'https://csgok.sfinsulations.com/mycareer2026/',
   '2026-10-20',
   false,
   true),
  ('wongcharoensin-foundation',
   'sustainability',
   'มูลนิธิวงษ์เจริญสิน กับกิจกรรมเพื่อสังคม',
   'กิจกรรมเพื่อชุมชนและสังคมที่ดำเนินงานโดยมูลนิธิวงษ์เจริญสิน',
   'มูลนิธิวงษ์เจริญสินดำเนินกิจกรรมเพื่อชุมชนและสังคมอย่างต่อเนื่อง โดยเฉพาะการส่งเสริมการศึกษาและคุณภาพชีวิตของเด็กในพื้นที่ห่างไกล

ติดตามกิจกรรมทั้งหมดของมูลนิธิได้ที่หน้ามูลนิธิ',
   array['ส่งเสริมการศึกษาของเด็กในพื้นที่ห่างไกล', 'สนับสนุนคุณภาพชีวิตของชุมชนและสังคม'],
   '/img/foundation/school-education-donation.webp',
   array['/img/foundation/school-education-donation.webp', '/img/foundation/hospital-building-donation.webp', '/img/foundation/ventilator-donation.webp', '/img/foundation/temple-sermon-hall.webp'],
   'https://csgok.sfinsulations.com/wongcharoensinfoundation2026/',
   '2026-10-12',
   false,
   true)
on conflict (slug) do nothing;

-- --------------------------------------------------------------------------
-- After running this migration
--   • Check as a visitor (should list the published stories, no error):
--       begin; set local role anon;
--       select slug, published from public.news_articles; rollback;
--   • /admin/news           add / edit / delete press releases.
--   • /admin/site-content   texts go to site_contents (page 'home' and
--     'businesses'), files go to the "site-assets" bucket + site_media.
--     A value the admin clears is kept as an unpublished row, and the
--     website shows the text or picture that is built into the code again.
-- ==========================================================================
