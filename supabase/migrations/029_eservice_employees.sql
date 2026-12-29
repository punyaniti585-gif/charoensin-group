-- ==========================================================================
-- 029 — E-Service: HR manages employee records on the website
--
-- APPLIED on Supabase by the owner (2026-12-29).
-- Needs 009, 019, 021. Test on staging first. Safe to run twice.
--
-- HR could already add and change employees in the database (019), never their own
-- row (021), and each change is in the audit log (021). This file makes the
-- records fit the real ones, and tightens two things.
--
-- What changes on public.employees
--   1. Two optional columns: scan_code (fingerprint scanner; empty = the same as
--      employee_code) and card_no (employee card, 'P610056').
--   2. Two people may have the same e-mail: some use the address of their
--      department. employee_code stays unique, now in upper and lower case alike.
--      Any form is fine: 330388 or PGL-330388.
--   3. Nobody deletes an employee through the API any more: leave, attendance and
--      documents would go with the row. is_active = false instead. The SQL editor
--      still can.
--   4. Only admin / super_admin link a login to an employee (021 let HR do it).
--
-- eservice_link_account(employee) links by e-mail, for admin / super_admin. It
-- refuses an e-mail that several active employees share: with one login for
-- several people, each would see the leave and pay of the other.
-- A linked login still cannot be changed or taken away here (021).
--
-- Running 019 again would bring the delete right back, and 021 the old guard: run
-- 029 again after them.
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. Columns
-- --------------------------------------------------------------------------
alter table public.employees add column if not exists scan_code text;
alter table public.employees add column if not exists card_no   text;

alter table public.employees drop constraint if exists employees_scan_code_check;
alter table public.employees add constraint employees_scan_code_check
  check (scan_code is null or scan_code ~ '^\S{1,30}$');
alter table public.employees drop constraint if exists employees_card_no_check;
alter table public.employees add constraint employees_card_no_check
  check (card_no is null or card_no ~ '^\S{1,30}$');

comment on column public.employees.scan_code is
  'Code in the fingerprint scanner. Null = the same as employee_code. Not unique: two companies may use the same numbers.';
comment on column public.employees.card_no is
  'Number on the employee card, as in the old system (P610056).';

-- --------------------------------------------------------------------------
-- 2. E-mail may repeat, the code may not
-- --------------------------------------------------------------------------
alter table public.employees drop constraint if exists employees_email_key;
create index if not exists employees_email_idx on public.employees (email);
create unique index if not exists employees_code_upper_key on public.employees (upper(employee_code));

-- --------------------------------------------------------------------------
-- 3. No deleting through the API
-- --------------------------------------------------------------------------
drop policy if exists "eservice: hr delete" on public.employees;
revoke delete on public.employees from authenticated;

-- --------------------------------------------------------------------------
-- 4. Linking a login: the guard of 021, plus "admin only"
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
  if not public.is_admin() then
    raise exception 'CSG_LINK_ADMIN: only an administrator links an account' using errcode = '42501';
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

create or replace function public.eservice_link_account(p_employee uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  emp public.employees;
  account uuid;
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into emp from public.employees where id = p_employee for update;
  if not found then
    raise exception 'CSG_LINK_NOT_FOUND' using errcode = 'P0001';
  end if;
  if not emp.is_active then
    raise exception 'CSG_LINK_INACTIVE' using errcode = 'P0001';
  end if;
  if emp.user_id is not null then
    raise exception 'CSG_LINK_LOCKED' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.employees e where e.email = emp.email and e.id <> emp.id and e.is_active) then
    raise exception 'CSG_LINK_SHARED_EMAIL' using errcode = 'P0001';
  end if;

  -- Only an account whose e-mail has been confirmed: nobody gets a record by
  -- signing up with someone else's address
  select u.id into account from auth.users u
   where lower(u.email) = emp.email and u.email_confirmed_at is not null and u.deleted_at is null
   limit 1;
  if account is null then
    raise exception 'CSG_LINK_NO_ACCOUNT' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.employees e where e.user_id = account) then
    raise exception 'CSG_LINK_TAKEN' using errcode = 'P0001';
  end if;

  -- The guard above checks the rest; the audit trigger of 021 writes the log line
  update public.employees set user_id = account where id = emp.id;
end;
$$;

revoke all on function public.eservice_link_account(uuid) from public, anon, authenticated;
grant execute on function public.eservice_link_account(uuid) to authenticated;

notify pgrst, 'reload schema';

-- ==========================================================================
-- Test after running (on staging; sign in as each kind of account)
--  1. HR adds an employee with the code 330388, a scan code and a card number: saved,
--     and the audit log gets a line. The same code again: refused (23505).
--  2. HR adds a second person with the same e-mail: saved.
--  3. HR changes their OWN row: 0 rows changed (021).
--  4. HR or admin deletes an employee through the API: refused.
--  5. HR calls eservice_link_account, or sends a user_id: 42501.
--  6. Admin links someone whose account exists in Authentication: user_id is filled
--     and that person can open /eservice. Without an account: CSG_LINK_NO_ACCOUNT.
--     With a shared e-mail: CSG_LINK_SHARED_EMAIL. Their own record: CSG_LINK_SELF.
--  7. HR sets is_active = false: that person is out of /eservice at their next page.
--  8. Employee, manager, viewer: cannot insert or update employees.
-- ==========================================================================
