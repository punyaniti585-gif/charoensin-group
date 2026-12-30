-- ==========================================================================
-- 031 — E-Service: match a scanner file by fingerprint code
--
-- APPLIED on Supabase by the owner (2026-12-30).
-- Needs 024, 029, 030. Test on staging first. Safe to run twice.
--
-- 024 compares the code in the file with employee_code. Some people have another
-- code in the scanner, and one person's scanner code may be someone else's
-- employee code: then the time would go to the wrong person without a word.
--
-- One new function next to the one of 024 (same name, two more arguments):
--   p_match    'scan'  scan_code, or employee_code for people without one
--              'code'  employee_code, as before
--   p_company  only people of this company; null = everyone
-- A code that stands for several active people is refused ("ambiguous"), never
-- guessed. Everything else is as in 024: HR / admin only, never one's own row, times
-- that are there are not overwritten, and nothing is written until the switch
-- attendance_import is on. THE SWITCH IS NOT TOUCHED.
--
-- Two columns on attendance_import_logs say how a file was matched. The function of
-- 024 stays for the website that is online now.
-- ==========================================================================

alter table public.attendance_import_logs add column if not exists matched_by   text check (matched_by in ('scan', 'code'));
alter table public.attendance_import_logs add column if not exists company_name text check (char_length(company_name) <= 160);

create or replace function public.eservice_import_attendance(p_file_name text, p_rows jsonb, p_dry_run boolean, p_match text, p_company uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me       uuid := public.current_employee_id();
  actor    uuid := (select auth.uid());
  who      text := coalesce(nullif((select auth.jwt()) ->> 'email', ''), 'unknown');
  today    date := (now() at time zone 'Asia/Bangkok')::date;
  cfg      jsonb;
  starts   time;
  grace    int;
  dry      boolean := coalesce(p_dry_run, true);
  log_id   uuid := gen_random_uuid();
  item     jsonb;
  code     text;
  emp      public.employees%rowtype;
  d        date;
  t_in     time;
  t_out    time;
  at_in    timestamptz;
  at_out   timestamptz;
  prev     public.attendance_logs%rowtype;
  had      boolean;
  new_in   timestamptz;
  new_out  timestamptz;
  st       text;
  reason   text;
  seen     text[] := '{}';
  bad      jsonb := '[]'::jsonb;
  n_ok     int := 0;
  n_skip   int := 0;
  n_err    int := 0;
  n_found  int;
  company  text;
  d_min    date;
  d_max    date;
begin
  if not public.can_eservice_hr() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 5000 then
    raise exception 'CSG_BAD_ROWS' using errcode = 'P0001';
  end if;
  if char_length(btrim(coalesce(p_file_name, ''))) not between 1 and 200 then
    raise exception 'CSG_BAD_FILE_NAME' using errcode = 'P0001';
  end if;
  if coalesce(p_match, '') not in ('scan', 'code') then
    raise exception 'CSG_BAD_MATCH' using errcode = 'P0001';
  end if;
  if p_company is not null then
    select c.name into company from public.eservice_companies c where c.id = p_company;
    if company is null then
      raise exception 'CSG_BAD_COMPANY' using errcode = 'P0001';
    end if;
  end if;
  if not dry and not coalesce((select (s.value ->> 'enabled')::boolean from public.eservice_settings s where s.key = 'attendance_import'), false) then
    raise exception 'CSG_IMPORT_OFF' using errcode = 'P0001';
  end if;

  select s.value into cfg from public.eservice_settings s where s.key = 'attendance';
  starts := coalesce((cfg ->> 'work_start')::time, time '09:00');
  grace  := coalesce((cfg ->> 'late_after_minutes')::int, 0);

  -- The history row comes first: attendance rows point to it
  insert into public.attendance_import_logs (id, file_name, imported_by, imported_by_email, dry_run, total_rows, ok_rows, skipped_rows, error_rows, matched_by, company_name)
  values (log_id, btrim(p_file_name), actor, left(who, 320), dry, jsonb_array_length(p_rows), 0, 0, 0, p_match, company);

  perform set_config('eservice.import', 'on', true);

  for item in select value from jsonb_array_elements(p_rows) loop
    reason := null;
    d := null;
    code := btrim(coalesce(item ->> 'employee_code', ''));
    begin
      d     := (item ->> 'date')::date;
      t_in  := nullif(item ->> 'in', '')::time;
      t_out := nullif(item ->> 'out', '')::time;
    exception when others then
      reason := 'bad_format';
    end;

    if reason is null then
      -- Active people this code stands for. More than one: nobody gets the time.
      select count(*) into n_found from public.employees e
       where e.is_active and (p_company is null or e.company_id = p_company)
         and upper(case when p_match = 'scan' then coalesce(e.scan_code, e.employee_code) else e.employee_code end) = upper(code);
      if n_found = 1 then
        select * into emp from public.employees e
         where e.is_active and (p_company is null or e.company_id = p_company)
           and upper(case when p_match = 'scan' then coalesce(e.scan_code, e.employee_code) else e.employee_code end) = upper(code);
      end if;
      if n_found > 1 then reason := 'ambiguous';
      elsif n_found = 0 then
        -- Say why: left the company, belongs to another one, or not known at all
        select case when bool_or(not e.is_active and (p_company is null or e.company_id = p_company)) then 'inactive'
                    when bool_or(e.is_active) then 'other_company'
                    else 'not_found' end
          into reason
          from public.employees e
         where upper(case when p_match = 'scan' then coalesce(e.scan_code, e.employee_code) else e.employee_code end) = upper(code);
      elsif emp.id = me then reason := 'own_row';
      elsif d is null or d > today or d < today - 400 then reason := 'bad_date';
      elsif t_in is null then reason := 'missing_in';
      elsif t_out is not null and t_out < t_in then reason := 'out_before_in';
      elsif (emp.id::text || d::text) = any (seen) then reason := 'duplicate';
      end if;
    end if;

    if reason is null then
      seen := seen || (emp.id::text || d::text);
      at_in  := (d + t_in) at time zone 'Asia/Bangkok';
      at_out := case when t_out is null then null else (d + t_out) at time zone 'Asia/Bangkok' end;
      select * into prev from public.attendance_logs a where a.employee_id = emp.id and a.work_date = d for update;
      had := found;
      new_in  := case when had then coalesce(prev.check_in_at, at_in) else at_in end;
      new_out := case when had then coalesce(prev.check_out_at, at_out) else at_out end;
      if new_out is not null and new_out < new_in then
        reason := 'out_before_in';
      elsif had and prev.check_in_at is not distinct from new_in and prev.check_out_at is not distinct from new_out then
        reason := 'nothing_to_fill';
      else
        -- Keep WFH / leave already on a row that had a check-in; otherwise judge the scan
        st := case
                when had and prev.check_in_at is not null then prev.traffic_status
                when had and prev.traffic_status = 'wfh' then 'wfh'
                when t_in > starts + make_interval(mins => grace) then 'late'
                else 'present'
              end;
        if not dry then
          if had then
            update public.attendance_logs set check_in_at = new_in, check_out_at = new_out, traffic_status = st, import_id = log_id where id = prev.id;
          else
            insert into public.attendance_logs (employee_id, work_date, check_in_at, check_out_at, traffic_status, import_id)
            values (emp.id, d, new_in, new_out, st, log_id);
          end if;
        end if;
      end if;
    end if;

    if reason is null then
      n_ok := n_ok + 1;
      d_min := least(coalesce(d_min, d), d);
      d_max := greatest(coalesce(d_max, d), d);
    else
      if reason = 'nothing_to_fill' then n_skip := n_skip + 1; else n_err := n_err + 1; end if;
      if jsonb_array_length(bad) < 200 then
        bad := bad || jsonb_build_object('code', left(code, 30), 'date', left(item ->> 'date', 20), 'reason', reason);
      end if;
    end if;
  end loop;

  perform set_config('eservice.import', 'off', true);

  update public.attendance_import_logs l
     set ok_rows = n_ok, skipped_rows = n_skip, error_rows = n_err, date_from = d_min, date_to = d_max, problems = bad
   where l.id = log_id;

  insert into public.admin_audit_logs (actor_id, actor_email, category, action, entity_id, detail)
  values (actor, left(who, 320), 'eservice', 'create', log_id::text,
          left(case when dry then 'ทดลองนำเข้า' else 'นำเข้า' end || 'เวลาสแกนบัตร ' || btrim(p_file_name)
               || ' จับคู่ด้วย' || case when p_match = 'scan' then 'รหัสสแกนนิ้ว' else 'รหัสพนักงาน' end || coalesce(' ของ “' || company || '”', '')
               || ' (สำเร็จ ' || n_ok || ' ข้าม ' || n_skip || ' ผิดพลาด ' || n_err || ')', 500));

  return jsonb_build_object('id', log_id, 'dry_run', dry, 'ok', n_ok, 'skipped', n_skip, 'errors', n_err, 'problems', bad);
end;
$$;

revoke all on function public.eservice_import_attendance(text, jsonb, boolean, text, uuid) from public, anon, authenticated;
grant execute on function public.eservice_import_attendance(text, jsonb, boolean, text, uuid) to authenticated;

notify pgrst, 'reload schema';

-- ==========================================================================
-- Test after running (on staging, the switch still off)
--  1. A has scan_code 990011, B has none and employee_code 330388. A trial with
--     'scan' takes both codes; 'code' takes only 330388 and A's own employee_code.
--  2. Give C the scan_code 330388: with 'scan' the rows of 330388 are "ambiguous".
--  3. B and C in different companies: with p_company set, each file goes to its own.
--     Someone of another company: "other_company".
--  4. The history row has matched_by and company_name; the audit log names both.
--  5. p_match = 'x': CSG_BAD_MATCH. Employee, manager, viewer: 42501.
--  6. attendance_logs is unchanged after all of this.
-- ==========================================================================
