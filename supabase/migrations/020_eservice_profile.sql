-- ==========================================================================
-- 020 — E-Service employee profile: personal data, employment, payroll,
--       documents
-- ==========================================================================
-- DRAFT — NOT APPLIED. Review first, then run AFTER 001–019, once, in the
-- Supabase SQL editor (the whole file). Safe to run again: every statement is
-- "if not exists" / "or replace" / "drop … if exists" / "on conflict".
-- Try it on a STAGING project first; the test steps are at the end.
--
-- This file only ADDS things. It does not change any table, policy or
-- function of 001–019 (the RPC below writes employees.full_name_en, nothing
-- else there).
--
-- Why separate tables, not new columns on employees
--   019 lets a manager read the WHOLE employees row of each direct report.
--   An ID number, a bank account or a salary stored there would be visible to
--   that manager. Everything sensitive lives in tables of its own.
--
-- Who reads what
--   employee_profiles, employee_employment, employee_position_history,
--   employee_payroll       the owner, and E-Service HR
--                          (can_eservice_hr() = admin, super_admin, hr).
--                          Managers: no access.
--   documents 'personal'   the owner only — not even HR
--   documents 'work'       the owner and E-Service HR
--
-- Who writes what
--   HR          the four employee_* tables, and 'work' folders / files
--   employee    only through eservice_update_my_profile(): English name,
--               marital status, phone, address. Plus their own 'personal'
--               folders / files.
--
-- PDPA
--   ethnicity, health_conditions and allergies are sensitive personal data
--   (section 26). The columns exist but a constraint keeps them empty, for HR
--   too, until HR / legal confirm the consent process. To start collecting:
--     alter table public.employee_profiles
--       drop constraint employee_profiles_sensitive_not_collected;
--
-- Not included: audit-log triggers for these tables (decide whether the
-- payroll table should be logged; a log that stores salaries is itself
-- sensitive).
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. Tables
-- --------------------------------------------------------------------------
create table if not exists public.employee_profiles (
  employee_id       uuid primary key references public.employees (id) on delete cascade,
  gender            text check (gender in ('male', 'female', 'other')),
  birth_date        date check (birth_date > date '1900-01-01'),
  national_id       text check (national_id ~ '^[0-9]{13}$'),
  tax_id            text check (tax_id ~ '^[0-9]{13}$'),
  nationality       text check (char_length(nationality) <= 60),
  marital_status    text check (marital_status in ('single', 'married', 'divorced', 'widowed')),
  phone             text check (phone ~ '^[0-9+() \-]{6,30}$'),
  address           text check (char_length(address) <= 500),
  province          text check (char_length(province) <= 80),
  ethnicity         text check (char_length(ethnicity) <= 60),
  health_conditions text check (char_length(health_conditions) <= 500),
  allergies         text check (char_length(allergies) <= 500),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint employee_profiles_sensitive_not_collected
    check (ethnicity is null and health_conditions is null and allergies is null)
);

create table if not exists public.employee_employment (
  employee_id     uuid primary key references public.employees (id) on delete cascade,
  affiliation     text check (char_length(affiliation) <= 120),     -- company / head office
  employment_type text check (employment_type in ('permanent', 'probation', 'contract', 'intern')),
  work_location   text check (char_length(work_location) <= 120),
  work_shift      text check (char_length(work_shift) <= 80),
  work_mode       text check (work_mode in ('onsite', 'hybrid', 'wfh')),
  updated_at      timestamptz not null default now()
);

create table if not exists public.employee_position_history (
  id             uuid primary key default gen_random_uuid(),
  employee_id    uuid not null references public.employees (id) on delete cascade,
  effective_date date not null,
  position       text not null check (char_length(position) between 1 and 120),
  note           text check (char_length(note) <= 300),
  created_at     timestamptz not null default now()
);
create index if not exists employee_position_history_idx
  on public.employee_position_history (employee_id, effective_date desc);

create table if not exists public.employee_payroll (
  employee_id          uuid primary key references public.employees (id) on delete cascade,
  base_salary          numeric(12, 2) check (base_salary >= 0),
  position_allowance   numeric(12, 2) check (position_allowance >= 0),
  pay_frequency        text check (char_length(pay_frequency) <= 80),
  effective_date       date,
  bank_name            text check (char_length(bank_name) <= 80),
  bank_account_name    text check (char_length(bank_account_name) <= 160),
  bank_account_no      text check (bank_account_no ~ '^[0-9 \-]{6,30}$'),
  tax_note             text check (char_length(tax_note) <= 500),
  provident_fund_note  text check (char_length(provident_fund_note) <= 500),
  social_security_note text check (char_length(social_security_note) <= 500),
  hospital             text check (char_length(hospital) <= 160),
  updated_at           timestamptz not null default now()
);

create table if not exists public.document_folders (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  section     text not null check (section in ('personal', 'work')),
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  color       smallint not null default 0 check (color between 0 and 6),
  created_at  timestamptz not null default now(),
  unique (employee_id, section, name),
  unique (id, employee_id, section)
);

-- The composite key keeps a file in the same section as its folder, so a
-- personal file can never be listed under 'work'.
create table if not exists public.employee_documents (
  id          uuid primary key default gen_random_uuid(),
  folder_id   uuid not null,
  employee_id uuid not null,
  section     text not null,
  file_path   text not null unique,
  file_name   text not null check (char_length(file_name) between 1 and 200),
  uploaded_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  foreign key (folder_id, employee_id, section)
    references public.document_folders (id, employee_id, section) on delete cascade,
  check (file_path ~ ('^' || employee_id::text || '/' || section || '/[0-9a-f\-]{36}\.(pdf|jpg|jpeg|png)$'))
);
create index if not exists employee_documents_folder_idx on public.employee_documents (folder_id);

drop trigger if exists employee_profiles_touch on public.employee_profiles;
create trigger employee_profiles_touch before update on public.employee_profiles
  for each row execute function public.touch_updated_at();
drop trigger if exists employee_employment_touch on public.employee_employment;
create trigger employee_employment_touch before update on public.employee_employment
  for each row execute function public.touch_updated_at();
drop trigger if exists employee_payroll_touch on public.employee_payroll;
create trigger employee_payroll_touch before update on public.employee_payroll
  for each row execute function public.touch_updated_at();

-- --------------------------------------------------------------------------
-- 2. What an employee may do without HR
-- --------------------------------------------------------------------------
-- The four editable fields, and only those. An empty string clears a field.
create or replace function public.eservice_update_my_profile(
  p_full_name_en   text,
  p_marital_status text,
  p_phone          text,
  p_address        text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me      uuid := public.current_employee_id();
  name_en text := nullif(btrim(coalesce(p_full_name_en, '')), '');
  marital text := nullif(btrim(coalesce(p_marital_status, '')), '');
  tel     text := nullif(btrim(coalesce(p_phone, '')), '');
  addr    text := nullif(btrim(coalesce(p_address, '')), '');
begin
  if me is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if char_length(name_en) > 160 then
    raise exception 'CSG_BAD_NAME: the English name is too long' using errcode = 'P0001';
  end if;
  if marital is not null and marital not in ('single', 'married', 'divorced', 'widowed') then
    raise exception 'CSG_BAD_MARITAL_STATUS: unknown marital status' using errcode = 'P0001';
  end if;
  if tel is not null and tel !~ '^[0-9+() \-]{6,30}$' then
    raise exception 'CSG_BAD_PHONE: phone number' using errcode = 'P0001';
  end if;
  if char_length(addr) > 500 then
    raise exception 'CSG_BAD_ADDRESS: the address is too long' using errcode = 'P0001';
  end if;

  update public.employees set full_name_en = name_en
  where id = me and full_name_en is distinct from name_en;

  insert into public.employee_profiles (employee_id, marital_status, phone, address)
  values (me, marital, tel, addr)
  on conflict (employee_id) do update
    set marital_status = excluded.marital_status,
        phone = excluded.phone,
        address = excluded.address;
end;
$$;

-- The caller's manager's name, and nothing else of that row
create or replace function public.eservice_my_manager()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.full_name_th
  from public.employees e
  join public.employees m on m.id = e.manager_id
  where e.id = public.current_employee_id();
$$;

revoke all on function
  public.eservice_update_my_profile(text, text, text, text), public.eservice_my_manager()
  from public, anon, authenticated;
grant execute on function
  public.eservice_update_my_profile(text, text, text, text), public.eservice_my_manager()
  to authenticated;

-- --------------------------------------------------------------------------
-- 3. Privileges and row level security
-- --------------------------------------------------------------------------
revoke all on public.employee_profiles, public.employee_employment,
              public.employee_position_history, public.employee_payroll,
              public.document_folders, public.employee_documents
  from public, anon, authenticated;

grant select, insert, update, delete
  on public.employee_profiles, public.employee_employment,
     public.employee_position_history, public.employee_payroll,
     public.document_folders, public.employee_documents
  to authenticated;

alter table public.employee_profiles         enable row level security;
alter table public.employee_employment       enable row level security;
alter table public.employee_position_history enable row level security;
alter table public.employee_payroll          enable row level security;
alter table public.document_folders          enable row level security;
alter table public.employee_documents        enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['employee_profiles', 'employee_employment',
                           'employee_position_history', 'employee_payroll'] loop
    execute format('drop policy if exists "profile: read own or hr" on public.%I', t);
    execute format('create policy "profile: read own or hr" on public.%I for select to authenticated using (employee_id = (select public.current_employee_id()) or (select public.can_eservice_hr()))', t);

    execute format('drop policy if exists "profile: hr insert" on public.%I', t);
    execute format('create policy "profile: hr insert" on public.%I for insert to authenticated with check ((select public.can_eservice_hr()))', t);

    execute format('drop policy if exists "profile: hr update" on public.%I', t);
    execute format('create policy "profile: hr update" on public.%I for update to authenticated using ((select public.can_eservice_hr())) with check ((select public.can_eservice_hr()))', t);

    execute format('drop policy if exists "profile: hr delete" on public.%I', t);
    execute format('create policy "profile: hr delete" on public.%I for delete to authenticated using ((select public.can_eservice_hr()))', t);
  end loop;

  -- personal = the owner alone; work = the owner reads, HR reads and writes
  foreach t in array array['document_folders', 'employee_documents'] loop
    execute format('drop policy if exists "documents: read" on public.%I', t);
    execute format('create policy "documents: read" on public.%I for select to authenticated using (employee_id = (select public.current_employee_id()) or (section = ''work'' and (select public.can_eservice_hr())))', t);

    execute format('drop policy if exists "documents: insert" on public.%I', t);
    execute format('create policy "documents: insert" on public.%I for insert to authenticated with check ((section = ''personal'' and employee_id = (select public.current_employee_id())) or (section = ''work'' and (select public.can_eservice_hr())))', t);

    execute format('drop policy if exists "documents: update" on public.%I', t);
    execute format('create policy "documents: update" on public.%I for update to authenticated using ((section = ''personal'' and employee_id = (select public.current_employee_id())) or (section = ''work'' and (select public.can_eservice_hr()))) with check ((section = ''personal'' and employee_id = (select public.current_employee_id())) or (section = ''work'' and (select public.can_eservice_hr())))', t);

    execute format('drop policy if exists "documents: delete" on public.%I', t);
    execute format('create policy "documents: delete" on public.%I for delete to authenticated using ((section = ''personal'' and employee_id = (select public.current_employee_id())) or (section = ''work'' and (select public.can_eservice_hr())))', t);
  end loop;
end;
$$;

-- --------------------------------------------------------------------------
-- 4. Storage: private bucket, "<employee id>/<personal|work>/<uuid>.<ext>"
-- --------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('employee-documents', 'employee-documents', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "employee files: read" on storage.objects;
create policy "employee files: read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'employee-documents'
    and (
      (storage.foldername(name))[1] = (select public.current_employee_id())::text
      or ((storage.foldername(name))[2] = 'work' and (select public.can_eservice_hr()))
    )
  );

drop policy if exists "employee files: upload" on storage.objects;
create policy "employee files: upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'employee-documents'
    and name ~ '^[0-9a-f\-]{36}/(personal|work)/[0-9a-f\-]{36}\.(pdf|jpg|jpeg|png)$'
    and (
      ((storage.foldername(name))[2] = 'personal'
        and (storage.foldername(name))[1] = (select public.current_employee_id())::text)
      or ((storage.foldername(name))[2] = 'work' and (select public.can_eservice_hr()))
    )
  );

drop policy if exists "employee files: delete" on storage.objects;
create policy "employee files: delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'employee-documents'
    and (
      ((storage.foldername(name))[2] = 'personal'
        and (storage.foldername(name))[1] = (select public.current_employee_id())::text)
      or ((storage.foldername(name))[2] = 'work' and (select public.can_eservice_hr()))
    )
  );

notify pgrst, 'reload schema';

-- --------------------------------------------------------------------------
-- After running — test on a STAGING project first
--   (test accounts as set up at the end of 019)
--
--   EMPLOYEE
--    1. rpc eservice_update_my_profile('Test Staff','single','081-000-0000','x')
--       → ok; employee_profiles shows one row, their own.
--    2. insert / update on employee_profiles or employee_payroll directly
--       → row level security error (update: 0 rows).
--    3. rpc eservice_my_manager() → the manager's name.
--    4. insert a 'personal' folder for self → ok; a 'work' folder → error.
--   MANAGER of that employee
--    5. select from employee_profiles, employee_employment,
--       employee_payroll → never the report's row.
--   HR
--    6. select / insert / update the four employee_* tables → allowed.
--    7. update employee_profiles set allergies = 'x' → check violation.
--    8. select from document_folders → 'work' folders only for other people.
--   VIEWER / CONTENT / ASSISTANT with no employees row
--    9. every table above returns no rows; both functions give nothing or
--       "not allowed".
--   Not signed in
--   10. permission denied everywhere.
-- ==========================================================================
