-- ==========================================================================
-- 024 — E-Service: import of card-scanner attendance, with history
--
-- APPLIED on Supabase by the owner (2026-12-23). Import is still OFF.
-- Needs 019, 020, 021. Test on staging first. Safe to run twice.
--
-- Only HR / admin / super_admin (can_eservice_hr()) can import or read the history.
-- Writing into attendance_logs is OFF until it is switched on, after a real file
-- from the scanner has been tried as a dry run:
--   update public.eservice_settings set value = '{"enabled": true}' where key = 'attendance_import';
--
-- Merge rule: a scan only fills what is EMPTY. A time already recorded (by the
-- employee on the web, or by HR) is never overwritten.
-- Nobody imports their own rows (021: HR cannot write their own records).
-- Running 021 again afterwards would replace the audit trigger: run 024 again too.
-- ==========================================================================

create table if not exists public.attendance_import_logs (
  id                uuid primary key default gen_random_uuid(),
  file_name         text not null check (char_length(file_name) between 1 and 200),
  imported_by       uuid references auth.users (id) on delete set null,
  imported_by_email text not null,
  dry_run           boolean not null,
  total_rows        int not null,
  ok_rows           int not null,
  skipped_rows      int not null,
  error_rows        int not null,
  date_from         date,
  date_to           date,
  -- The first 200 rows that were not taken: {"code", "date", "reason"}
  problems          jsonb not null default '[]'::jsonb,
  created_at        timestamptz not null default now()
);
create index if not exists attendance_import_logs_created_idx on public.attendance_import_logs (created_at desc);

-- Which import filled a row, so a bad file can be traced and undone
alter table public.attendance_logs
  add column if not exists import_id uuid references public.attendance_import_logs (id) on delete set null;

insert into public.eservice_settings (key, value)
values ('attendance_import', '{"enabled": false}')
on conflict (key) do nothing;

revoke all on public.attendance_import_logs from public, anon, authenticated;
grant select on public.attendance_import_logs to authenticated;
alter table public.attendance_import_logs enable row level security;
drop policy if exists "import logs: hr read" on public.attendance_import_logs;
create policy "import logs: hr read" on public.attendance_import_logs for select to authenticated
  using ((select public.can_eservice_hr()));

-- An import writes one summary line in the audit log, not one per attendance row
drop trigger if exists eservice_audit on public.attendance_logs;
create trigger eservice_audit after insert or update or delete on public.attendance_logs
  for each row when (coalesce(current_setting('eservice.import', true), '') <> 'on')
  execute function public.eservice_audit_change('บันทึกเวลา');

-- p_rows: [{"employee_code": "CSG-001", "date": "2026-12-01", "in": "08:55", "out": "17:40"}]
-- one item per person and day, times in Thailand local time, "out" may be null.
create or replace function public.eservice_import_attendance(p_file_name text, p_rows jsonb, p_dry_run boolean default true)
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
  if not dry and not coalesce((select (s.value ->> 'enabled')::boolean from public.eservice_settings s where s.key = 'attendance_import'), false) then
    raise exception 'CSG_IMPORT_OFF' using errcode = 'P0001';
  end if;

  select s.value into cfg from public.eservice_settings s where s.key = 'attendance';
  starts := coalesce((cfg ->> 'work_start')::time, time '09:00');
  grace  := coalesce((cfg ->> 'late_after_minutes')::int, 0);

  -- The history row comes first: attendance rows point to it
  insert into public.attendance_import_logs (id, file_name, imported_by, imported_by_email, dry_run, total_rows, ok_rows, skipped_rows, error_rows)
  values (log_id, btrim(p_file_name), actor, left(who, 320), dry, jsonb_array_length(p_rows), 0, 0, 0);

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
      select * into emp from public.employees e where e.employee_code = code;
      if not found then reason := 'not_found';
      elsif not emp.is_active then reason := 'inactive';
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
               || ' (สำเร็จ ' || n_ok || ' ข้าม ' || n_skip || ' ผิดพลาด ' || n_err || ')', 500));

  return jsonb_build_object('id', log_id, 'dry_run', dry, 'ok', n_ok, 'skipped', n_skip, 'errors', n_err, 'problems', bad);
end;
$$;

-- The monthly summary leaves the system as a file: record who took it
create or replace function public.eservice_log_hr_export(p_month text, p_count int)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.can_eservice_hr() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce(p_month, '') !~ '^[0-9]{4}-[0-9]{2}$' then
    raise exception 'CSG_BAD_DATES' using errcode = 'P0001';
  end if;
  insert into public.admin_audit_logs (actor_id, actor_email, category, action, entity_id, detail)
  values ((select auth.uid()), left(coalesce(nullif((select auth.jwt()) ->> 'email', ''), 'unknown'), 320),
          'eservice', 'export', p_month,
          'ส่งออกสรุปการเข้างาน เดือน ' || p_month || ' (' || greatest(coalesce(p_count, 0), 0) || ' คน)');
end;
$$;

revoke all on function public.eservice_import_attendance(text, jsonb, boolean), public.eservice_log_hr_export(text, int)
  from public, anon, authenticated;
grant execute on function public.eservice_import_attendance(text, jsonb, boolean), public.eservice_log_hr_export(text, int)
  to authenticated;

notify pgrst, 'reload schema';

-- ==========================================================================
-- Test after running (on staging)
--  1. Signed in as an employee or manager: both functions answer 42501, and
--     attendance_import_logs returns no rows.
--  2. HR, dry run with a good row, an unknown code, a bad date, a repeated row:
--     counts are 1 ok and 3 errors; attendance_logs is unchanged; one history row.
--  3. HR, p_dry_run = false while the switch is off: CSG_IMPORT_OFF.
--  4. Switch on. Import a day with no row: it appears with present / late.
--  5. Import over a row the employee checked in on the web: the check-in stays,
--     only an empty check-out is filled. Importing again: skipped.
--  6. A row for the importing HR officer's own code: refused (own_row).
--  7. The audit log has one line per import, and still one per manual HR edit.
--  8. Export CSV: the audit log gets an "export" line.
-- ==========================================================================
