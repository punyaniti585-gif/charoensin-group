-- ==========================================================================
-- 022 — E-Service: helpdesk and meeting room booking
--
-- DRAFT FOR REVIEW — NOT APPLIED, not yet in supabase/migrations/.
-- Needs 019, 020, 021. Test on staging first. Safe to run twice.
--
-- Who may do what
--   employee / manager  send a helpdesk request and see their own; see every
--                       room booking; book a room; cancel their own booking
--   hr                  as above, and manage rooms and cancel any booking
--   admin / super_admin as hr, and see and handle every helpdesk request
-- Tables are written only through the functions below.
-- ==========================================================================

create extension if not exists btree_gist with schema extensions;

-- Who handles the helpdesk (and someone marked as left does not)
create or replace function public.can_eservice_helpdesk()
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.can_eservice_hr()
     and coalesce(public.current_app_role() in ('admin', 'super_admin'), false);
$$;

-- --------------------------------------------------------------------------
-- Tables
-- --------------------------------------------------------------------------
create table if not exists public.helpdesk_tickets (
  id              uuid primary key default gen_random_uuid(),
  ticket_no       text not null unique,
  requester_id    uuid not null references public.employees (id) on delete cascade,
  on_behalf_of    text check (char_length(on_behalf_of) <= 160),
  category        text not null check (category in ('it_repair', 'software', 'access', 'other')),
  details         text not null check (char_length(btrim(details)) between 1 and 2000),
  attachment_path text check (char_length(attachment_path) <= 200),
  status          text not null default 'new' check (status in ('new', 'in_progress', 'resolved', 'cancelled')),
  response_note   text check (char_length(response_note) <= 1000),
  handled_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists helpdesk_tickets_requester_idx on public.helpdesk_tickets (requester_id, created_at desc);
create index if not exists helpdesk_tickets_status_idx on public.helpdesk_tickets (status, created_at desc);

create table if not exists public.meeting_rooms (
  id        uuid primary key default gen_random_uuid(),
  code      text not null unique check (char_length(code) between 1 and 20),
  name      text not null check (char_length(name) between 1 and 80),
  location  text check (char_length(location) <= 120),
  capacity  int not null check (capacity between 1 and 1000),
  is_active boolean not null default true
);
-- Sample rooms: rename them and set the real capacity in the Table editor.
-- "do nothing" keeps those edits when this file is run again.
insert into public.meeting_rooms (code, name, capacity) values
  ('A', 'ห้องประชุม A', 6),
  ('B', 'ห้องประชุม B', 12),
  ('C', 'ห้องประชุม C', 20)
on conflict (code) do nothing;

create table if not exists public.room_bookings (
  id           uuid primary key default gen_random_uuid(),
  room_id      uuid not null references public.meeting_rooms (id) on delete restrict,
  booked_by    uuid not null references public.employees (id) on delete cascade,
  -- Copies taken when booking: colleagues cannot read each other's employee rows
  booker_name  text not null,
  booker_phone text,
  title        text not null check (char_length(btrim(title)) between 1 and 120),
  booking_date date not null,
  start_time   time not null,
  end_time     time not null,
  attendees    int check (attendees between 1 and 1000),
  note         text check (char_length(note) <= 500),
  status       text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (end_time > start_time),
  -- Two confirmed bookings of one room can never overlap, whoever writes them
  constraint room_bookings_no_overlap exclude using gist (
    room_id with =,
    tsrange(booking_date + start_time, booking_date + end_time) with &&
  ) where (status = 'confirmed')
);
create index if not exists room_bookings_date_idx on public.room_bookings (booking_date, start_time);

drop trigger if exists helpdesk_tickets_touch on public.helpdesk_tickets;
create trigger helpdesk_tickets_touch before update on public.helpdesk_tickets
  for each row execute function public.touch_updated_at();
drop trigger if exists room_bookings_touch on public.room_bookings;
create trigger room_bookings_touch before update on public.room_bookings
  for each row execute function public.touch_updated_at();

-- --------------------------------------------------------------------------
-- Privileges and row level security
-- --------------------------------------------------------------------------
revoke all on public.helpdesk_tickets, public.meeting_rooms, public.room_bookings from public, anon, authenticated;
grant select on public.helpdesk_tickets, public.room_bookings to authenticated;
grant select, insert, update on public.meeting_rooms to authenticated;

alter table public.helpdesk_tickets enable row level security;
alter table public.meeting_rooms    enable row level security;
alter table public.room_bookings    enable row level security;

drop policy if exists "helpdesk: read own or handler" on public.helpdesk_tickets;
create policy "helpdesk: read own or handler" on public.helpdesk_tickets for select to authenticated
  using (requester_id = (select public.current_employee_id()) or (select public.can_eservice_helpdesk()));

drop policy if exists "rooms: member read" on public.meeting_rooms;
create policy "rooms: member read" on public.meeting_rooms for select to authenticated
  using ((select public.is_eservice_member()));
drop policy if exists "rooms: hr insert" on public.meeting_rooms;
create policy "rooms: hr insert" on public.meeting_rooms for insert to authenticated
  with check ((select public.can_eservice_hr()));
drop policy if exists "rooms: hr update" on public.meeting_rooms;
create policy "rooms: hr update" on public.meeting_rooms for update to authenticated
  using ((select public.can_eservice_hr())) with check ((select public.can_eservice_hr()));

drop policy if exists "bookings: member read" on public.room_bookings;
create policy "bookings: member read" on public.room_bookings for select to authenticated
  using ((select public.is_eservice_member()));

-- --------------------------------------------------------------------------
-- Functions
-- --------------------------------------------------------------------------
create or replace function public.eservice_open_ticket(
  p_category text, p_details text, p_on_behalf_of text default null, p_attachment_path text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := public.current_employee_id();
  attachment text := nullif(btrim(coalesce(p_attachment_path, '')), '');
  ref_no text := public.new_ticket_no('HD');
begin
  if me is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_category is null or p_category not in ('it_repair', 'software', 'access', 'other') then
    raise exception 'CSG_BAD_CATEGORY' using errcode = 'P0001';
  end if;
  if char_length(btrim(coalesce(p_details, ''))) not between 1 and 2000 then
    raise exception 'CSG_BAD_DETAILS' using errcode = 'P0001';
  end if;
  if attachment is not null and attachment !~ ('^' || me::text || '/[0-9a-f\-]{36}\.(pdf|jpg|jpeg|png)$') then
    raise exception 'CSG_BAD_ATTACHMENT' using errcode = 'P0001';
  end if;
  -- At most 20 open requests per person
  if (select count(*) from public.helpdesk_tickets where requester_id = me and status in ('new', 'in_progress')) >= 20 then
    raise exception 'CSG_TOO_MANY' using errcode = 'P0001';
  end if;
  insert into public.helpdesk_tickets (ticket_no, requester_id, on_behalf_of, category, details, attachment_path)
  values (ref_no, me, nullif(btrim(coalesce(p_on_behalf_of, '')), ''), p_category, btrim(p_details), attachment);
  return jsonb_build_object('ticket_no', ref_no);
end;
$$;

-- Handler: move a request on. Requester: cancel while still new.
create or replace function public.eservice_update_ticket(p_id uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := public.current_employee_id();
  handler boolean := public.can_eservice_helpdesk();
  t public.helpdesk_tickets%rowtype;
begin
  select * into t from public.helpdesk_tickets where id = p_id for update;
  if not found or not (handler or coalesce(t.requester_id = me, false)) then
    raise exception 'CSG_NOT_FOUND' using errcode = 'P0001';
  end if;
  if handler and p_status in ('new', 'in_progress', 'resolved', 'cancelled') then
    update public.helpdesk_tickets
       set status = p_status, response_note = nullif(btrim(coalesce(p_note, '')), ''), handled_by = (select auth.uid())
     where id = p_id;
  elsif p_status = 'cancelled' and t.status = 'new' then
    update public.helpdesk_tickets set status = 'cancelled' where id = p_id;
  else
    raise exception 'CSG_NOT_PENDING' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.eservice_book_room(
  p_room_id uuid, p_date date, p_start time, p_end time, p_title text,
  p_attendees int default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := public.current_employee_id();
  room public.meeting_rooms%rowtype;
  now_local timestamp := now() at time zone 'Asia/Bangkok';
  who text;
  phone text;
  new_id uuid;
begin
  if me is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into room from public.meeting_rooms where id = p_room_id and is_active;
  if not found then
    raise exception 'CSG_BAD_ROOM' using errcode = 'P0001';
  end if;
  if p_date is null or p_start is null or p_end is null or p_end <= p_start
     or p_date + p_start < now_local or p_date > now_local::date + 180 then
    raise exception 'CSG_BAD_TIME' using errcode = 'P0001';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 120 then
    raise exception 'CSG_BAD_TITLE' using errcode = 'P0001';
  end if;
  if p_attendees is not null and (p_attendees < 1 or p_attendees > room.capacity) then
    raise exception 'CSG_OVER_CAPACITY' using errcode = 'P0001';
  end if;
  select e.full_name_th into who from public.employees e where e.id = me;
  select p.phone into phone from public.employee_profiles p where p.employee_id = me;
  begin
    insert into public.room_bookings (room_id, booked_by, booker_name, booker_phone, title, booking_date, start_time, end_time, attendees, note)
    values (p_room_id, me, who, phone, btrim(p_title), p_date, p_start, p_end, p_attendees, nullif(btrim(coalesce(p_note, '')), ''))
    returning id into new_id;
  exception when exclusion_violation then
    raise exception 'CSG_ROOM_TAKEN' using errcode = 'P0001';
  end;
  return jsonb_build_object('id', new_id);
end;
$$;

create or replace function public.eservice_cancel_booking(p_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.room_bookings
     set status = 'cancelled'
   where id = p_id and status = 'confirmed'
     and (booked_by = public.current_employee_id() or public.can_eservice_hr());
  if not found then
    raise exception 'CSG_NOT_FOUND' using errcode = 'P0001';
  end if;
end;
$$;

revoke all on function
  public.can_eservice_helpdesk(),
  public.eservice_open_ticket(text, text, text, text), public.eservice_update_ticket(uuid, text, text),
  public.eservice_book_room(uuid, date, time, time, text, int, text), public.eservice_cancel_booking(uuid)
  from public, anon, authenticated;
grant execute on function
  public.can_eservice_helpdesk(),
  public.eservice_open_ticket(text, text, text, text), public.eservice_update_ticket(uuid, text, text),
  public.eservice_book_room(uuid, date, time, time, text, int, text), public.eservice_cancel_booking(uuid)
  to authenticated;

-- --------------------------------------------------------------------------
-- Audit log: a change to someone else's request or booking
-- --------------------------------------------------------------------------
create or replace function public.eservice_audit_service()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  owner uuid;
begin
  owner := (to_jsonb(new) ->> case when tg_table_name = 'helpdesk_tickets' then 'requester_id' else 'booked_by' end)::uuid;
  if actor is null or owner = public.current_employee_id() then
    return null;
  end if;
  insert into public.admin_audit_logs (actor_id, actor_email, category, action, entity_id, detail)
  values (
    actor,
    left(coalesce(nullif((select auth.jwt()) ->> 'email', ''), 'unknown'), 320),
    'eservice', 'status', new.id::text,
    case when tg_table_name = 'helpdesk_tickets'
         then 'เปลี่ยนสถานะคำขอ helpdesk ' || (to_jsonb(new) ->> 'ticket_no') || ' เป็น ' || new.status
         else 'เปลี่ยนสถานะการจองห้อง วันที่ ' || (to_jsonb(new) ->> 'booking_date') || ' เป็น ' || new.status end);
  return null;
end;
$$;
revoke all on function public.eservice_audit_service() from public, anon, authenticated;

drop trigger if exists helpdesk_tickets_audit on public.helpdesk_tickets;
create trigger helpdesk_tickets_audit after update on public.helpdesk_tickets
  for each row execute function public.eservice_audit_service();
drop trigger if exists room_bookings_audit on public.room_bookings;
create trigger room_bookings_audit after update on public.room_bookings
  for each row execute function public.eservice_audit_service();

-- --------------------------------------------------------------------------
-- Storage: helpdesk attachments, "<employee id>/<uuid>.<ext>"
-- --------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('helpdesk-attachments', 'helpdesk-attachments', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "helpdesk files: own upload" on storage.objects;
create policy "helpdesk files: own upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'helpdesk-attachments'
    and name ~ ('^' || (select public.current_employee_id())::text || '/[0-9a-f\-]{36}\.(pdf|jpg|jpeg|png)$'));

drop policy if exists "helpdesk files: read own or handler" on storage.objects;
create policy "helpdesk files: read own or handler" on storage.objects for select to authenticated
  using (bucket_id = 'helpdesk-attachments'
    and ((storage.foldername(name))[1] = (select public.current_employee_id())::text
         or (select public.can_eservice_helpdesk())));

-- 021 lets a viewer upload to listed buckets only: add this one
drop policy if exists "viewer: no upload" on storage.objects;
create policy "viewer: no upload" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id in ('job-resumes', 'leave-attachments', 'employee-documents', 'helpdesk-attachments')
    or not public.is_viewer());

notify pgrst, 'reload schema';

-- ==========================================================================
-- Test after running (on staging; sign in as each kind of account)
--  1. Three sample rooms are listed: select code, name, capacity from public.meeting_rooms;
--  2. Employee A books room A tomorrow 10:00-11:00 on /eservice/services/rooms: saved.
--  3. Employee B books room A tomorrow 10:30-11:30: refused (room taken).
--     11:00-12:00 is accepted, and so is 10:00-11:00 in room B.
--  4. Employee B sees A's booking with A's phone number, and cannot cancel it.
--  5. A cancels it; HR or admin can cancel B's (audit log gets one row).
--  6. A past time, an end before the start, or more people than the room holds: refused.
--  7. Employee A sends a helpdesk request with a file: it appears in their own list.
--  8. Employee B and an HR account do not see it, and cannot open the file.
--  9. admin sees it, opens the file, sets it to resolved with a note:
--     A sees the new status, and the audit log gets one row.
-- 10. A signed-in account without an employee record cannot send or book.
-- ==========================================================================
