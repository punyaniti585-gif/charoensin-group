-- ==========================================================================
-- 014 — Open positions from HR (2026-12-15) + two more company groups
-- --------------------------------------------------------------------------
--   1. company_key also accepts 'sms' and 'tws' (003 allowed csh/cpl/ttn/other).
--   2. headcount: number of openings ("จำนวน N อัตรา"); NULL = not stated.
--   3. The 11 positions HR sent. Only title, company, location, headcount and
--      working days were given — duties, qualifications and salary are empty
--      until HR fills them in /admin.
--      "วางแผนการผลิต" is saved unpublished (draft): HR marked it
--      "รอรายละเอียดงาน".
--
-- sort_order continues after the highest existing value, 10 apart.
-- ON CONFLICT (slug) DO NOTHING: running again never overwrites a row HR has
-- since edited in /admin.
--
-- Run after 003 (and after 013 if the old sample positions are still there).
-- Safe to run more than once.
-- ==========================================================================

-- 1. company groups
alter table public.job_positions drop constraint if exists job_positions_company_key_check;
alter table public.job_positions
  add constraint job_positions_company_key_check
  check (company_key in ('csh', 'cpl', 'ttn', 'sms', 'tws', 'other'));

-- 2. headcount
alter table public.job_positions
  add column if not exists headcount smallint check (headcount is null or headcount between 1 and 999);
comment on column public.job_positions.headcount is 'Number of openings shown on the job page; NULL = not stated.';

-- 3. positions
with base as (
  select coalesce(max(sort_order), 0) as top from public.job_positions
),
src (n, slug, title, company_key, company_name, location, work_hours, map_query, headcount, published) as (
  values
  (1,  'export-sale-coordinator',          'Export Sale Coordinator',
       'cpl', 'บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน)', 'สำนักงานสุขุมวิท', null,
       'อาคารเจริญสิน ซอยสุขุมวิท 22 คลองเตย กรุงเทพมหานคร', 1, true),
  (2,  'international-purchasing-officer', 'จัดซื้อต่างประเทศ',
       'cpl', 'บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน)', 'สำนักงานสุขุมวิท', null,
       'อาคารเจริญสิน ซอยสุขุมวิท 22 คลองเตย กรุงเทพมหานคร', 1, true),
  (3,  'project-engineer',                 'วิศวกรโครงการ',
       'cpl', 'บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน)', 'สำนักงานสุขุมวิท', null,
       'อาคารเจริญสิน ซอยสุขุมวิท 22 คลองเตย กรุงเทพมหานคร', 1, true),
  (4,  'finance-officer',                  'เจ้าหน้าที่การเงิน',
       'cpl', 'บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน)', 'สำนักงานสุขุมวิท', null,
       'อาคารเจริญสิน ซอยสุขุมวิท 22 คลองเตย กรุงเทพมหานคร', 1, true),
  (5,  'sales-coordinator-pc-navanakorn',  'ประสานงานขาย (หน้าร้าน) / PC สาขานวนคร',
       'cpl', 'บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน)', 'สำนักงานสุขุมวิท / สาขานวนคร', null,
       'อาคารเจริญสิน ซอยสุขุมวิท 22 คลองเตย กรุงเทพมหานคร', 1, true),
  (6,  'hardware-technician',              'Hardware Technician',
       'sms', 'บริษัทในเครือ SMS', 'สำนักงานสุขุมวิท', null,
       'อาคารเจริญสิน ซอยสุขุมวิท 22 คลองเตย กรุงเทพมหานคร', 1, true),
  (7,  'hardware-engineer',                'Hardware Engineer',
       'sms', 'บริษัทในเครือ SMS', 'สำนักงานสุขุมวิท', null,
       'อาคารเจริญสิน ซอยสุขุมวิท 22 คลองเตย กรุงเทพมหานคร', 1, true),
  (8,  'executive-driver',                 'พนักงานขับรถผู้บริหาร',
       'csh', 'บริษัท เจริญสิน โฮลดิ้ง จำกัด', 'สำนักงานสุขุมวิท', null,
       'อาคารเจริญสิน ซอยสุขุมวิท 22 คลองเตย กรุงเทพมหานคร', 1, true),
  (9,  'project-coordinator',              'เจ้าหน้าที่ประสานงานโครงการ',
       'tws', 'บริษัท ไทย ไวร์ริ่ง ซิสเต็ม จำกัด', 'สำนักงานสุขุมวิท', null,
       'อาคารเจริญสิน ซอยสุขุมวิท 22 คลองเตย กรุงเทพมหานคร', 1, true),
  (10, 'production-engineer',              'วิศวกรการผลิต',
       'ttn', 'บริษัท ทีทีเอ็น นันวูเว่น โซลูชั่น จำกัด', 'โรงงาน TTN บ้านบึง ชลบุรี', 'วันจันทร์ - วันเสาร์',
       'โรงงานอุตสาหกรรมกลุ่มเจริญสิน ถนนพานทอง-บ้านบึง ชลบุรี', 2, true),
  (11, 'production-planner',               'วางแผนการผลิต',
       'ttn', 'บริษัท ทีทีเอ็น นันวูเว่น โซลูชั่น จำกัด', 'โรงงาน TTN บ้านบึง ชลบุรี', 'วันจันทร์ - วันเสาร์',
       'โรงงานอุตสาหกรรมกลุ่มเจริญสิน ถนนพานทอง-บ้านบึง ชลบุรี', 1, false)
)
insert into public.job_positions (
  slug, sort_order, title, company_key, company_name, urgent,
  location, work_hours, map_query, headcount, posted_at, published
)
select s.slug, b.top + s.n * 10, s.title, s.company_key, s.company_name, false,
       s.location, s.work_hours, s.map_query, s.headcount::smallint, date '2026-12-15', s.published
  from src s cross join base b
 order by s.n
on conflict (slug) do nothing;

notify pgrst, 'reload schema';

-- Check:
--   select sort_order, slug, title, company_key, headcount, published
--     from public.job_positions order by sort_order;
