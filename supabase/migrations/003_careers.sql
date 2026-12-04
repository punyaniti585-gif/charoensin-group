-- ==========================================================================
-- Charoensin Group — careers: job positions + job applications
-- --------------------------------------------------------------------------
-- What this creates
--   job_positions                  open positions shown on /careers
--                                  (public reads published rows; staff edit)
--   job_applications               /careers application form
--                                  (application_no JOB-YYMMDD-XXXXXX)
--   submit_job_application(jsonb)  RPC the static site calls with the anon
--                                  key; inserts and returns the number
--   storage bucket "job-resumes"   private; the public may only upload
--   site_contents rows (careers)   editable defaults for the texts HR has not
--                                  confirmed yet (contact, notes, FAQ)
--
-- Requires 001_init_cms_and_contact.sql (roles, clean_text, content_hash,
-- new_ticket_no, touch_updated_at, submission_status, site_contents).
--
-- Security model (same as contact_submissions)
--   • anon may INSERT an application (fixed column list) and nothing else:
--     no SELECT / UPDATE / DELETE, by grants AND row level security.
--   • Everything the browser checks is checked again here: phone = 10 digits
--     starting with 0, email format, lengths, HTML stripping, honeypot,
--     15-minute duplicate window, at most 5 applications per email per day,
--     and a flood brake.
--   • Resumes: the bucket is private. anon may upload (≤ 10 MB, pdf / jpg /
--     png / doc / docx, a random path) but can never list, read, replace or
--     delete a file. Staff read through signed URLs in the back office.
--   • Only admin + assistant (HR back office) read applications.
--
-- After running this migration
--   Database → Webhooks: on INSERT of job_applications call the Edge Function
--   `notify-submission` if HR wants an email per application.
-- ==========================================================================

-- --------------------------------------------------------------------------
-- Job positions
-- --------------------------------------------------------------------------
create table public.job_positions (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9][a-z0-9\-]{1,79}$'),
  sort_order       integer not null default 100,
  title            text not null check (char_length(title) between 2 and 200),
  company_key      text not null check (company_key in ('csh', 'cpl', 'ttn', 'other')),
  company_name     text not null check (char_length(company_name) <= 200),
  urgent           boolean not null default false,
  employment_type  text check (employment_type is null or char_length(employment_type) <= 80),
  experience       text check (experience is null or char_length(experience) <= 80),
  education        text check (education is null or char_length(education) <= 120),
  salary           text check (salary is null or char_length(salary) <= 160),
  location         text check (location is null or char_length(location) <= 240),
  work_hours       text check (work_hours is null or char_length(work_hours) <= 160),
  map_query        text check (map_query is null or char_length(map_query) <= 300),
  responsibilities text[] not null default '{}',
  qualifications   text[] not null default '{}',
  about            text check (about is null or char_length(about) <= 4000),
  eservice_url     text check (eservice_url is null or eservice_url ~ '^https://'),
  posted_at        date,
  published        boolean not null default false,
  updated_by       uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.job_positions is 'Open positions on /careers. The website lists rows where published = true, ordered by sort_order.';

create index job_positions_published_idx on public.job_positions (published, sort_order);

create trigger job_positions_touch before update on public.job_positions
  for each row execute function public.touch_updated_at();

-- --------------------------------------------------------------------------
-- Job applications
-- --------------------------------------------------------------------------
create table public.job_applications (
  id              uuid primary key default gen_random_uuid(),
  application_no  text not null unique,
  status          public.submission_status not null default 'new',
  position_slug   text not null check (position_slug ~ '^[a-z0-9][a-z0-9\-]{1,79}$'),
  position_title  text not null check (char_length(position_title) between 2 and 200),
  company         text not null check (char_length(company) between 2 and 200),
  full_name       text not null check (char_length(full_name) between 2 and 120),
  email           text not null check (char_length(email) <= 254 and email ~ '^[^\s@<>"'']+@[^\s@<>"'']+\.[^\s@<>"'']{2,}$'),
  phone           text not null check (phone ~ '^0[0-9]{9}$'),
  message         text check (message is null or char_length(message) <= 2000),
  -- Object path inside the private "job-resumes" bucket (not a public URL)
  attachment_path text check (attachment_path is null or attachment_path ~ '^[0-9]{4}-[0-9]{2}/[0-9a-f\-]{36}\.(pdf|jpg|jpeg|png|doc|docx)$'),
  attachment_name text check (attachment_name is null or char_length(attachment_name) <= 200),
  consent         boolean not null check (consent),
  lang            text check (lang is null or lang in ('th', 'en', 'zh-CN', 'zh-TW', 'ja')),
  content_hash    text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  handled_by      uuid references auth.users (id) on delete set null,
  internal_note   text check (internal_note is null or char_length(internal_note) <= 4000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index job_applications_created_idx  on public.job_applications (created_at desc);
create index job_applications_status_idx   on public.job_applications (status, created_at desc);
create index job_applications_position_idx on public.job_applications (position_slug, created_at desc);
create index job_applications_hash_idx     on public.job_applications (content_hash, created_at desc);
create index job_applications_email_idx    on public.job_applications (email, created_at desc);

-- BEFORE INSERT guard — runs for every insert path (RPC or direct REST)
create function public.guard_job_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pos record;
begin
  new.full_name       := public.clean_text(new.full_name);
  new.email           := lower(btrim(new.email));
  new.phone           := regexp_replace(coalesce(new.phone, ''), '[\s\-.()]', '', 'g');
  new.message         := public.clean_text(new.message, true);
  new.attachment_name := public.clean_text(new.attachment_name);

  -- Position title and company come from the positions table, not the caller
  select title, company_name into pos
    from public.job_positions
   where slug = new.position_slug and published;
  if not found then
    raise exception 'position_closed' using errcode = 'P0001';
  end if;
  new.position_title := pos.title;
  new.company        := pos.company_name;

  -- The resume must be a file that really was uploaded to the private bucket
  if new.attachment_path is not null and not exists (
    select 1 from storage.objects
     where bucket_id = 'job-resumes' and name = new.attachment_path
  ) then
    raise exception 'attachment_missing' using errcode = 'P0001';
  end if;

  -- Server-owned fields: never taken from the caller
  new.id             := gen_random_uuid();
  new.application_no := public.new_ticket_no('JOB');
  new.content_hash   := public.content_hash(new.email, new.position_slug);
  new.created_at     := now();
  new.updated_at     := now();
  if not public.is_staff() then
    new.status := 'new';
    new.handled_by := null;
    new.internal_note := null;
  end if;

  -- Same person + same position within 15 minutes → reject (race-safe)
  perform pg_advisory_xact_lock(hashtext(new.content_hash));
  if exists (
    select 1 from public.job_applications
     where content_hash = new.content_hash and created_at > now() - interval '15 minutes'
  ) then
    raise exception 'duplicate' using errcode = 'P0001';
  end if;

  -- Rate limit: at most 5 applications per email address per 24 hours
  if (select count(*) from public.job_applications
       where email = new.email and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  -- Flood brake: more than 60 applications in 10 minutes is not normal traffic
  if (select count(*) from public.job_applications where created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'busy' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger job_applications_guard
  before insert on public.job_applications
  for each row execute function public.guard_job_application();

create trigger job_applications_touch
  before update on public.job_applications
  for each row execute function public.touch_updated_at();

-- RPC called by the website (anon key). Inserts and returns the number.
create function public.submit_job_application(payload jsonb)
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

  insert into public.job_applications (
    position_slug, position_title, company, full_name, email, phone, message,
    attachment_path, attachment_name, consent, lang, application_no, content_hash
  )
  values (
    payload ->> 'position_slug',
    'pending',                 -- replaced by the guard trigger
    'pending',                 -- replaced by the guard trigger
    payload ->> 'full_name',
    payload ->> 'email',
    payload ->> 'phone',
    payload ->> 'message',
    nullif(payload ->> 'attachment_path', ''),
    nullif(payload ->> 'attachment_name', ''),
    coalesce((payload ->> 'consent')::boolean, false),
    payload ->> 'lang',
    'pending',                 -- replaced by the guard trigger
    repeat('0', 64)            -- replaced by the guard trigger
  )
  returning application_no into ticket;

  return ticket;
end;
$$;

-- --------------------------------------------------------------------------
-- Privileges + row level security
-- --------------------------------------------------------------------------
revoke all on public.job_positions, public.job_applications from anon, authenticated, public;
revoke all on function public.guard_job_application(), public.submit_job_application(jsonb)
  from public, anon, authenticated;

grant execute on function public.submit_job_application(jsonb) to anon, authenticated;

grant select on public.job_positions to anon, authenticated;
grant insert, update, delete on public.job_positions to authenticated;

grant insert (position_slug, position_title, company, full_name, email, phone, message,
              attachment_path, attachment_name, consent, lang, application_no, content_hash)
  on public.job_applications to anon, authenticated;
grant select, delete on public.job_applications to authenticated;
grant update (status, handled_by, internal_note) on public.job_applications to authenticated;

alter table public.job_positions    enable row level security;
alter table public.job_applications enable row level security;

create policy "positions: public read published" on public.job_positions
  for select to anon, authenticated using (published or public.is_staff());
create policy "positions: staff insert" on public.job_positions
  for insert to authenticated with check (public.is_staff());
create policy "positions: staff update" on public.job_positions
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "positions: admin delete" on public.job_positions
  for delete to authenticated using (public.is_admin());

-- job_applications: anyone may INSERT; staff read and handle; admin deletes.
-- There is deliberately NO select / update / delete policy for anon.
create policy "applications: anyone can submit" on public.job_applications
  for insert to anon, authenticated with check (consent);
create policy "applications: staff read" on public.job_applications
  for select to authenticated using (public.is_staff());
create policy "applications: staff handle" on public.job_applications
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "applications: admin delete" on public.job_applications
  for delete to authenticated using (public.is_admin());

-- --------------------------------------------------------------------------
-- Storage: private bucket for resumes (10 MB, pdf / jpg / png / doc / docx)
-- --------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'job-resumes', 'job-resumes', false, 10485760,
  array[
    'application/pdf', 'image/jpeg', 'image/png', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Upload only, to a random "YYYY-MM/<uuid>.<ext>" path. No select / update /
-- delete policy for anon, so a visitor can never list, read or replace a file.
create policy "resumes: anyone can upload" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'job-resumes'
    and name ~ '^[0-9]{4}-[0-9]{2}/[0-9a-f\-]{36}\.(pdf|jpg|jpeg|png|doc|docx)$'
  );
create policy "resumes: staff read" on storage.objects
  for select to authenticated using (bucket_id = 'job-resumes' and public.is_staff());
create policy "resumes: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'job-resumes' and public.is_admin());

-- --------------------------------------------------------------------------
-- Seed: the four positions open on HR's E-Service on 2026-12-04
-- (https://eservice.charoensingroup.com/e-recruit/position-all/all)
-- --------------------------------------------------------------------------
insert into public.job_positions (
  slug, sort_order, title, company_key, company_name, urgent, employment_type, experience, education,
  salary, location, work_hours, map_query, responsibilities, qualifications, about, eservice_url, posted_at, published
) values
(
  'sales-coordinator-japanese-speaking', 10, 'Sales Coordinator – Japanese Speaking', 'ttn',
  'บริษัท ทีทีเอ็น นันวูเว่น โซลูชั่น จำกัด', true, 'งานประจำ', '2 - 10 ปี', 'ปริญญาตรีขึ้นไป',
  '25,000 - 50,000 บาท/เดือน + Commission', 'Charoensin Building, Sukhumvit 22, Bangkok',
  'Monday – Friday, 08:30 AM – 05:00 PM',
  'กลุ่มบริษัทเจริญสิน อาคารเจริญสิน 318/10-22 ถนนสุขุมวิท 22 คลองเตย กรุงเทพ 10110',
  array[
    'Support the sales team by maintaining relationships with existing customers and assisting in identifying new business opportunities',
    'Coordinate and communicate effectively with Japanese clients, ensuring timely and professional responses',
    'Assist in developing and executing sales and marketing activities to align with company goals',
    'Collaborate closely with internal departments (e.g. logistics, production, accounting) to ensure accurate order processing and customer satisfaction',
    'Prepare and manage sales documents, quotations, presentations, and basic market analysis reports'
  ],
  array[
    'Proficiency in Japanese language (JLPT N2 level is highly preferred)',
    'Prior experience working with Japanese companies or within Japanese corporate culture',
    'Experience in the automotive industry is a strong advantage',
    'Good command of English (able to communicate effectively)',
    'Strong communication and negotiation skills',
    'Proactive, responsible, and able to work well under pressure',
    'Ability to work independently and as part of a team'
  ],
  'We are a leading manufacturer of needle-punched nonwoven fabrics, widely used as key components in various industries, especially in the automotive sector—including applications in airplanes, trains, and vehicle interiors. We also produce Polyester Staple Fiber (PSF), a short synthetic fiber extensively used in the mattress industry.',
  'https://eservice.charoensingroup.com/e-recruit/position/2', '2025-12-04', true
),
(
  'hr-admin-officer', 20, 'เจ้าหน้าที่ทรัพยากรบุคคล/ธุรการ', 'ttn',
  'บริษัท ทีทีเอ็น นันวูเว่น โซลูชั่น จำกัด', true, 'งานประจำ', '1 - 10 ปี', 'ปริญญาตรีขึ้นไป',
  'ขึ้นอยู่กับคุณสมบัติและประสบการณ์', 'โรงงานอุตสาหกรรมกลุ่มเจริญสิน ถ.พานทอง บ้านบึง จ.ชลบุรี', null,
  'โรงงานอุตสาหกรรมกลุ่มเจริญสิน ถนนพานทอง-บ้านบึง ชลบุรี',
  array[
    'รับผิดชอบในการบริหารงานด้านการสรรหาว่าจ้าง ประสานงานกับหน่วยงานต่าง ๆ ในการดำเนินการคัดเลือก',
    'จัดเตรียมเอกสารการจ้างงานการรับ - จ่าย เงินสดย่อย จัดทำรายงานที่เกี่ยวข้องกับการรับ - จ่าย เงินสดย่อย และรับวางบิล ตลอดจนงานด้านธุรการ เพื่อสนับสนุนการทำงานของหน่วยงานต่าง ๆ'
  ],
  array[
    'ไม่จำกัดเพศ อายุ 25 ปีขึ้นไป',
    'จบปริญญาตรี สาขาการบริหารทรัพยากรมนุษย์/บริหารธุรกิจ/หรือสาขาอื่นที่เกี่ยวข้อง',
    'มีประสบการณ์การทำงานด้านการสรรหาว่าจ้าง-งานทรัพยากรบุคคลไม่น้อยกว่า 1 ปี',
    'มีความรู้เรื่องระเบียบการบริหารค่าจ้าง และสวัสดิการของบริษัท',
    'มีความรู้เรื่องการหักภาษี ณ ที่จ่าย และเงื่อนไขการรับวางบิลและการเบิก - จ่ายเงินสดย่อย',
    'มีทักษะคอมพิวเตอร์พื้นฐาน'
  ],
  null, 'https://eservice.charoensingroup.com/e-recruit/position/3', '2025-12-04', true
),
(
  'safety-officer-professional', 30, 'เจ้าหน้าที่ จป.วิชาชีพ', 'cpl',
  'บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน) - โรงงานบ้านบึง', true, 'งานประจำ', '1 - 5 ปี', 'ปริญญาตรีขึ้นไป',
  'ขึ้นอยู่กับคุณสมบัติและประสบการณ์', 'โรงงานอุตสาหกรรมกลุ่มเจริญสิน ถ.พานทอง บ้านบึง จ.ชลบุรี', null,
  'โรงงานอุตสาหกรรมกลุ่มเจริญสิน ถนนพานทอง-บ้านบึง ชลบุรี',
  array[
    'ตรวจสอบ วิเคราะห์ เสนอแนวทางแก้ไข ติดตาม รวมทั้งกำหนดมาตรการป้องกันหรือขั้นตอนการทำงานอย่างปลอดภัยเสนอต่อนายจ้าง',
    'กำกับดูแลงานด้านความปลอดภัย อาชีวอนามัย และสภาพแวดล้อมในการทำงาน เสนอแนะต่อนายจ้างให้ปฏิบัติตามที่กฎหมายกำหนด',
    'ดำเนินการตรวจสอบ ประเมินความเสี่ยง และกำหนดขั้นตอนด้านความปลอดภัยในการปฏิบัติงาน',
    'สรุปรายงานความปลอดภัยให้แก่หน่วยงานในสังกัดทราบทุกเดือน',
    'งานอื่น ๆ ที่เกี่ยวข้องตามที่ได้รับมอบหมาย'
  ],
  array[
    'ไม่จำกัดเพศ อายุ 25 - 40 ปี',
    'วุฒิปริญญาตรี สาขาที่เกี่ยวข้องกับงานด้านความปลอดภัย (มีเอกสารรับรองจากมหาวิทยาลัย/หน่วยงาน) สาธารณสุขศาสตร์ (อาชีวอนามัยและความปลอดภัย) / สาขาวิศวกรรมศาสตร์ (มีหลักสูตรและเอกสารอบรมด้านความปลอดภัย)',
    'มีความรู้ความชำนาญในการจัดทำแผนงาน มีความขยันอดทนในหน้าที่ที่ได้รับมอบหมาย',
    'สามารถใช้โปรแกรมคอมพิวเตอร์ MS Office ได้คล่องแคล่ว',
    'สามารถแก้ไขปัญหาเฉพาะหน้าได้ดี มีมนุษย์สัมพันธ์ที่ดีต่อเพื่อนร่วมงานและผู้บังคับบัญชา',
    'ประสบการณ์ 1-2 ปีขึ้นไปด้าน จป.วิชาชีพ (มีใบรับรอง จป.วิชาชีพ)',
    'มีความรู้เรื่องมาตรฐาน ISO9001, ISO14001, ISO45001, TIS18001 อย่างใดอย่างหนึ่งหรือทั้งหมด'
  ],
  null, 'https://eservice.charoensingroup.com/e-recruit/position/4', '2025-12-04', true
),
(
  'corporate-communications-multimedia-officer', 40, 'เจ้าหน้าที่สื่อสารองค์กรและสื่อมัลติมีเดีย', 'cpl',
  'บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน) - สุขุมวิท 22', false, 'งานประจำ', '1 - 6 ปี', 'ปริญญาตรีขึ้นไป',
  '15,000 - 25,000 บาท/เดือน', 'อาคารเจริญสิน ซ.สุขุมวิท22 กทม.', 'วันจันทร์ - ศุกร์ เวลา 8.30 - 17.00 น.',
  'กลุ่มบริษัทเจริญสิน อาคารเจริญสิน 318/10-22 ถนนสุขุมวิท 22 คลองเตย กรุงเทพ 10110',
  array[
    'ออกแบบกราฟิก / ตัดต่อวิดีโอ / ผลิตสื่อเพื่อใช้ภายในและภายนอกองค์กร',
    'ทำงานร่วมกับ HR เพื่อสื่อสาร วางแผน Employer Branding และกิจกรรมต่าง ๆ',
    'ดูแลสื่อประชาสัมพันธ์ ข่าวสาร กิจกรรม และแคมเปญของกลุ่มบริษัท'
  ],
  array[
    'ปริญญาตรี สาขานิเทศศาสตร์ ศิลปะการออกแบบ การตลาด หรือที่เกี่ยวข้อง',
    'มีทักษะด้านกราฟิกดีไซน์และตัดต่อวิดีโอ',
    'คิดสร้างสรรค์ ทำงานเป็นทีม และสื่อสารได้ดี',
    'บุคลิกภาพดีจะพิจารณาเป็นพิเศษ'
  ],
  null, 'https://eservice.charoensingroup.com/e-recruit/position/1', '2025-12-03', true
)
on conflict (slug) do nothing;

-- --------------------------------------------------------------------------
-- Seed: careers texts HR has not confirmed yet. The website uses its built-in
-- default until a row here is published — edit `value`, then set published.
-- Keys are read by web/src/lib/careers.ts (useCareersContent).
-- --------------------------------------------------------------------------
insert into public.site_contents (page, key, lang, value, published) values
  ('careers', 'hr.phone',        'th', '0-2259-2683', false),
  ('careers', 'hr.email',        'th', 'contact@charoensingroup.com', false),
  ('careers', 'hr.hours',        'th', 'จันทร์ – ศุกร์ 8:30 – 17:00 น.', false),
  ('careers', 'policy.1.detail', 'th', 'ทำงานอย่างโปร่งใสตามหลักธรรมาภิบาล รักษาความไว้วางใจของลูกค้า คู่ค้า และเพื่อนร่วมงาน', false),
  ('careers', 'policy.2.detail', 'th', 'ใส่ใจรายละเอียด พัฒนาวิธีทำงานอย่างต่อเนื่อง และส่งมอบงานที่ได้มาตรฐาน', false),
  ('careers', 'policy.3.detail', 'th', 'เปิดโอกาสให้เรียนรู้ แบ่งปัน และเติบโตไปพร้อมกับองค์กรในทุกช่วงของอาชีพ', false),
  ('careers', 'benefits.note',   'th', 'สวัสดิการอาจแตกต่างกันตามบริษัทและตำแหน่งงาน', false),
  ('careers', 'journey.1.body',  'th', 'เลือกบริษัทและตำแหน่งที่สนใจจากรายการตำแหน่งงานที่เปิดรับ', false),
  ('careers', 'journey.2.body',  'th', 'กรอกข้อมูลติดต่อ แนะนำตัว และแนบเรซูเม่ผ่านแบบฟอร์มออนไลน์', false),
  ('careers', 'journey.3.body',  'th', 'ฝ่ายทรัพยากรบุคคลพิจารณาคุณสมบัติและนัดสัมภาษณ์ผู้ที่ผ่านการคัดเลือก', false),
  ('careers', 'journey.4.body',  'th', 'แจ้งผลการพิจารณาทางโทรศัพท์หรืออีเมลที่ให้ไว้', false),
  ('careers', 'faq.1.a',         'th', 'สมัครได้ แต่ละตำแหน่งระบุประสบการณ์ที่ต้องการไว้ในรายละเอียดงาน', false),
  ('careers', 'faq.2.a',         'th', 'เรซูเม่หรือประวัติการทำงานล่าสุด (PDF, Word หรือรูปภาพ ขนาดไม่เกิน 10 MB)', false),
  ('careers', 'faq.3.a',         'th', 'ฝ่ายทรัพยากรบุคคลจะติดต่อกลับผู้สมัครที่ผ่านการคัดเลือกเบื้องต้น', false),
  ('careers', 'faq.4.a',         'th', 'ติดต่อฝ่ายทรัพยากรบุคคลพร้อมแจ้งเลขที่ใบสมัคร', false)
on conflict (page, key, lang) do nothing;
