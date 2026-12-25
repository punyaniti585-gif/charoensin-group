-- ==========================================================================
-- 026 — E-Service: say in the audit log which kind of HR export was taken
--
-- APPLIED on Supabase by the owner (2026-12-25).
-- Needs 021, 024. Test on staging first. Safe to run twice.
--
-- The Dashboard offers three files: a summary per department, one line per
-- person with a random code, and the full file with names. The log line of 024
-- reads the same for all three; after 026 it names the kind.
--
-- One new function next to the one of 024 (same name, one more argument).
-- No table, policy or existing function is changed. The browser says which kind
-- it made: this is a record for honest use, not a lock. HR can read the names
-- on the page either way.
-- ==========================================================================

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
          'ส่งออกสรุปการเข้างาน เดือน ' || p_month || ' (' || greatest(coalesce(p_count, 0), 0) || ' คน) แบบ' || label);
end;
$$;

revoke all on function public.eservice_log_hr_export(text, int, text) from public, anon, authenticated;
grant execute on function public.eservice_log_hr_export(text, int, text) to authenticated;

notify pgrst, 'reload schema';

-- ==========================================================================
-- Test after running (on staging)
--  1. Signed in as an employee, manager or viewer: 42501, no line in the log.
--  2. HR, Dashboard → Export CSV, each of the three kinds: one line each in the
--     audit log, ending with the right kind.
--  3. p_kind = 'other' or null: CSG_BAD_EXPORT_KIND, no line in the log.
--  4. The two-argument function of 024 still answers.
-- ==========================================================================
