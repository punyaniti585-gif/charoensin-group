-- ==========================================================================
-- 030 — E-Service: calendar of filings to government offices (HR)
--
-- APPLIED on Supabase by the owner (2026-12-30).
-- Needs 016, 019, 021, 029. Test on staging first. Safe to run twice.
--
--   eservice_companies   the legal entities that file
--   filing_rules         which form a company files, how often, who is responsible
--   filing_records       one row per form and period once it is dealt with, with the
--                        receipt; also one row per person who left (สปส.6-09)
--   employees            two optional columns: company_id and left_on (last day of
--                        employment). Existing rows stay empty.
--   bucket "filing-receipts"   private, PDF / JPG / PNG, 10 MB
--
-- It reminds and keeps the receipt. It does not file or pay anything.
-- Only E-Service HR (admin, super_admin, hr) reads or changes the new tables, through
-- the functions below; each change is in the audit log. Receipts only: no lists
-- with names or wages.
--
-- Deadlines are set by HR on the page. The first ones follow the PDF "HR AI
-- workflows" (p. 16, 29): HR has to confirm them with each office before relying
-- on them, the one of the Employee Welfare Fund above all.
--   monthly   the period is a month, due on due_day of the NEXT month
--   yearly    the period is a year, due on due_day / due_month of that same year
-- A day that a month does not have becomes the last day of it. Weekends and
-- holidays do not move the date.
-- ==========================================================================

create table if not exists public.eservice_companies (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 160),
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists eservice_companies_name_key on public.eservice_companies (lower(btrim(name)));

alter table public.employees add column if not exists company_id uuid references public.eservice_companies (id) on delete set null;
alter table public.employees add column if not exists left_on    date;
comment on column public.employees.left_on is 'Last day of employment. Social security is told by the 15th of the month after it.';

create table if not exists public.filing_rules (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.eservice_companies (id) on delete restrict,
  form_code   text not null check (char_length(btrim(form_code)) between 1 and 40),
  title       text not null check (char_length(btrim(title)) between 1 and 160),
  agency      text check (char_length(agency) <= 120),
  frequency   text not null check (frequency in ('monthly', 'yearly')),
  due_month   int check (due_month between 1 and 12),
  due_day     int not null check (due_day between 1 and 31),
  -- First period to file: the first day of a month, or 1 January
  starts_on   date not null check (extract(day from starts_on) = 1),
  owner_id    uuid references public.employees (id) on delete set null,
  to_confirm  boolean not null default true,     -- shown until HR has checked the deadline
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check ((frequency = 'yearly') = (due_month is not null)),
  check (frequency = 'monthly' or extract(month from starts_on) = 1)
);
create index if not exists filing_rules_company_idx on public.filing_rules (company_id);

create table if not exists public.filing_records (
  id            uuid primary key default gen_random_uuid(),
  rule_id       uuid references public.filing_rules (id) on delete restrict,
  period        date,
  employee_id   uuid references public.employees (id) on delete cascade,
  due_date      date not null,
  status        text not null check (status in ('filed', 'na')),
  filed_on      date,
  receipt_no    text check (char_length(receipt_no) <= 80),
  receipt_path  text unique check (receipt_path ~ '^[0-9a-f\-]{36}\.(pdf|jpg|png)$'),
  receipt_name  text check (char_length(receipt_name) <= 200),
  set_by_email  text not null check (char_length(set_by_email) <= 320),
  updated_at    timestamptz not null default now(),
  check ((rule_id is not null and period is not null and employee_id is null)
      or (rule_id is null and period is null and employee_id is not null)),
  check ((status = 'filed') = (filed_on is not null)),
  unique (rule_id, period),
  unique (employee_id)
);

drop trigger if exists filing_rules_touch on public.filing_rules;
create trigger filing_rules_touch before update on public.filing_rules
  for each row execute function public.touch_updated_at();

revoke all on public.eservice_companies, public.filing_rules, public.filing_records from public, anon, authenticated;
grant select on public.eservice_companies, public.filing_rules, public.filing_records to authenticated;
alter table public.eservice_companies enable row level security;
alter table public.filing_rules       enable row level security;
alter table public.filing_records     enable row level security;

drop policy if exists "filings: hr read" on public.eservice_companies;
create policy "filings: hr read" on public.eservice_companies for select to authenticated using ((select public.can_eservice_hr()));
drop policy if exists "filings: hr read" on public.filing_rules;
create policy "filings: hr read" on public.filing_rules for select to authenticated using ((select public.can_eservice_hr()));
drop policy if exists "filings: hr read" on public.filing_records;
create policy "filings: hr read" on public.filing_records for select to authenticated using ((select public.can_eservice_hr()));

-- --------------------------------------------------------------------------
-- Internal helpers
-- --------------------------------------------------------------------------
create or replace function public.eservice_filing_guard()
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.can_eservice_hr() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.eservice_filing_log(p_action text, p_id uuid, p_detail text)
returns void language sql security definer set search_path = ''
as $$
  insert into public.admin_audit_logs (actor_id, actor_email, category, action, entity_id, detail)
  values ((select auth.uid()), left(coalesce(nullif((select auth.jwt()) ->> 'email', ''), 'unknown'), 320),
          'eservice', p_action, p_id::text, left(p_detail, 500));
$$;

-- The day p_day of the month that p_month starts, or the last day of it
create or replace function public.eservice_filing_day(p_month date, p_day int)
returns date language sql immutable set search_path = ''
as $$ select least(p_month + (p_day - 1), (p_month + interval '1 month' - interval '1 day')::date); $$;

-- --------------------------------------------------------------------------
-- Companies and forms
-- --------------------------------------------------------------------------
-- p_forms (new company only): any of KR11, SSO110, EWF. Each starts with the first
-- period that is not due yet, so a new company does not open with old arrears.
create or replace function public.eservice_filing_save_company(p_id uuid, p_name text, p_active boolean, p_forms text[] default '{}')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  target uuid := p_id;
  today date := (now() at time zone 'Asia/Bangkok')::date;
  this_month date := date_trunc('month', (now() at time zone 'Asia/Bangkok'))::date;
  first_month date;
begin
  perform public.eservice_filing_guard();
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 160 then
    raise exception 'CSG_FIL_COMPANY' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.eservice_companies c
              where lower(btrim(c.name)) = lower(btrim(p_name)) and c.id is distinct from p_id) then
    raise exception 'CSG_FIL_SAME_COMPANY' using errcode = 'P0001';
  end if;

  if target is not null then
    update public.eservice_companies set name = btrim(p_name), is_active = coalesce(p_active, true) where id = target;
    if not found then
      raise exception 'CSG_FIL_NOT_FOUND' using errcode = 'P0001';
    end if;
    perform public.eservice_filing_log('update', target, 'แก้ไขบริษัทในปฏิทินยื่นแบบ “' || btrim(p_name) || '”' || case when coalesce(p_active, true) then '' else ' (ปิดใช้)' end);
    return target;
  end if;

  insert into public.eservice_companies (name) values (btrim(p_name)) returning id into target;
  first_month := case when today <= this_month + 14 then (this_month - interval '1 month')::date else this_month end;
  if 'KR11' = any (coalesce(p_forms, '{}')) then
    insert into public.filing_rules (company_id, form_code, title, agency, frequency, due_month, due_day, starts_on)
    values (target, 'คร.11', 'แบบแสดงสภาพการจ้างและสภาพการทำงาน', 'กรมสวัสดิการและคุ้มครองแรงงาน', 'yearly', 1, 31,
            case when extract(month from today) = 1 then date_trunc('year', today)::date else (date_trunc('year', today) + interval '1 year')::date end);
  end if;
  if 'SSO110' = any (coalesce(p_forms, '{}')) then
    insert into public.filing_rules (company_id, form_code, title, agency, frequency, due_day, starts_on)
    values (target, 'สปส.1-10', 'นำส่งเงินสมทบประกันสังคม', 'สำนักงานประกันสังคม', 'monthly', 15, first_month);
  end if;
  if 'EWF' = any (coalesce(p_forms, '{}')) then
    -- Collected from wages of January 2027 (2570) on
    insert into public.filing_rules (company_id, form_code, title, agency, frequency, due_day, starts_on)
    values (target, 'สกล.3', 'นำส่งเงินกองทุนสงเคราะห์ลูกจ้าง', 'กรมสวัสดิการและคุ้มครองแรงงาน', 'monthly', 15, greatest(first_month, date '2027-01-01'));
  end if;
  perform public.eservice_filing_log('create', target, 'เพิ่มบริษัทในปฏิทินยื่นแบบ “' || btrim(p_name) || '”');
  return target;
end;
$$;

create or replace function public.eservice_filing_save_rule(
  p_id uuid, p_company uuid, p_code text, p_title text, p_agency text, p_frequency text,
  p_due_month int, p_due_day int, p_starts date, p_owner uuid, p_to_confirm boolean, p_active boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  target uuid := p_id;
  first_day date;
  company text;
begin
  perform public.eservice_filing_guard();
  if char_length(btrim(coalesce(p_code, ''))) not between 1 and 40
     or char_length(btrim(coalesce(p_title, ''))) not between 1 and 160
     or char_length(coalesce(p_agency, '')) > 120 then
    raise exception 'CSG_FIL_TEXT' using errcode = 'P0001';
  end if;
  if coalesce(p_frequency, '') not in ('monthly', 'yearly')
     or p_due_day is null or p_due_day not between 1 and 31
     or (p_frequency = 'yearly' and (p_due_month is null or p_due_month not between 1 and 12))
     or p_starts is null or p_starts < date '2020-01-01' or p_starts > date '2100-01-01' then
    raise exception 'CSG_FIL_SCHEDULE' using errcode = 'P0001';
  end if;
  first_day := date_trunc(case when p_frequency = 'yearly' then 'year' else 'month' end, p_starts)::date;
  if p_owner is not null and not exists (select 1 from public.employees e where e.id = p_owner) then
    raise exception 'CSG_FIL_OWNER' using errcode = 'P0001';
  end if;

  if target is null then
    select c.name into company from public.eservice_companies c where c.id = p_company;
    if company is null then
      raise exception 'CSG_FIL_NOT_FOUND' using errcode = 'P0001';
    end if;
    insert into public.filing_rules (company_id, form_code, title, agency, frequency, due_month, due_day, starts_on, owner_id, to_confirm)
    values (p_company, btrim(p_code), btrim(p_title), nullif(btrim(coalesce(p_agency, '')), ''), p_frequency,
            case when p_frequency = 'yearly' then p_due_month end, p_due_day, first_day, p_owner, coalesce(p_to_confirm, true))
    returning id into target;
  else
    -- Monthly and yearly periods do not mix once something has been recorded
    if exists (select 1 from public.filing_rules r join public.filing_records f on f.rule_id = r.id
                where r.id = target and r.frequency <> p_frequency) then
      raise exception 'CSG_FIL_FREQUENCY' using errcode = 'P0001';
    end if;
    update public.filing_rules r
       set form_code = btrim(p_code), title = btrim(p_title), agency = nullif(btrim(coalesce(p_agency, '')), ''),
           frequency = p_frequency, due_month = case when p_frequency = 'yearly' then p_due_month end, due_day = p_due_day,
           starts_on = first_day, owner_id = p_owner, to_confirm = coalesce(p_to_confirm, true), is_active = coalesce(p_active, true)
      from public.eservice_companies c
     where r.id = target and c.id = r.company_id
    returning c.name into company;
    if not found then
      raise exception 'CSG_FIL_NOT_FOUND' using errcode = 'P0001';
    end if;
  end if;
  perform public.eservice_filing_log(case when p_id is null then 'create' else 'update' end, target,
    case when p_id is null then 'เพิ่ม' else 'แก้ไข' end || 'แบบ ' || btrim(p_code) || ' ของ “' || company || '”'
    || case when p_id is not null and not coalesce(p_active, true) then ' (ปิดใช้)' else '' end);
end;
$$;

-- --------------------------------------------------------------------------
-- Filed, or not needed. Give either p_rule + p_period, or p_employee (สปส.6-09).
-- Calling it again corrects the record; without p_path the receipt stays.
-- Returns the path of a receipt that was replaced, for the browser to remove.
-- --------------------------------------------------------------------------
create or replace function public.eservice_filing_record(
  p_rule uuid, p_period date, p_employee uuid, p_status text, p_filed_on date,
  p_receipt_no text, p_path text, p_file_name text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  r public.filing_rules;
  e public.employees;
  prev public.filing_records;
  due date;
  what text;
  saved uuid;
  who text := left(coalesce(nullif((select auth.jwt()) ->> 'email', ''), 'unknown'), 320);
begin
  perform public.eservice_filing_guard();
  if coalesce(p_status, '') not in ('filed', 'na') or (p_rule is null) = (p_employee is null) then
    raise exception 'CSG_FIL_STATUS' using errcode = 'P0001';
  end if;
  if p_status = 'filed' and (p_filed_on is null or p_filed_on > (now() at time zone 'Asia/Bangkok')::date or p_filed_on < date '2020-01-01') then
    raise exception 'CSG_FIL_FILED_ON' using errcode = 'P0001';
  end if;
  if char_length(coalesce(p_receipt_no, '')) > 80 then
    raise exception 'CSG_TOO_LONG' using errcode = 'P0001';
  end if;
  if p_path is not null and (p_status <> 'filed' or p_path !~ '^[0-9a-f\-]{36}\.(pdf|jpg|png)$'
     or not exists (select 1 from storage.objects o where o.bucket_id = 'filing-receipts' and o.name = p_path)) then
    raise exception 'CSG_FIL_FILE' using errcode = 'P0001';
  end if;

  if p_rule is not null then
    select * into r from public.filing_rules where id = p_rule for update;
    if not found then
      raise exception 'CSG_FIL_NOT_FOUND' using errcode = 'P0001';
    end if;
    if p_period is null or p_period < r.starts_on
       or p_period <> date_trunc(case when r.frequency = 'yearly' then 'year' else 'month' end, p_period)::date then
      raise exception 'CSG_FIL_PERIOD' using errcode = 'P0001';
    end if;
    due := case when r.frequency = 'yearly'
                then public.eservice_filing_day((p_period + make_interval(months => r.due_month - 1))::date, r.due_day)
                else public.eservice_filing_day((p_period + interval '1 month')::date, r.due_day) end;
    select r.form_code || ' ของ “' || c.name || '” งวด '
           || case when r.frequency = 'monthly' then to_char(p_period, 'MM/') else '' end || (extract(year from p_period)::int + 543)::text
      into what from public.eservice_companies c where c.id = r.company_id;
    select * into prev from public.filing_records f where f.rule_id = p_rule and f.period = p_period;
  else
    select * into e from public.employees where id = p_employee for update;
    if not found or e.left_on is null then
      raise exception 'CSG_FIL_NOT_FOUND' using errcode = 'P0001';
    end if;
    due := (date_trunc('month', e.left_on) + interval '1 month' + interval '14 days')::date;
    what := 'สปส.6-09 ของ ' || e.employee_code;
    select * into prev from public.filing_records f where f.employee_id = p_employee;
  end if;

  if prev.id is null then
    insert into public.filing_records (rule_id, period, employee_id, due_date, status, filed_on, receipt_no, receipt_path, receipt_name, set_by_email)
    values (p_rule, case when p_rule is not null then p_period end, p_employee, due, p_status, case when p_status = 'filed' then p_filed_on end,
            case when p_status = 'filed' then nullif(btrim(coalesce(p_receipt_no, '')), '') end,
            p_path, case when p_path is not null then left(coalesce(nullif(btrim(p_file_name), ''), 'receipt'), 200) end, who)
    returning id into saved;
  else
    update public.filing_records
       set due_date = due, status = p_status, filed_on = case when p_status = 'filed' then p_filed_on end,
           receipt_no = case when p_status = 'filed' then nullif(btrim(coalesce(p_receipt_no, '')), '') end,
           receipt_path = case when p_status = 'na' then null else coalesce(p_path, prev.receipt_path) end,
           receipt_name = case when p_status = 'na' then null
                               when p_path is not null then left(coalesce(nullif(btrim(p_file_name), ''), 'receipt'), 200)
                               else prev.receipt_name end,
           set_by_email = who, updated_at = now()
     where id = prev.id
    returning id into saved;
  end if;
  perform public.eservice_filing_log(case when prev.id is null then 'create' else 'update' end, saved,
    case when p_status = 'filed' then 'บันทึกการยื่น ' else 'บันทึกว่าไม่ต้องยื่น ' end || what);
  if prev.receipt_path is not null and (p_status = 'na' or p_path is not null) then
    return prev.receipt_path;
  end if;
  return null;
end;
$$;

-- Takes a wrong record back: the filing is open again. Returns the path of the receipt.
create or replace function public.eservice_filing_undo(p_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  f public.filing_records;
  what text;
begin
  perform public.eservice_filing_guard();
  delete from public.filing_records where id = p_id returning * into f;
  if not found then
    raise exception 'CSG_FIL_NOT_FOUND' using errcode = 'P0001';
  end if;
  if f.rule_id is not null then
    select r.form_code || ' ของ “' || c.name || '” งวด '
           || case when r.frequency = 'monthly' then to_char(f.period, 'MM/') else '' end || (extract(year from f.period)::int + 543)::text
      into what
      from public.filing_rules r join public.eservice_companies c on c.id = r.company_id where r.id = f.rule_id;
  else
    select 'สปส.6-09 ของ ' || e.employee_code into what from public.employees e where e.id = f.employee_id;
  end if;
  perform public.eservice_filing_log('delete', p_id, 'ยกเลิกบันทึกการยื่น ' || coalesce(what, ''));
  return f.receipt_path;
end;
$$;

revoke all on function
  public.eservice_filing_guard(), public.eservice_filing_log(text, uuid, text), public.eservice_filing_day(date, int),
  public.eservice_filing_save_company(uuid, text, boolean, text[]),
  public.eservice_filing_save_rule(uuid, uuid, text, text, text, text, int, int, date, uuid, boolean, boolean),
  public.eservice_filing_record(uuid, date, uuid, text, date, text, text, text), public.eservice_filing_undo(uuid)
  from public, anon, authenticated;
grant execute on function
  public.eservice_filing_save_company(uuid, text, boolean, text[]),
  public.eservice_filing_save_rule(uuid, uuid, text, text, text, text, int, int, date, uuid, boolean, boolean),
  public.eservice_filing_record(uuid, date, uuid, text, date, text, text, text), public.eservice_filing_undo(uuid)
  to authenticated;

-- --------------------------------------------------------------------------
-- Storage: "<uuid>.<ext>", HR only. No update policy: a receipt is never overwritten.
-- --------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('filing-receipts', 'filing-receipts', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "filing receipts: hr upload" on storage.objects;
create policy "filing receipts: hr upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'filing-receipts' and (select public.can_eservice_hr())
    and name ~ '^[0-9a-f\-]{36}\.(pdf|jpg|png)$');

drop policy if exists "filing receipts: hr read" on storage.objects;
create policy "filing receipts: hr read" on storage.objects for select to authenticated
  using (bucket_id = 'filing-receipts' and (select public.can_eservice_hr()));

-- Only files no record uses: a replaced receipt, or an upload that went wrong
drop policy if exists "filing receipts: hr delete unused" on storage.objects;
create policy "filing receipts: hr delete unused" on storage.objects for delete to authenticated
  using (bucket_id = 'filing-receipts' and (select public.can_eservice_hr())
    and not exists (select 1 from public.filing_records f where f.receipt_path = objects.name));

notify pgrst, 'reload schema';

-- ==========================================================================
-- Test after running (on staging; sign in as each kind of account)
--  1. HR adds a company with the three forms: คร.11 is due 31 January, the other two
--     on the 15th. Nothing is overdue on the first day.
--  2. HR records a filing with a PDF: it leaves the list and opens from the history.
--  3. The same again with another file: the new receipt opens, the old file is gone.
--  4. Filed on a day in the future: CSG_FIL_FILED_ON.
--  5. HR closes an employee with a last day: สปส.6-09 is due on the 15th of the
--     month after it.
--  6. HR takes a record back: the filing is open again.
--  7. Employee, manager, viewer: no rows from the three tables, every function 42501,
--     no file from filing-receipts.
--  8. The audit log has one line for each change of steps 1–6.
-- ==========================================================================
