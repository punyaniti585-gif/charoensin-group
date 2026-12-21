-- ==========================================================================
-- 019 — E-Service phase 1: employees, leave requests, traffic-light attendance
-- ==========================================================================
-- DRAFT — NOT APPLIED. Review first, then run AFTER 001–018, once, in the
-- Supabase SQL editor (the whole file). Safe to run again: every statement is
-- "if not exists" / "or replace" / "drop … if exists" / "on conflict".
--
-- This file only ADDS things. It does not touch app_role, user_roles, any
-- function or any policy of 001–018, so the back-office rights of
-- super_admin / admin / hr / content / assistant / viewer stay as they are.
--
-- Who is who
--   employee     NOT a value of app_role. An employee is a row of
--                public.employees with user_id = the signed-in account and
--                is_active = true. (An "employee" role in user_roles would
--                make every employee pass is_staff() of the back office, and
--                user_roles holds one role per account, so an HR officer
--                could not be an employee too.)
--   E-Service HR can_eservice_hr(): an ACTIVE back-office account whose role
--                is admin, super_admin or hr. NOT assistant (unlike can_hr()
--                of 009: leave and attendance are more sensitive than job
--                applications), NOT content, NOT viewer.
--   manager      the employee named in employees.manager_id of someone else.
--   A back-office account that is neither (viewer, content, assistant with no
--   employees row) gets nothing here: no table, no function, no view row.
--
-- What it adds
--   1. Tables: departments, employees, leave_types, leave_balances,
--      leave_requests, attendance_logs, eservice_settings.
--   2. Read access (row level security):
--        departments / leave_types / eservice_settings   active employees + HR
--        employees          own row, direct reports, HR
--        leave_balances     own rows, HR
--        leave_requests     own rows, rows one is the approver of, HR
--        attendance_logs    own rows, direct reports, HR
--   3. Write access: HR writes every table directly. Employees and managers
--      have NO direct write policy at all; they go through five functions
--      that fill in everything a browser must not decide:
--        eservice_submit_leave()   request number, approver, limit flag,
--                                  overlap check, pending days
--        eservice_cancel_leave()   own request, only while pending
--        eservice_decide_leave()   the request's approver or HR; never one's
--                                  own request; moves pending → used days
--        eservice_check_in() / eservice_check_out()
--                                  server clock, Bangkok date, late or not
--   4. v_department_traffic_light: head counts per department and colour for
--      today. No names, no codes, no reasons. Departments with fewer than
--      5 people show no colour counts to anyone but HR (PDPA: one "red" in a
--      team of three names a person). Another day:
--        select * from public.eservice_department_traffic_light('2026-12-21');
--   5. A private bucket "leave-attachments" (10 MB; PDF, JPG, PNG) for medical
--      certificates and the like.
--
-- Known limits of this phase (decide before or during phase 2)
--   - total_days is sent by the browser. The database only checks that it is
--     a multiple of 0.5 (whole days if half days are switched off) and not
--     more than the calendar days of the range: it does not know the
--     company's working days and public holidays.
--   - A request must stay inside one calendar year (the balance is per year).
--   - Two requests of one person may not share a day, so two half-day
--     requests on the same day are refused.
--   - exceeds_limit_flag only WARNS (sick + personal over the alert level, or
--     more than the balance of that leave type). Nothing is refused for it.
--   - Nothing here is written to admin_audit_logs (009). Who decided a
--     request, and when, is kept on the request itself.
--   - A viewer who is also an employee cannot upload an attachment
--     ("viewer: no upload" of 015 wins). Everything else works for them.
--   - When HR edits a request or a balance directly, the balance is not
--     recalculated: HR corrects both by hand.
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. Tables
-- --------------------------------------------------------------------------
create table if not exists public.departments (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique check (code ~ '^[A-Z0-9][A-Z0-9_\-]{0,19}$'),   -- 'IT', 'HR', 'ACC'
  name_th    text not null check (char_length(name_th) between 1 and 120),
  name_en    text check (name_en is null or char_length(name_en) <= 120),
  created_at timestamptz not null default now()
);

create table if not exists public.employees (
  id            uuid primary key default gen_random_uuid(),
  -- The Supabase Auth account. Null = a person on file who cannot sign in (yet).
  user_id       uuid unique references auth.users (id) on delete set null,
  employee_code text not null unique check (char_length(employee_code) between 1 and 30),   -- 'CSG-001'
  full_name_th  text not null check (char_length(full_name_th) between 1 and 160),
  full_name_en  text check (full_name_en is null or char_length(full_name_en) <= 160),
  email         text not null check (char_length(email) <= 320 and email = lower(btrim(email))),
  department_id uuid references public.departments (id) on delete set null,
  position      text check (position is null or char_length(position) <= 120),
  manager_id    uuid references public.employees (id) on delete set null,
  hire_date     date,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint employees_email_key unique (email),
  constraint employees_not_own_manager check (manager_id is null or manager_id <> id)
);

create index if not exists employees_department_idx on public.employees (department_id) where is_active;
create index if not exists employees_manager_idx    on public.employees (manager_id);

create table if not exists public.leave_types (
  id                    uuid primary key default gen_random_uuid(),
  code                  text not null unique check (code ~ '^[A-Z][A-Z0-9_]{0,29}$'),   -- 'SICK', 'PERSONAL', 'ANNUAL'
  name_th               text not null check (char_length(name_th) between 1 and 120),
  default_days_per_year numeric(5,2) not null default 0 check (default_days_per_year >= 0),
  require_attachment    boolean not null default false,
  is_active             boolean not null default true,
  created_at            timestamptz not null default now()
);

create table if not exists public.leave_balances (
  id                uuid primary key default gen_random_uuid(),
  employee_id       uuid not null references public.employees (id) on delete cascade,
  leave_type_id     uuid not null references public.leave_types (id) on delete restrict,
  year              int  not null check (year between 2000 and 2200),
  entitled_days     numeric(5,2) not null default 0 check (entitled_days >= 0),
  carried_over_days numeric(5,2) not null default 0 check (carried_over_days >= 0),
  used_days         numeric(5,2) not null default 0 check (used_days >= 0),
  pending_days      numeric(5,2) not null default 0 check (pending_days >= 0),
  updated_at        timestamptz not null default now(),
  unique (employee_id, leave_type_id, year)
);

create table if not exists public.leave_requests (
  id                 uuid primary key default gen_random_uuid(),
  request_no         text not null unique,   -- 'LV-261221-XXXXXX', filled by the trigger below
  employee_id        uuid not null references public.employees (id) on delete cascade,
  leave_type_id      uuid not null references public.leave_types (id) on delete restrict,
  start_date         date not null,
  end_date           date not null,
  total_days         numeric(5,2) not null check (total_days > 0 and total_days * 2 = trunc(total_days * 2)),
  reason             text check (reason is null or char_length(reason) <= 2000),
  attachment_path    text check (attachment_path is null or char_length(attachment_path) <= 200),   -- in bucket "leave-attachments"
  status             text not null default 'pending'
                       check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  -- The manager the request was sent to (null = no manager: HR decides)
  approver_id        uuid references public.employees (id) on delete set null,
  -- The account that actually decided (an HR officer need not be an employee)
  decided_by         uuid references auth.users (id) on delete set null,
  approved_at        timestamptz,
  approver_note      text check (approver_note is null or char_length(approver_note) <= 1000),
  exceeds_limit_flag boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint leave_requests_dates check (end_date >= start_date),
  constraint leave_requests_days_fit check (total_days <= (end_date - start_date + 1))
);

create index if not exists leave_requests_employee_idx on public.leave_requests (employee_id, start_date desc);
create index if not exists leave_requests_approver_idx on public.leave_requests (approver_id) where status = 'pending';
create index if not exists leave_requests_status_idx   on public.leave_requests (status, created_at desc);

-- traffic_status: present = green · wfh / late / leave = yellow · absent = red
create table if not exists public.attendance_logs (
  id             uuid primary key default gen_random_uuid(),
  employee_id    uuid not null references public.employees (id) on delete cascade,
  work_date      date not null,
  check_in_at    timestamptz,
  check_out_at   timestamptz,
  traffic_status text not null default 'present'
                   check (traffic_status in ('present', 'wfh', 'late', 'leave', 'absent')),
  note           text check (note is null or char_length(note) <= 500),
  created_at     timestamptz not null default now(),
  unique (employee_id, work_date),
  constraint attendance_logs_out_after_in
    check (check_out_at is null or (check_in_at is not null and check_out_at >= check_in_at))
);

create index if not exists attendance_logs_date_idx on public.attendance_logs (work_date);

create table if not exists public.eservice_settings (
  key        text primary key check (key ~ '^[a-z][a-z0-9_]{0,39}$'),
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

comment on table public.employees is
  'E-Service employee profile. A signed-in account is an employee when a row has its user_id and is_active. Not a back-office role.';
comment on table public.leave_requests is
  'Leave requests. Employees and managers write only through eservice_submit_leave / eservice_cancel_leave / eservice_decide_leave.';
comment on table public.attendance_logs is
  'One row per employee and working day. Employees write only through eservice_check_in / eservice_check_out.';

-- --------------------------------------------------------------------------
-- 2. Starting values (only added when missing; never overwritten)
-- --------------------------------------------------------------------------
insert into public.leave_types (code, name_th, default_days_per_year, require_attachment)
values
  ('SICK',     'ลาป่วย',    30, false),
  ('PERSONAL', 'ลากิจ',      6, false),
  ('ANNUAL',   'ลาพักร้อน',   6, false)
on conflict (code) do nothing;

insert into public.eservice_settings (key, value)
values
  ('org_branding', '{"org_name": "Charoensin Group", "theme_color": "#17295e", "accent_color": "#C8A96A"}'::jsonb),
  ('leave_policy', '{"sick_plus_personal_alert_days": 15, "allow_half_day": true}'::jsonb),
  -- Check-in after work_start + late_after_minutes (Bangkok time) counts as late
  ('attendance',   '{"work_start": "09:00", "late_after_minutes": 0}'::jsonb)
on conflict (key) do nothing;

-- --------------------------------------------------------------------------
-- 3. Who is asking (SECURITY DEFINER: they read past row level security)
-- --------------------------------------------------------------------------
-- E-Service HR: active admin / super_admin / hr. current_app_role() (009)
-- already returns null for a suspended account.
create or replace function public.can_eservice_hr()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select coalesce(public.current_app_role() in ('admin', 'super_admin', 'hr'), false); $$;

-- The caller's employee id, or null (no profile / not active)
create or replace function public.current_employee_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.id from public.employees e
  where e.user_id = (select auth.uid()) and e.is_active;
$$;

-- An active employee or E-Service HR
create or replace function public.is_eservice_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select public.current_employee_id() is not null or public.can_eservice_hr(); $$;

-- Is the caller the direct manager of this employee?
create or replace function public.eservice_manages(p_employee uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.employees e
    where e.id = p_employee and e.manager_id = public.current_employee_id()
  );
$$;

-- --------------------------------------------------------------------------
-- 4. Triggers: updated_at and the request number
-- --------------------------------------------------------------------------
drop trigger if exists employees_touch on public.employees;
create trigger employees_touch before update on public.employees
  for each row execute function public.touch_updated_at();

drop trigger if exists leave_balances_touch on public.leave_balances;
create trigger leave_balances_touch before update on public.leave_balances
  for each row execute function public.touch_updated_at();

drop trigger if exists leave_requests_touch on public.leave_requests;
create trigger leave_requests_touch before update on public.leave_requests
  for each row execute function public.touch_updated_at();

drop trigger if exists eservice_settings_touch on public.eservice_settings;
create trigger eservice_settings_touch before update on public.eservice_settings
  for each row execute function public.touch_updated_at();

-- The request number always comes from the database (also when HR inserts a
-- row directly), and never changes afterwards.
create or replace function public.eservice_leave_request_no()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.request_no := public.new_ticket_no('LV');
  else
    new.request_no := old.request_no;
  end if;
  return new;
end;
$$;

drop trigger if exists leave_requests_no on public.leave_requests;
create trigger leave_requests_no before insert or update on public.leave_requests
  for each row execute function public.eservice_leave_request_no();

-- --------------------------------------------------------------------------
-- 5. Leave: submit / cancel / decide
-- --------------------------------------------------------------------------
-- Errors the website can show: 'CSG_…: text' (errcode P0001), as in 009.
-- "not allowed" is errcode 42501, as in 009.

create or replace function public.eservice_submit_leave(
  p_leave_type_code text,
  p_start_date      date,
  p_end_date        date,
  p_total_days      numeric,
  p_reason          text default null,
  p_attachment_path text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me          uuid := public.current_employee_id();
  emp         public.employees%rowtype;
  lt          public.leave_types%rowtype;
  policy      jsonb;
  alert_days  numeric;
  half_days   boolean;
  yr          int;
  bal         public.leave_balances%rowtype;
  sick_pers   numeric;
  flag        boolean := false;
  approver    uuid;
  reason      text := nullif(btrim(coalesce(p_reason, '')), '');
  attachment  text := nullif(btrim(coalesce(p_attachment_path, '')), '');
  new_id      uuid;
  new_no      text;
begin
  if me is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  -- One request at a time per person: the overlap and balance checks below
  -- must not race with a second tab.
  select * into emp from public.employees where id = me for update;

  select * into lt from public.leave_types
  where code = upper(btrim(coalesce(p_leave_type_code, ''))) and is_active;
  if not found then
    raise exception 'CSG_BAD_LEAVE_TYPE: unknown leave type' using errcode = 'P0001';
  end if;

  if p_start_date is null or p_end_date is null or p_end_date < p_start_date then
    raise exception 'CSG_BAD_DATES: the end date is before the start date' using errcode = 'P0001';
  end if;
  yr := extract(year from p_start_date)::int;
  if extract(year from p_end_date)::int <> yr then
    raise exception 'CSG_BAD_DATES: a request must stay inside one calendar year' using errcode = 'P0001';
  end if;

  select value into policy from public.eservice_settings where key = 'leave_policy';
  alert_days := coalesce((policy ->> 'sick_plus_personal_alert_days')::numeric, 15);
  half_days  := coalesce((policy ->> 'allow_half_day')::boolean, true);

  if p_total_days is null or p_total_days <= 0
     or p_total_days * 2 <> trunc(p_total_days * 2)
     or p_total_days > (p_end_date - p_start_date + 1)
     or (not half_days and p_total_days <> trunc(p_total_days)) then
    raise exception 'CSG_BAD_DAYS: the number of days does not fit the dates' using errcode = 'P0001';
  end if;

  if char_length(coalesce(reason, '')) > 2000 then
    raise exception 'CSG_TOO_LONG: the reason is too long' using errcode = 'P0001';
  end if;

  -- The file must sit in the caller's own folder of the bucket
  if attachment is not null
     and attachment !~ ('^' || me::text || '/[0-9a-f\-]{36}\.(pdf|jpg|jpeg|png)$') then
    raise exception 'CSG_BAD_ATTACHMENT: the attachment is not in your folder' using errcode = 'P0001';
  end if;
  if lt.require_attachment and attachment is null then
    raise exception 'CSG_NEED_ATTACHMENT: this leave type needs an attachment' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.leave_requests r
    where r.employee_id = me
      and r.status in ('pending', 'approved')
      and r.start_date <= p_end_date and r.end_date >= p_start_date
  ) then
    raise exception 'CSG_OVERLAP: you already have a request on these dates' using errcode = 'P0001';
  end if;

  -- The year's balance row is created on first use, from the type's default
  insert into public.leave_balances (employee_id, leave_type_id, year, entitled_days)
  values (me, lt.id, yr, lt.default_days_per_year)
  on conflict (employee_id, leave_type_id, year) do nothing;

  update public.leave_balances
     set pending_days = pending_days + p_total_days
   where employee_id = me and leave_type_id = lt.id and year = yr
  returning * into bal;

  -- Warn (never refuse): over this type's balance …
  if bal.used_days + bal.pending_days > bal.entitled_days + bal.carried_over_days then
    flag := true;
  end if;
  -- … or sick + personal leave of the year over the alert level
  if lt.code in ('SICK', 'PERSONAL') then
    select coalesce(sum(r.total_days), 0) into sick_pers
    from public.leave_requests r
    join public.leave_types t on t.id = r.leave_type_id
    where r.employee_id = me
      and t.code in ('SICK', 'PERSONAL')
      and r.status in ('pending', 'approved')
      and extract(year from r.start_date)::int = yr;
    if sick_pers + p_total_days > alert_days then
      flag := true;
    end if;
  end if;

  -- Sent to the direct manager when there is an active one; otherwise HR decides
  select m.id into approver from public.employees m where m.id = emp.manager_id and m.is_active;

  insert into public.leave_requests
    (request_no, employee_id, leave_type_id, start_date, end_date, total_days, reason,
     attachment_path, status, approver_id, exceeds_limit_flag)
  values
    ('', me, lt.id, p_start_date, p_end_date, p_total_days, reason,
     attachment, 'pending', approver, flag)
  returning id, request_no into new_id, new_no;

  return jsonb_build_object(
    'id', new_id, 'request_no', new_no, 'status', 'pending', 'exceeds_limit_flag', flag
  );
end;
$$;

create or replace function public.eservice_cancel_leave(p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_employee_id();
  r  public.leave_requests%rowtype;
begin
  if me is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into r from public.leave_requests where id = p_request_id and employee_id = me for update;
  if not found then
    raise exception 'CSG_NOT_FOUND: no such request' using errcode = 'P0001';
  end if;
  if r.status <> 'pending' then
    raise exception 'CSG_NOT_PENDING: only a pending request can be cancelled' using errcode = 'P0001';
  end if;

  update public.leave_requests set status = 'cancelled' where id = r.id;

  update public.leave_balances
     set pending_days = greatest(pending_days - r.total_days, 0)
   where employee_id = r.employee_id and leave_type_id = r.leave_type_id
     and year = extract(year from r.start_date)::int;

  return jsonb_build_object('id', r.id, 'request_no', r.request_no, 'status', 'cancelled');
end;
$$;

create or replace function public.eservice_decide_leave(p_request_id uuid, p_approve boolean, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me     uuid    := public.current_employee_id();
  hr     boolean := public.can_eservice_hr();
  r      public.leave_requests%rowtype;
  note   text    := nullif(btrim(coalesce(p_note, '')), '');
  result text;
begin
  if me is null and not hr then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_approve is null then
    raise exception 'CSG_BAD_DECISION: approve or reject' using errcode = 'P0001';
  end if;
  if char_length(coalesce(note, '')) > 1000 then
    raise exception 'CSG_TOO_LONG: the note is too long' using errcode = 'P0001';
  end if;

  select * into r from public.leave_requests where id = p_request_id for update;
  -- Same answer for "does not exist" and "not yours", so ids cannot be probed
  if not found or not (hr or coalesce(r.approver_id = me, false)) then
    raise exception 'CSG_NOT_FOUND: no such request' using errcode = 'P0001';
  end if;
  if coalesce(r.employee_id = me, false) then
    raise exception 'CSG_SELF_APPROVAL: you cannot decide your own request' using errcode = 'P0001';
  end if;
  if r.status <> 'pending' then
    raise exception 'CSG_NOT_PENDING: this request has already been decided' using errcode = 'P0001';
  end if;

  result := case when p_approve then 'approved' else 'rejected' end;

  update public.leave_requests
     set status = result, decided_by = (select auth.uid()), approved_at = now(), approver_note = note
   where id = r.id;

  update public.leave_balances
     set pending_days = greatest(pending_days - r.total_days, 0),
         used_days    = used_days + case when p_approve then r.total_days else 0 end
   where employee_id = r.employee_id and leave_type_id = r.leave_type_id
     and year = extract(year from r.start_date)::int;

  return jsonb_build_object('id', r.id, 'request_no', r.request_no, 'status', result);
end;
$$;

-- --------------------------------------------------------------------------
-- 6. Attendance: check in / check out (server clock, Bangkok date)
-- --------------------------------------------------------------------------
create or replace function public.eservice_check_in(p_wfh boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me       uuid := public.current_employee_id();
  local_ts timestamp := now() at time zone 'Asia/Bangkok';
  today    date := local_ts::date;
  cfg      jsonb;
  starts   time;
  grace    int;
  st       text;
  existing public.attendance_logs%rowtype;
begin
  if me is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select value into cfg from public.eservice_settings where key = 'attendance';
  starts := coalesce((cfg ->> 'work_start')::time, time '09:00');
  grace  := coalesce((cfg ->> 'late_after_minutes')::int, 0);

  st := case
          when coalesce(p_wfh, false) then 'wfh'
          when local_ts::time > starts + make_interval(mins => grace) then 'late'
          else 'present'
        end;

  select * into existing from public.attendance_logs
  where employee_id = me and work_date = today for update;

  if found and existing.check_in_at is not null then
    raise exception 'CSG_ALREADY_IN: you have already checked in today' using errcode = 'P0001';
  end if;

  if found then
    -- A row HR made in advance (e.g. "leave"): the person came in after all
    update public.attendance_logs set check_in_at = now(), traffic_status = st where id = existing.id;
  else
    insert into public.attendance_logs (employee_id, work_date, check_in_at, traffic_status)
    values (me, today, now(), st);
  end if;

  return jsonb_build_object('work_date', today, 'check_in_at', now(), 'traffic_status', st);
end;
$$;

create or replace function public.eservice_check_out()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me    uuid := public.current_employee_id();
  today date := (now() at time zone 'Asia/Bangkok')::date;
  row_id uuid;
begin
  if me is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  update public.attendance_logs
     set check_out_at = now()
   where employee_id = me and work_date = today
     and check_in_at is not null and check_out_at is null
  returning id into row_id;

  if row_id is null then
    raise exception 'CSG_NOT_IN: check in first, or you have already checked out' using errcode = 'P0001';
  end if;

  return jsonb_build_object('work_date', today, 'check_out_at', now());
end;
$$;

-- --------------------------------------------------------------------------
-- 7. Traffic light per department — counts only (PDPA)
-- --------------------------------------------------------------------------
-- green        present
-- yellow       wfh + late + leave, as ONE number (so "on leave" is not told
--              apart from "works from home"). An approved leave request that
--              covers the day counts as leave when there is no attendance row.
-- red          absent (a row HR entered)
-- not_reported no row and no approved leave for that day
-- Departments with fewer than 5 active people: the four counts are null and
-- suppressed = true, unless the caller is HR. A manager sees the rows of
-- their own reports in attendance_logs; this summary gives them no more than
-- any other employee.
-- Callers who are neither an active employee nor HR get no rows.
drop view if exists public.v_department_traffic_light;
drop function if exists public.eservice_department_traffic_light(date);

create function public.eservice_department_traffic_light(p_date date default null)
returns table (
  department_id      uuid,
  department_code    text,
  department_name_th text,
  work_date          date,
  headcount          integer,
  green              integer,
  yellow             integer,
  red                integer,
  not_reported       integer,
  suppressed         boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with params as (
    select coalesce(p_date, (now() at time zone 'Asia/Bangkok')::date) as d,
           public.can_eservice_hr()    as hr,
           public.is_eservice_member() as member
  ),
  per_employee as (
    select e.department_id as dep,
           coalesce(
             a.traffic_status,
             case when exists (
               select 1 from public.leave_requests r
               where r.employee_id = e.id and r.status = 'approved'
                 and r.start_date <= p.d and r.end_date >= p.d
             ) then 'leave' end
           ) as st
    from public.employees e
    cross join params p
    left join public.attendance_logs a on a.employee_id = e.id and a.work_date = p.d
    where p.member and e.is_active and e.department_id is not null
  ),
  totals as (
    select dep,
           count(*)::int                                                as headcount,
           (count(*) filter (where st = 'present'))::int                as green,
           (count(*) filter (where st in ('wfh', 'late', 'leave')))::int as yellow,
           (count(*) filter (where st = 'absent'))::int                 as red,
           (count(*) filter (where st is null))::int                    as not_reported
    from per_employee
    group by dep
  )
  select d.id, d.code, d.name_th, p.d, t.headcount,
         case when s.hide then null else t.green end,
         case when s.hide then null else t.yellow end,
         case when s.hide then null else t.red end,
         case when s.hide then null else t.not_reported end,
         s.hide
  from totals t
  join public.departments d on d.id = t.dep
  cross join params p
  cross join lateral (select (t.headcount < 5 and not p.hr) as hide) s
  order by d.code;
$$;

-- Today's board. security_invoker: the view itself has no rights of its own;
-- the function above decides what the caller may see.
create view public.v_department_traffic_light
with (security_invoker = true) as
  select department_id, department_code, department_name_th, work_date,
         headcount, green, yellow, red, not_reported, suppressed
  from public.eservice_department_traffic_light(null);

comment on view public.v_department_traffic_light is
  'Today''s head counts per department and colour. No personal data; small departments are suppressed for non-HR callers.';

-- --------------------------------------------------------------------------
-- 8. Privileges: start from nothing, then grant the minimum
-- --------------------------------------------------------------------------
revoke all on public.departments, public.employees, public.leave_types, public.leave_balances,
              public.leave_requests, public.attendance_logs, public.eservice_settings,
              public.v_department_traffic_light
  from public, anon, authenticated;

-- Signed-in accounts only; row level security (section 9) narrows every one.
-- The write grants are used by HR alone: employees have no write policy.
grant select, insert, update, delete
  on public.departments, public.employees, public.leave_types, public.leave_balances,
     public.leave_requests, public.attendance_logs, public.eservice_settings
  to authenticated;
grant select on public.v_department_traffic_light to authenticated;

revoke all on function
  public.can_eservice_hr(), public.current_employee_id(), public.is_eservice_member(),
  public.eservice_manages(uuid), public.eservice_leave_request_no(),
  public.eservice_submit_leave(text, date, date, numeric, text, text),
  public.eservice_cancel_leave(uuid), public.eservice_decide_leave(uuid, boolean, text),
  public.eservice_check_in(boolean), public.eservice_check_out(),
  public.eservice_department_traffic_light(date)
  from public, anon, authenticated;

grant execute on function
  public.can_eservice_hr(), public.current_employee_id(), public.is_eservice_member(),
  public.eservice_manages(uuid),
  public.eservice_submit_leave(text, date, date, numeric, text, text),
  public.eservice_cancel_leave(uuid), public.eservice_decide_leave(uuid, boolean, text),
  public.eservice_check_in(boolean), public.eservice_check_out(),
  public.eservice_department_traffic_light(date)
  to authenticated;

-- --------------------------------------------------------------------------
-- 9. Row level security
-- --------------------------------------------------------------------------
alter table public.departments       enable row level security;
alter table public.employees         enable row level security;
alter table public.leave_types       enable row level security;
alter table public.leave_balances    enable row level security;
alter table public.leave_requests    enable row level security;
alter table public.attendance_logs   enable row level security;
alter table public.eservice_settings enable row level security;

-- Reference tables: active employees and HR read; HR writes
do $$
declare
  t text;
begin
  foreach t in array array['departments', 'leave_types', 'eservice_settings'] loop
    execute format('drop policy if exists "eservice: member read" on public.%I', t);
    execute format('create policy "eservice: member read" on public.%I for select to authenticated using ((select public.is_eservice_member()))', t);
  end loop;

  -- HR writes every E-Service table
  foreach t in array array['departments', 'employees', 'leave_types', 'leave_balances',
                           'leave_requests', 'attendance_logs', 'eservice_settings'] loop
    execute format('drop policy if exists "eservice: hr insert" on public.%I', t);
    execute format('create policy "eservice: hr insert" on public.%I for insert to authenticated with check ((select public.can_eservice_hr()))', t);

    execute format('drop policy if exists "eservice: hr update" on public.%I', t);
    execute format('create policy "eservice: hr update" on public.%I for update to authenticated using ((select public.can_eservice_hr())) with check ((select public.can_eservice_hr()))', t);

    execute format('drop policy if exists "eservice: hr delete" on public.%I', t);
    execute format('create policy "eservice: hr delete" on public.%I for delete to authenticated using ((select public.can_eservice_hr()))', t);
  end loop;
end;
$$;

-- employees: own row, direct reports, HR
drop policy if exists "employees: read own, reports or hr" on public.employees;
create policy "employees: read own, reports or hr" on public.employees
  for select to authenticated
  using (
    id = (select public.current_employee_id())
    or manager_id = (select public.current_employee_id())
    or (select public.can_eservice_hr())
  );

-- leave_balances: own rows, HR
drop policy if exists "balances: read own or hr" on public.leave_balances;
create policy "balances: read own or hr" on public.leave_balances
  for select to authenticated
  using (employee_id = (select public.current_employee_id()) or (select public.can_eservice_hr()));

-- leave_requests: own rows, rows one is the approver of, HR
drop policy if exists "requests: read own, to approve or hr" on public.leave_requests;
create policy "requests: read own, to approve or hr" on public.leave_requests
  for select to authenticated
  using (
    employee_id = (select public.current_employee_id())
    or approver_id = (select public.current_employee_id())
    or (select public.can_eservice_hr())
  );

-- attendance_logs: own rows, direct reports, HR
drop policy if exists "attendance: read own, reports or hr" on public.attendance_logs;
create policy "attendance: read own, reports or hr" on public.attendance_logs
  for select to authenticated
  using (
    employee_id = (select public.current_employee_id())
    or public.eservice_manages(employee_id)
    or (select public.can_eservice_hr())
  );

-- --------------------------------------------------------------------------
-- 10. Storage: private bucket for leave attachments (10 MB; pdf / jpg / png)
-- --------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('leave-attachments', 'leave-attachments', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Upload: an active employee, into "<own employee id>/<uuid>.<ext>" only
drop policy if exists "leave files: own upload" on storage.objects;
create policy "leave files: own upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'leave-attachments'
    and name ~ ('^' || (select public.current_employee_id())::text || '/[0-9a-f\-]{36}\.(pdf|jpg|jpeg|png)$')
  );

-- Read: the owner, the approver of a request that carries the file, HR
drop policy if exists "leave files: read own, to approve or hr" on storage.objects;
create policy "leave files: read own, to approve or hr" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'leave-attachments'
    and (
      (storage.foldername(name))[1] = (select public.current_employee_id())::text
      or (select public.can_eservice_hr())
      or exists (
        select 1 from public.leave_requests r
        where r.attachment_path = name
          and r.approver_id = (select public.current_employee_id())
      )
    )
  );

-- Delete: HR only. No update policy: a file is never replaced.
drop policy if exists "leave files: hr delete" on storage.objects;
create policy "leave files: hr delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'leave-attachments' and (select public.can_eservice_hr()));

-- Ask PostgREST to pick up the new tables and functions straight away
notify pgrst, 'reload schema';

-- --------------------------------------------------------------------------
-- After running this migration — test on a STAGING project first
--
--   Set-up (SQL editor; replace the e-mails with test accounts that already
--   exist in Supabase Auth):
--     insert into public.departments (code, name_th) values ('IT', 'ฝ่ายไอที');
--     insert into public.employees (user_id, employee_code, full_name_th, email, department_id)
--     select u.id, 'CSG-T01', 'หัวหน้าทดสอบ', lower(u.email), (select id from public.departments where code = 'IT')
--       from auth.users u where lower(u.email) = lower('<manager e-mail>');
--     insert into public.employees (user_id, employee_code, full_name_th, email, department_id, manager_id)
--     select u.id, 'CSG-T02', 'พนักงานทดสอบ', lower(u.email), (select id from public.departments where code = 'IT'),
--            (select id from public.employees where employee_code = 'CSG-T01')
--       from auth.users u where lower(u.email) = lower('<employee e-mail>');
--
--   Signed in as the EMPLOYEE (browser console with the public key):
--    1. select * from employees                → exactly one row, their own.
--    2. rpc eservice_submit_leave('SICK', today, today, 1) → a request_no
--       'LV-…', status pending; leave_balances shows pending_days = 1.
--    3. The same call again                    → CSG_OVERLAP.
--    4. insert / update / delete on leave_requests, leave_balances,
--       attendance_logs directly              → row level security error.
--    5. rpc eservice_decide_leave(own id, true) → CSG_NOT_FOUND
--       (not the approver), never "approved".
--    6. rpc eservice_check_in() twice          → second call CSG_ALREADY_IN;
--       work_date and check_in_at are the server's, not the browser's.
--    7. select * from v_department_traffic_light → the IT row with
--       headcount 2, suppressed = true, the four counts null.
--
--   Signed in as the MANAGER:
--    8. select * from leave_requests           → the employee's request.
--    9. rpc eservice_decide_leave(id, true, 'ok') → approved; the balance
--       shows pending_days 0, used_days 1. A second call → CSG_NOT_PENDING.
--
--   Signed in as HR (role hr or super_admin in user_roles):
--   10. select * from v_department_traffic_light → suppressed = false, real
--       counts; the employee counts as yellow (approved leave today) unless
--       they checked in.
--   11. insert / update on employees           → allowed.
--
--   Signed in as a VIEWER, CONTENT or ASSISTANT account with no employees row:
--   12. Every table above returns no rows, the view returns no rows, and
--       every eservice_* function answers "not allowed".
--   13. /admin still works for them exactly as before.
--
--   Not signed in (anon key only):
--   14. Every table, the view and every function → permission denied.
-- ==========================================================================
