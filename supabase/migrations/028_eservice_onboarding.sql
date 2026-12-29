-- ==========================================================================
-- 028 — E-Service: checklist for new employees (HR)
--
-- APPLIED on Supabase by the owner (2026-12-29).
-- Needs 016, 019, 021, 026. Test on staging first. Safe to run twice.
--
--   onboarding_items        the standard list HR keeps
--   onboarding_checklists   one row per new employee
--   onboarding_tasks        the points of one checklist, copied from the standard
--                           list on the day it is opened
--
-- Only E-Service HR (can_eservice_hr() = admin, super_admin, hr) reads or changes
-- any of it. All changes go through the functions below.
--
-- PDPA: only the STATUS of a paper is kept. There is on purpose no file and no
-- free note, so that no ID number, bank account or health data ends up here. The
-- audit log gets the start date, not the name: it outlives a deleted checklist.
--
-- Social security: the point marked is_sso has a deadline, start date + 30 days
-- (HR / legal to confirm the way of counting). Every checklist has it; it can be
-- set to "not applicable" but not removed.
--
-- Also replaces the three-argument eservice_log_hr_export() of 026: the same
-- function, but the log line shows the month as 12/2569 instead of 2026-12.
-- No other existing object is changed.
-- ==========================================================================

create table if not exists public.onboarding_items (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(btrim(title)) between 1 and 120),
  category   text not null check (category in ('documents', 'government', 'setup', 'start')),
  is_sso     boolean not null default false,
  sort       int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists onboarding_items_one_sso on public.onboarding_items (is_sso) where is_sso;

create table if not exists public.onboarding_checklists (
  id            uuid primary key default gen_random_uuid(),
  full_name     text not null check (char_length(btrim(full_name)) between 1 and 160),
  position      text check (char_length(position) <= 120),
  department_id uuid references public.departments (id) on delete set null,
  start_date    date not null check (start_date > date '2000-01-01'),
  -- Linked once the person has an employee record
  employee_id   uuid unique references public.employees (id) on delete set null,
  closed_at     timestamptz,          -- null = in progress
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.onboarding_tasks (
  id            uuid primary key default gen_random_uuid(),
  checklist_id  uuid not null references public.onboarding_checklists (id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 1 and 120),
  category      text not null check (category in ('documents', 'government', 'setup', 'start')),
  is_sso        boolean not null default false,
  sort          int not null default 0,
  status        text not null default 'todo' check (status in ('todo', 'done', 'na')),
  set_at        timestamptz,
  set_by_email  text check (char_length(set_by_email) <= 320)
);
create index if not exists onboarding_tasks_checklist_idx on public.onboarding_tasks (checklist_id);
create unique index if not exists onboarding_tasks_one_sso on public.onboarding_tasks (checklist_id) where is_sso;

drop trigger if exists onboarding_checklists_touch on public.onboarding_checklists;
create trigger onboarding_checklists_touch before update on public.onboarding_checklists
  for each row execute function public.touch_updated_at();

-- A first list, only when there is none. HR changes it on the page.
insert into public.onboarding_items (title, category, is_sso, sort)
select v.title, v.category, v.is_sso, v.sort
from (values
  ('สัญญาจ้างลงนามแล้ว',            'documents',  false, 10),
  ('ได้รับสำเนาบัตรประชาชน',         'documents',  false, 20),
  ('ได้รับข้อมูลบัญชีรับเงินเดือน',      'documents',  false, 30),
  ('ได้รับแบบแจ้งลดหย่อนภาษี',        'documents',  false, 40),
  ('ขึ้นทะเบียนประกันสังคม',          'government', true,  50),
  ('สร้างอีเมลและบัญชีผู้ใช้',          'setup',      false, 60),
  ('ออกบัตรพนักงาน',               'setup',      false, 70),
  ('ส่งมอบอุปกรณ์ทำงาน',            'setup',      false, 80),
  ('ปฐมนิเทศ',                    'start',      false, 90),
  ('อ่านระเบียบบริษัทแล้ว',           'start',      false, 100)
) as v (title, category, is_sso, sort)
where not exists (select 1 from public.onboarding_items);

revoke all on public.onboarding_items, public.onboarding_checklists, public.onboarding_tasks from public, anon, authenticated;
grant select on public.onboarding_items, public.onboarding_checklists, public.onboarding_tasks to authenticated;
alter table public.onboarding_items      enable row level security;
alter table public.onboarding_checklists enable row level security;
alter table public.onboarding_tasks      enable row level security;

drop policy if exists "onboarding: hr read" on public.onboarding_items;
create policy "onboarding: hr read" on public.onboarding_items for select to authenticated
  using ((select public.can_eservice_hr()));
drop policy if exists "onboarding: hr read" on public.onboarding_checklists;
create policy "onboarding: hr read" on public.onboarding_checklists for select to authenticated
  using ((select public.can_eservice_hr()));
drop policy if exists "onboarding: hr read" on public.onboarding_tasks;
create policy "onboarding: hr read" on public.onboarding_tasks for select to authenticated
  using ((select public.can_eservice_hr()));

-- --------------------------------------------------------------------------
-- Internal helpers
-- --------------------------------------------------------------------------
create or replace function public.eservice_onboarding_guard()
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.can_eservice_hr() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.eservice_onboarding_log(p_action text, p_id uuid, p_detail text)
returns void language sql security definer set search_path = ''
as $$
  insert into public.admin_audit_logs (actor_id, actor_email, category, action, entity_id, detail)
  values ((select auth.uid()), left(coalesce(nullif((select auth.jwt()) ->> 'email', ''), 'unknown'), 320),
          'eservice', p_action, p_id::text, left(p_detail, 500));
$$;

-- 2027-01-05 → 05/01/2570
create or replace function public.eservice_thai_date(p_date date)
returns text language sql immutable set search_path = ''
as $$ select to_char(p_date, 'DD/MM/') || (extract(year from p_date)::int + 543)::text; $$;

create or replace function public.eservice_onboarding_check_item(p_title text, p_category text)
returns void language plpgsql immutable set search_path = ''
as $$
begin
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 120
     or coalesce(p_category, '') not in ('documents', 'government', 'setup', 'start') then
    raise exception 'CSG_ONB_ITEM' using errcode = 'P0001';
  end if;
end;
$$;

-- --------------------------------------------------------------------------
-- Checklists
-- --------------------------------------------------------------------------
-- p_id null = open a new one, with a copy of the standard list
create or replace function public.eservice_onboarding_save(
  p_id uuid, p_full_name text, p_position text, p_department uuid, p_start date, p_employee_code text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  target uuid := p_id;
  emp uuid;
  code text := nullif(btrim(coalesce(p_employee_code, '')), '');
begin
  perform public.eservice_onboarding_guard();
  if char_length(btrim(coalesce(p_full_name, ''))) not between 1 and 160 then
    raise exception 'CSG_ONB_NAME' using errcode = 'P0001';
  end if;
  if char_length(coalesce(p_position, '')) > 120 then
    raise exception 'CSG_TOO_LONG' using errcode = 'P0001';
  end if;
  if p_start is null or p_start <= date '2000-01-01' or p_start > current_date + 366 then
    raise exception 'CSG_ONB_START' using errcode = 'P0001';
  end if;
  if p_department is not null and not exists (select 1 from public.departments d where d.id = p_department) then
    raise exception 'CSG_ONB_DEPARTMENT' using errcode = 'P0001';
  end if;
  if code is not null then
    select e.id into emp from public.employees e where upper(e.employee_code) = upper(code);
    if emp is null then
      raise exception 'CSG_ONB_CODE' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.onboarding_checklists c where c.employee_id = emp and c.id is distinct from p_id) then
      raise exception 'CSG_ONB_LINKED' using errcode = 'P0001';
    end if;
  end if;

  if target is null then
    insert into public.onboarding_checklists (full_name, position, department_id, start_date, employee_id)
    values (btrim(p_full_name), nullif(btrim(coalesce(p_position, '')), ''), p_department, p_start, emp)
    returning id into target;
    insert into public.onboarding_tasks (checklist_id, title, category, is_sso, sort)
    select target, i.title, i.category, i.is_sso, i.sort from public.onboarding_items i;
    perform public.eservice_onboarding_log('create', target, 'เปิดเช็กลิสต์พนักงานใหม่ เริ่มงาน ' || public.eservice_thai_date(p_start));
  else
    update public.onboarding_checklists
       set full_name = btrim(p_full_name), position = nullif(btrim(coalesce(p_position, '')), ''),
           department_id = p_department, start_date = p_start, employee_id = emp
     where id = target;
    if not found then
      raise exception 'CSG_ONB_NOT_FOUND' using errcode = 'P0001';
    end if;
    perform public.eservice_onboarding_log('update', target, 'แก้ไขข้อมูลเช็กลิสต์พนักงานใหม่ เริ่มงาน ' || public.eservice_thai_date(p_start));
  end if;
  return target;
end;
$$;

-- Internal: locks a checklist that is still in progress
create or replace function public.eservice_onboarding_open(p_id uuid)
returns public.onboarding_checklists language plpgsql security definer set search_path = ''
as $$
declare
  c public.onboarding_checklists;
begin
  select * into c from public.onboarding_checklists where id = p_id for update;
  if not found then
    raise exception 'CSG_ONB_NOT_FOUND' using errcode = 'P0001';
  end if;
  if c.closed_at is not null then
    raise exception 'CSG_ONB_CLOSED' using errcode = 'P0001';
  end if;
  return c;
end;
$$;

-- Who set a point, and when, is kept on the point itself (not in the audit log)
create or replace function public.eservice_onboarding_set_task(p_task uuid, p_status text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  t public.onboarding_tasks;
begin
  perform public.eservice_onboarding_guard();
  if coalesce(p_status, '') not in ('todo', 'done', 'na') then
    raise exception 'CSG_ONB_STATUS' using errcode = 'P0001';
  end if;
  select * into t from public.onboarding_tasks where id = p_task;
  if not found then
    raise exception 'CSG_ONB_NOT_FOUND' using errcode = 'P0001';
  end if;
  perform public.eservice_onboarding_open(t.checklist_id);
  update public.onboarding_tasks
     set status = p_status,
         set_at = case when p_status = 'todo' then null else now() end,
         set_by_email = case when p_status = 'todo' then null
                             else left(coalesce(nullif((select auth.jwt()) ->> 'email', ''), 'unknown'), 320) end
   where id = p_task and status <> p_status;
end;
$$;

-- A point for this person only
create or replace function public.eservice_onboarding_add_task(p_checklist uuid, p_title text, p_category text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform public.eservice_onboarding_guard();
  perform public.eservice_onboarding_check_item(p_title, p_category);
  perform public.eservice_onboarding_open(p_checklist);
  if (select count(*) from public.onboarding_tasks t where t.checklist_id = p_checklist) >= 60 then
    raise exception 'CSG_ONB_TOO_MANY' using errcode = 'P0001';
  end if;
  insert into public.onboarding_tasks (checklist_id, title, category, sort)
  select p_checklist, btrim(p_title), p_category, coalesce(max(t.sort), 0) + 10
    from public.onboarding_tasks t where t.checklist_id = p_checklist;
end;
$$;

create or replace function public.eservice_onboarding_remove_task(p_task uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  t public.onboarding_tasks;
begin
  perform public.eservice_onboarding_guard();
  select * into t from public.onboarding_tasks where id = p_task;
  if not found then
    raise exception 'CSG_ONB_NOT_FOUND' using errcode = 'P0001';
  end if;
  if t.is_sso then
    raise exception 'CSG_ONB_SSO' using errcode = 'P0001';
  end if;
  perform public.eservice_onboarding_open(t.checklist_id);
  delete from public.onboarding_tasks where id = p_task;
end;
$$;

-- Closing needs every point done or not applicable, so a missed deadline cannot be put away
create or replace function public.eservice_onboarding_close(p_id uuid, p_closed boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  c public.onboarding_checklists;
begin
  perform public.eservice_onboarding_guard();
  select * into c from public.onboarding_checklists where id = p_id for update;
  if not found then
    raise exception 'CSG_ONB_NOT_FOUND' using errcode = 'P0001';
  end if;
  if p_closed and exists (select 1 from public.onboarding_tasks t where t.checklist_id = p_id and t.status = 'todo') then
    raise exception 'CSG_ONB_OPEN_TASKS' using errcode = 'P0001';
  end if;
  update public.onboarding_checklists set closed_at = case when p_closed then now() end where id = p_id;
  perform public.eservice_onboarding_log('status', p_id,
    case when p_closed then 'ปิดเช็กลิสต์พนักงานใหม่ เริ่มงาน ' else 'เปิดเช็กลิสต์พนักงานใหม่อีกครั้ง เริ่มงาน ' end || public.eservice_thai_date(c.start_date));
end;
$$;

-- For someone who never started, or when the record is no longer needed
create or replace function public.eservice_onboarding_delete(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  c public.onboarding_checklists;
begin
  perform public.eservice_onboarding_guard();
  delete from public.onboarding_checklists where id = p_id returning * into c;
  if not found then
    raise exception 'CSG_ONB_NOT_FOUND' using errcode = 'P0001';
  end if;
  perform public.eservice_onboarding_log('delete', p_id, 'ลบเช็กลิสต์พนักงานใหม่ เริ่มงาน ' || public.eservice_thai_date(c.start_date));
end;
$$;

-- --------------------------------------------------------------------------
-- The standard list. Checklists that are open already keep their own copy.
-- --------------------------------------------------------------------------
create or replace function public.eservice_onboarding_save_item(p_id uuid, p_title text, p_category text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  item uuid := p_id;
begin
  perform public.eservice_onboarding_guard();
  perform public.eservice_onboarding_check_item(p_title, p_category);
  if item is null then
    if (select count(*) from public.onboarding_items) >= 40 then
      raise exception 'CSG_ONB_TOO_MANY' using errcode = 'P0001';
    end if;
    insert into public.onboarding_items (title, category, sort)
    select btrim(p_title), p_category, coalesce(max(i.sort), 0) + 10 from public.onboarding_items i
    returning id into item;
  else
    update public.onboarding_items set title = btrim(p_title), category = p_category where id = item and not is_sso;
    if not found then
      raise exception 'CSG_ONB_SSO' using errcode = 'P0001';
    end if;
  end if;
  perform public.eservice_onboarding_log(case when p_id is null then 'create' else 'update' end, item,
    case when p_id is null then 'เพิ่ม' else 'แก้ไข' end || 'รายการมาตรฐานพนักงานใหม่ “' || btrim(p_title) || '”');
end;
$$;

create or replace function public.eservice_onboarding_remove_item(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  i public.onboarding_items;
begin
  perform public.eservice_onboarding_guard();
  delete from public.onboarding_items where id = p_id and not is_sso returning * into i;
  if not found then
    raise exception 'CSG_ONB_SSO' using errcode = 'P0001';
  end if;
  perform public.eservice_onboarding_log('delete', p_id, 'ลบรายการมาตรฐานพนักงานใหม่ “' || i.title || '”');
end;
$$;

revoke all on function
  public.eservice_onboarding_guard(), public.eservice_onboarding_log(text, uuid, text), public.eservice_thai_date(date),
  public.eservice_onboarding_check_item(text, text), public.eservice_onboarding_open(uuid),
  public.eservice_onboarding_save(uuid, text, text, uuid, date, text), public.eservice_onboarding_set_task(uuid, text),
  public.eservice_onboarding_add_task(uuid, text, text), public.eservice_onboarding_remove_task(uuid),
  public.eservice_onboarding_close(uuid, boolean), public.eservice_onboarding_delete(uuid),
  public.eservice_onboarding_save_item(uuid, text, text), public.eservice_onboarding_remove_item(uuid)
  from public, anon, authenticated;
grant execute on function
  public.eservice_onboarding_save(uuid, text, text, uuid, date, text), public.eservice_onboarding_set_task(uuid, text),
  public.eservice_onboarding_add_task(uuid, text, text), public.eservice_onboarding_remove_task(uuid),
  public.eservice_onboarding_close(uuid, boolean), public.eservice_onboarding_delete(uuid),
  public.eservice_onboarding_save_item(uuid, text, text), public.eservice_onboarding_remove_item(uuid)
  to authenticated;

-- --------------------------------------------------------------------------
-- 026 again, with the month in the Buddhist year. Rights stay as they are.
-- --------------------------------------------------------------------------
create or replace function public.eservice_log_hr_export(p_month text, p_count int, p_kind text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  label text := case p_kind
    when 'summary' then 'สรุปรายแผนก ไม่มีข้อมูลรายคน'
    when 'masked'  then 'รายคน ใช้รหัสแทนชื่อ'
    when 'full'    then 'ข้อมูลเต็ม มีชื่อพนักงาน'
  end;
begin
  if not public.can_eservice_hr() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce(p_month, '') !~ '^[0-9]{4}-[0-9]{2}$' then
    raise exception 'CSG_BAD_DATES' using errcode = 'P0001';
  end if;
  if label is null then
    raise exception 'CSG_BAD_EXPORT_KIND' using errcode = 'P0001';
  end if;
  insert into public.admin_audit_logs (actor_id, actor_email, category, action, entity_id, detail)
  values ((select auth.uid()), left(coalesce(nullif((select auth.jwt()) ->> 'email', ''), 'unknown'), 320),
          'eservice', 'export', p_month,
          'ส่งออกสรุปการเข้างาน เดือน ' || right(p_month, 2) || '/' || (left(p_month, 4)::int + 543)::text
          || ' (' || greatest(coalesce(p_count, 0), 0) || ' คน) แบบ' || label);
end;
$$;

notify pgrst, 'reload schema';

-- ==========================================================================
-- Test after running (on staging; sign in as each kind of account)
--  1. select title, is_sso from public.onboarding_items order by sort; → 10 rows, one is_sso.
--  2. HR opens a checklist: it has the 10 points, all "todo".
--  3. HR ticks a point: set_by_email and set_at are filled; back to "todo": empty again.
--  4. Closing with a point still open: CSG_ONB_OPEN_TASKS. All done / na: it closes,
--     and ticking then answers CSG_ONB_CLOSED.
--  5. Removing the social security point or standard item: CSG_ONB_SSO.
--  6. Linking an unknown employee code: CSG_ONB_CODE; one already linked: CSG_ONB_LINKED.
--  7. Employee, manager, viewer: no rows from the three tables; every function 42501.
--  8. The audit log has a line for opening, editing, closing and deleting, with the
--     start date and without the name.
--  9. Dashboard → Export CSV: the new log line says "เดือน 12/2569".
-- ==========================================================================
