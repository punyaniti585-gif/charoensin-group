-- ==========================================================================
-- 023 — E-Service: company car booking
--
-- DRAFT FOR REVIEW — NOT APPLIED, not yet in supabase/migrations/.
-- Needs 019, 020, 021, 022. Test on staging first. Safe to run twice.
--
-- Who may do what
--   every employee      see the cars and every booking; book; cancel their own
--                       booking before the pick-up time
--   hr / admin /        manage cars and photos; cancel any booking
--   super_admin
-- Bookings are written only through the functions below.
--
-- pickup_at / return_at are Thailand local time (no time zone).
-- ==========================================================================

create extension if not exists btree_gist with schema extensions;

create table if not exists public.vehicles (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique check (char_length(code) between 1 and 20),
  model      text not null check (char_length(model) between 1 and 80),
  plate      text not null check (char_length(plate) between 1 and 30),
  color      text check (char_length(color) <= 30),
  seats      int check (seats between 1 and 60),
  -- File name inside the private bucket "vehicle-photos"
  photo_path text check (char_length(photo_path) <= 200),
  is_active  boolean not null default true
);

create table if not exists public.vehicle_bookings (
  id                uuid primary key default gen_random_uuid(),
  vehicle_id        uuid not null references public.vehicles (id) on delete restrict,
  booked_by         uuid not null references public.employees (id) on delete cascade,
  -- Copies taken when booking: colleagues cannot read each other's employee rows
  booker_name       text not null,
  booker_phone      text,
  destination       text not null check (char_length(btrim(destination)) between 1 and 200),
  purpose           text not null check (char_length(btrim(purpose)) between 1 and 300),
  assigned_by       text check (char_length(assigned_by) <= 160),
  companions        text check (char_length(companions) <= 300),
  pickup_at         timestamp not null,
  return_at         timestamp not null,
  terms_accepted_at timestamptz not null default now(),
  status            text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (return_at > pickup_at),
  -- Two confirmed bookings of one car can never overlap, whoever writes them
  constraint vehicle_bookings_no_overlap exclude using gist (
    vehicle_id with =,
    tsrange(pickup_at, return_at) with &&
  ) where (status = 'confirmed')
);
create index if not exists vehicle_bookings_pickup_idx on public.vehicle_bookings (pickup_at);

drop trigger if exists vehicle_bookings_touch on public.vehicle_bookings;
create trigger vehicle_bookings_touch before update on public.vehicle_bookings
  for each row execute function public.touch_updated_at();

-- Sample cars: correct the plates, colours and seats in the Table editor.
-- They are matched by code, so running this file again keeps those edits.
insert into public.vehicles (code, model, plate, color, seats) values
  ('V1', 'กระบะ Toyota Vigo', 'ทะเบียนตัวอย่าง 1', null, 5),
  ('V2', 'รถไฟฟ้า Jaecoo',    'ทะเบียนตัวอย่าง 2', null, 5),
  ('V3', 'Honda City',         'ทะเบียนตัวอย่าง 3', 'ขาว', 5),
  ('V4', 'รถไฟฟ้า BYD',        'ทะเบียนตัวอย่าง 4', null, 5)
on conflict (code) do nothing;

-- --------------------------------------------------------------------------
-- Privileges and row level security
-- --------------------------------------------------------------------------
revoke all on public.vehicles, public.vehicle_bookings from public, anon, authenticated;
grant select on public.vehicle_bookings to authenticated;
grant select, insert, update on public.vehicles to authenticated;

alter table public.vehicles         enable row level security;
alter table public.vehicle_bookings enable row level security;

drop policy if exists "vehicles: member read" on public.vehicles;
create policy "vehicles: member read" on public.vehicles for select to authenticated
  using ((select public.is_eservice_member()));
drop policy if exists "vehicles: hr insert" on public.vehicles;
create policy "vehicles: hr insert" on public.vehicles for insert to authenticated
  with check ((select public.can_eservice_hr()));
drop policy if exists "vehicles: hr update" on public.vehicles;
create policy "vehicles: hr update" on public.vehicles for update to authenticated
  using ((select public.can_eservice_hr())) with check ((select public.can_eservice_hr()));

drop policy if exists "vehicle bookings: member read" on public.vehicle_bookings;
create policy "vehicle bookings: member read" on public.vehicle_bookings for select to authenticated
  using ((select public.is_eservice_member()));

-- --------------------------------------------------------------------------
-- Functions
-- --------------------------------------------------------------------------
create or replace function public.eservice_book_vehicle(
  p_vehicle_id uuid, p_pickup timestamp, p_return timestamp, p_destination text, p_purpose text,
  p_accept_terms boolean, p_assigned_by text default null, p_companions text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := public.current_employee_id();
  now_local timestamp := now() at time zone 'Asia/Bangkok';
  who text;
  phone text;
  new_id uuid;
begin
  if me is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_accept_terms is not true then
    raise exception 'CSG_TERMS' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.vehicles where id = p_vehicle_id and is_active) then
    raise exception 'CSG_BAD_VEHICLE' using errcode = 'P0001';
  end if;
  -- From now on, at most 180 days ahead, at most 14 days long
  if p_pickup is null or p_return is null or p_return <= p_pickup or p_pickup < now_local
     or p_pickup::date > now_local::date + 180 or p_return - p_pickup > interval '14 days' then
    raise exception 'CSG_BAD_TIME' using errcode = 'P0001';
  end if;
  if char_length(btrim(coalesce(p_destination, ''))) not between 1 and 200 then
    raise exception 'CSG_BAD_DESTINATION' using errcode = 'P0001';
  end if;
  if char_length(btrim(coalesce(p_purpose, ''))) not between 1 and 300 then
    raise exception 'CSG_BAD_PURPOSE' using errcode = 'P0001';
  end if;
  select e.full_name_th into who from public.employees e where e.id = me;
  select p.phone into phone from public.employee_profiles p where p.employee_id = me;
  begin
    insert into public.vehicle_bookings (vehicle_id, booked_by, booker_name, booker_phone, destination, purpose, assigned_by, companions, pickup_at, return_at)
    values (p_vehicle_id, me, who, phone, btrim(p_destination), btrim(p_purpose),
            nullif(btrim(coalesce(p_assigned_by, '')), ''), nullif(btrim(coalesce(p_companions, '')), ''), p_pickup, p_return)
    returning id into new_id;
  exception when exclusion_violation then
    raise exception 'CSG_VEHICLE_TAKEN' using errcode = 'P0001';
  end;
  return jsonb_build_object('id', new_id);
end;
$$;

-- Own booking: only before the pick-up time, so the record of who had the car
-- (traffic fines) cannot be removed afterwards. HR: any time.
create or replace function public.eservice_cancel_vehicle_booking(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.vehicle_bookings
     set status = 'cancelled'
   where id = p_id and status = 'confirmed'
     and (public.can_eservice_hr()
          or (booked_by = public.current_employee_id() and pickup_at > (now() at time zone 'Asia/Bangkok')));
  if not found then
    raise exception 'CSG_NOT_FOUND' using errcode = 'P0001';
  end if;
end;
$$;

revoke all on function
  public.eservice_book_vehicle(uuid, timestamp, timestamp, text, text, boolean, text, text),
  public.eservice_cancel_vehicle_booking(uuid)
  from public, anon, authenticated;
grant execute on function
  public.eservice_book_vehicle(uuid, timestamp, timestamp, text, text, boolean, text, text),
  public.eservice_cancel_vehicle_booking(uuid)
  to authenticated;

-- --------------------------------------------------------------------------
-- Audit log: a change to someone else's booking
-- --------------------------------------------------------------------------
create or replace function public.eservice_audit_vehicle_booking()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
begin
  if actor is null or new.booked_by = public.current_employee_id() then
    return null;
  end if;
  insert into public.admin_audit_logs (actor_id, actor_email, category, action, entity_id, detail)
  values (
    actor,
    left(coalesce(nullif((select auth.jwt()) ->> 'email', ''), 'unknown'), 320),
    'eservice', 'status', new.id::text,
    'เปลี่ยนสถานะการจองรถ วันที่ ' || to_char(new.pickup_at, 'YYYY-MM-DD HH24:MI') || ' เป็น ' || new.status);
  return null;
end;
$$;
revoke all on function public.eservice_audit_vehicle_booking() from public, anon, authenticated;

drop trigger if exists vehicle_bookings_audit on public.vehicle_bookings;
create trigger vehicle_bookings_audit after update on public.vehicle_bookings
  for each row execute function public.eservice_audit_vehicle_booking();

-- --------------------------------------------------------------------------
-- Storage: car photos. Private; employees see them, HR adds and replaces them.
-- --------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vehicle-photos', 'vehicle-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "vehicle photos: member read" on storage.objects;
create policy "vehicle photos: member read" on storage.objects for select to authenticated
  using (bucket_id = 'vehicle-photos' and (select public.is_eservice_member()));
drop policy if exists "vehicle photos: hr upload" on storage.objects;
create policy "vehicle photos: hr upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'vehicle-photos' and (select public.can_eservice_hr()));
drop policy if exists "vehicle photos: hr replace" on storage.objects;
create policy "vehicle photos: hr replace" on storage.objects for update to authenticated
  using (bucket_id = 'vehicle-photos' and (select public.can_eservice_hr()))
  with check (bucket_id = 'vehicle-photos' and (select public.can_eservice_hr()));

notify pgrst, 'reload schema';

-- ==========================================================================
-- Test after running (on staging; sign in as each kind of account)
--  1. Four sample cars are listed: select code, model, plate from public.vehicles;
--  2. Employee A books V1 tomorrow 09:00 to the day after 17:00: saved.
--  3. Employee B books V1 inside that range: refused. V2 at the same time: accepted.
--     V1 from the exact return time of A: accepted.
--  4. Without all four conditions ticked, the button stays disabled; calling the
--     function with p_accept_terms = false answers CSG_TERMS.
--  5. A past pick-up, a return before the pick-up, or more than 14 days: refused.
--  6. B cannot cancel A's booking. A can, before the pick-up time, not after.
--  7. HR cancels B's booking: it works and the audit log gets one row.
--  8. HR uploads a photo to vehicle-photos and sets photo_path: employees see it.
--     An employee cannot upload there.
--  9. A signed-in account without an employee record cannot book.
-- ==========================================================================
