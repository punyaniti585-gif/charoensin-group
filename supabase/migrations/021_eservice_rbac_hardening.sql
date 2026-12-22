-- ==========================================================================
-- 021 — E-Service: close the gaps found in the RBAC review of 001–020
--
-- DRAFT — NOT APPLIED. Run on a STAGING project first. Needs 019 and 020.
-- Safe to run twice. Test steps are at the end.
--
--   1. E-Service HR can no longer write their OWN rows through the API (leave,
--      balances, attendance, profile, employment, history, pay). Another HR
--      officer, or the SQL editor, does it. Check-in, leave requests and
--      "edit my profile" still work: they go through SECURITY DEFINER functions.
--   2. The login linked to an employee cannot be taken over through the API,
--      so "personal" documents stay with their owner. A wrong link is now
--      corrected in the SQL editor only; an HR officer cannot link themselves.
--   3. A viewer who is also an employee can upload their own leave attachments
--      and personal documents (015 blocked every upload but job résumés).
--   4. Pending leave follows the employee's current active manager.
--   5. Someone marked as having left no longer has E-Service HR rights, even if
--      their back-office role is still active. (Their other back-office rights
--      are NOT touched: remove the role on the users page as well.)
--   6. Changes to other people's E-Service records are written to the audit log
--      (which columns changed, never their values).
--
-- Not changed here: HR can still upload and delete their own "work" documents;
-- an old approver keeps read access to requests they already decided or that
-- were cancelled; departments, leave types and settings are not audited.
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. HR cannot write their own rows (restrictive: AND-ed with every other policy)
-- --------------------------------------------------------------------------
do $$
declare
  t text;
  mine text;
begin
  foreach t in array array['employees', 'leave_requests', 'leave_balances', 'attendance_logs',
                           'employee_profiles', 'employee_employment',
                           'employee_position_history', 'employee_payroll'] loop
    mine := case when t = 'employees' then 'id' else 'employee_id' end;

    execute format('drop policy if exists "eservice: not own row insert" on public.%I', t);
    execute format('create policy "eservice: not own row insert" on public.%I as restrictive for insert to authenticated with check (%I is distinct from (select public.current_employee_id()))', t, mine);

    execute format('drop policy if exists "eservice: not own row update" on public.%I', t);
    execute format('create policy "eservice: not own row update" on public.%I as restrictive for update to authenticated using (%I is distinct from (select public.current_employee_id())) with check (%I is distinct from (select public.current_employee_id()))', t, mine, mine);

    execute format('drop policy if exists "eservice: not own row delete" on public.%I', t);
    execute format('create policy "eservice: not own row delete" on public.%I as restrictive for delete to authenticated using (%I is distinct from (select public.current_employee_id()))', t, mine);
  end loop;
end;
$$;

-- --------------------------------------------------------------------------
-- 2. The link between a login and an employee record
-- --------------------------------------------------------------------------
create or replace function public.eservice_guard_employee_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
begin
  -- The SQL editor and the Auth dashboard carry no user: they may fix links
  if actor is null then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.user_id is not distinct from old.user_id and new.id = old.id then
      return new;
    end if;
    -- "on delete set null": the account itself is gone, so clearing is allowed
    if new.user_id is null and new.id = old.id
       and not exists (select 1 from auth.users u where u.id = old.user_id) then
      return new;
    end if;
    if old.user_id is not null then
      raise exception 'CSG_LINK_LOCKED: the linked account cannot be changed here' using errcode = 'P0001';
    end if;
  end if;

  if new.user_id is null then
    return new;
  end if;
  if new.user_id = actor then
    raise exception 'CSG_LINK_SELF: you cannot link your own account' using errcode = 'P0001';
  end if;
  -- Personal files left under this id must never change hands
  if exists (select 1 from public.employee_documents d
              where d.employee_id = new.id and d.section = 'personal')
     or exists (select 1 from public.document_folders f
                 where f.employee_id = new.id and f.section = 'personal')
     or exists (select 1 from storage.objects o
                 where o.bucket_id = 'employee-documents'
                   and o.name like new.id::text || '/personal/%') then
    raise exception 'CSG_LINK_HAS_PERSONAL: this record has personal documents' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.eservice_guard_employee_link() from public, anon, authenticated;

drop trigger if exists employees_guard_link on public.employees;
create trigger employees_guard_link before insert or update of id, user_id on public.employees
  for each row execute function public.eservice_guard_employee_link();

-- --------------------------------------------------------------------------
-- 3. A viewer may upload and remove their own E-Service files
--    (the permissive policies of 019 / 020 still limit who and where)
-- --------------------------------------------------------------------------
drop policy if exists "viewer: no upload" on storage.objects;
create policy "viewer: no upload" on storage.objects
  as restrictive for insert to authenticated
  with check (bucket_id in ('job-resumes', 'leave-attachments', 'employee-documents') or not public.is_viewer());

drop policy if exists "viewer: no file delete" on storage.objects;
create policy "viewer: no file delete" on storage.objects
  as restrictive for delete to authenticated
  using (bucket_id = 'employee-documents' or not public.is_viewer());

-- --------------------------------------------------------------------------
-- 4. Pending leave follows the current active manager (none: HR decides)
-- --------------------------------------------------------------------------
create or replace function public.eservice_reassign_pending_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.leave_requests r
     set approver_id = m.id
    from public.employees e
    left join public.employees m on m.id = e.manager_id and m.is_active
   where e.id = r.employee_id
     and r.status = 'pending'
     and (e.id = new.id or e.manager_id = new.id)
     and r.approver_id is distinct from m.id;
  return null;
end;
$$;

revoke all on function public.eservice_reassign_pending_leave() from public, anon, authenticated;

drop trigger if exists employees_reassign_leave on public.employees;
create trigger employees_reassign_leave after update of manager_id, is_active on public.employees
  for each row
  when (old.manager_id is distinct from new.manager_id or old.is_active is distinct from new.is_active)
  execute function public.eservice_reassign_pending_leave();

-- Requests already waiting on the wrong person
update public.leave_requests r
   set approver_id = m.id
  from public.employees e
  left join public.employees m on m.id = e.manager_id and m.is_active
 where e.id = r.employee_id
   and r.status = 'pending'
   and r.approver_id is distinct from m.id;

-- --------------------------------------------------------------------------
-- 5. Having left the company ends E-Service HR rights
--    (an HR officer with no employee record is unaffected)
-- --------------------------------------------------------------------------
create or replace function public.can_eservice_hr()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() in ('admin', 'super_admin', 'hr'), false)
     and not exists (
       select 1 from public.employees e
        where e.user_id = (select auth.uid()) and not e.is_active
     );
$$;

-- --------------------------------------------------------------------------
-- 6. Audit log
-- --------------------------------------------------------------------------
alter table public.admin_audit_logs drop constraint if exists admin_audit_logs_category_check;
alter table public.admin_audit_logs add constraint admin_audit_logs_category_check
  check (category in ('site', 'news', 'calendar', 'positions', 'applications', 'inbox', 'users', 'media', 'eservice'));

-- TG_ARGV[0] = what the record is called in the log.
-- Logged: a signed-in person changing a record that is not their own (HR, or a
-- manager deciding leave). Only column NAMES are kept: no pay, ID or health data.
create or replace function public.eservice_audit_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  me uuid;
  o jsonb;
  n jsonb;
  r jsonb;
  emp uuid;
  code text;
  who text;
  act text;
  msg text;
  cols text;
begin
  if actor is null then
    return null;
  end if;

  if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
  r := coalesce(n, o);
  emp := (r ->> case when tg_table_name = 'employees' then 'id' else 'employee_id' end)::uuid;

  me := public.current_employee_id();
  if emp = me then
    return null;
  end if;

  select e.employee_code into code from public.employees e where e.id = emp;
  code := coalesce(code, r ->> 'employee_code', emp::text);

  if tg_op = 'INSERT' then
    act := 'create';
    msg := 'สร้าง' || tg_argv[0] || ' ของ ' || code;
  elsif tg_op = 'DELETE' then
    act := 'delete';
    msg := 'ลบ' || tg_argv[0] || ' ของ ' || code;
  else
    select string_agg(k.key, ', ' order by k.key) into cols
      from jsonb_each(n) k
     where k.key <> 'updated_at' and k.value is distinct from (o -> k.key);
    if cols is null then
      return null;
    end if;
    if tg_table_name = 'leave_requests' and (o ->> 'status') is distinct from (n ->> 'status') then
      act := 'status';
      msg := 'เปลี่ยนสถานะ' || tg_argv[0] || ' ' || coalesce(n ->> 'request_no', '') || ' ของ ' || code
             || ' เป็น “' || case n ->> 'status'
                  when 'approved' then 'อนุมัติ'
                  when 'rejected' then 'ไม่อนุมัติ'
                  when 'cancelled' then 'ยกเลิก'
                  else 'รออนุมัติ' end || '”';
    else
      act := 'update';
      msg := 'แก้ไข' || tg_argv[0] || ' ของ ' || code || ' (' || cols || ')';
    end if;
  end if;

  who := coalesce(
    nullif((select auth.jwt()) ->> 'email', ''),
    (select u.email::text from auth.users u where u.id = actor),
    'unknown'
  );

  insert into public.admin_audit_logs (actor_id, actor_email, category, action, entity_id, detail)
  values (actor, left(who, 320), 'eservice', act, left(coalesce(r ->> 'id', emp::text), 80), left(msg, 500));
  return null;
end;
$$;

revoke all on function public.eservice_audit_change() from public, anon, authenticated;

do $$
declare
  t record;
begin
  for t in
    select * from (values
      ('employees', 'ข้อมูลพนักงาน'),
      ('leave_requests', 'ใบลา'),
      ('leave_balances', 'ยอดวันลา'),
      ('attendance_logs', 'บันทึกเวลา'),
      ('employee_profiles', 'ข้อมูลส่วนตัว'),
      ('employee_employment', 'ข้อมูลการจ้างงาน'),
      ('employee_position_history', 'ประวัติตำแหน่ง'),
      ('employee_payroll', 'ข้อมูลเงินเดือน'),
      ('employee_documents', 'เอกสารพนักงาน')
    ) as v (name, label)
  loop
    execute format('drop trigger if exists eservice_audit on public.%I', t.name);
    execute format('create trigger eservice_audit after insert or update or delete on public.%I for each row execute function public.eservice_audit_change(%L)', t.name, t.label);
  end loop;
end;
$$;

notify pgrst, 'reload schema';

-- --------------------------------------------------------------------------
-- After running — test on a STAGING project first
--   (test accounts as set up at the end of 019; also an HR account that is an
--   employee, HR-A, and one super admin)
--
--   Signed in as HR-A:
--    1. update own leave_balances / employee_payroll / attendance_logs
--       → 0 rows; insert an own row → row level security error.
--    2. the same on another employee → ok; audit log gets an 'eservice' entry
--       that names columns only.
--    3. rpc eservice_check_in() and eservice_update_my_profile(…) → still ok.
--    4. update employees set user_id = <own id> on another record
--       → CSG_LINK_LOCKED (or CSG_LINK_SELF on an unlinked one).
--   Signed in as the super admin:
--    5. change the linked account of an employee → CSG_LINK_LOCKED.
--   Viewer who is an employee:
--    6. upload a leave attachment and a personal document → ok;
--       upload to any other bucket except job-resumes → refused.
--   Manager change:
--    7. employee submits leave; HR changes their manager → approver_id is the
--       new manager; the old one gets CSG_NOT_FOUND on decide.
--    8. mark that manager inactive → approver_id null; HR can decide.
--   Leaver:
--    9. mark HR-A inactive → HR-A reads no employees / pay rows.
--   Dashboard:
--   10. delete a test user in Authentication → employees.user_id becomes null.
-- --------------------------------------------------------------------------
