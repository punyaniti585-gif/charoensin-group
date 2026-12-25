-- ==========================================================================
-- 025 — E-Service: what an approver needs to see next to a leave request
--
-- APPLIED on Supabase by the owner (2026-12-25).
-- Needs 019, 021. Test on staging first. Safe to run twice.
--
-- One READ-ONLY function. No table, policy or existing function is changed.
--
-- Why a function: a manager cannot read leave_balances, and cannot see leave
-- that an earlier manager approved, so the page alone would show too little.
--
-- Who gets what
--   manager             the pending requests sent to them
--   HR / admin          every pending request but their own
--   anyone else         no rows (42501 without an employee record or HR role)
-- Of team mates only name, dates, half-day and status are returned — never the
-- leave type or the reason, which can say something about a person's health.
--
-- It only informs. Nothing here approves, refuses or blocks.
-- ==========================================================================

create or replace function public.eservice_leave_context()
returns table (
  request_id          uuid,
  has_balance         boolean,
  days_before         numeric,   -- free days without this request, other waiting requests already taken off
  days_after          numeric,
  other_pending_days  numeric,
  sick_personal_days  numeric,   -- sick + personal leave of that year, this request included; null for other types
  sick_personal_alert numeric,
  team_size           int,       -- active people in the team, the requester included
  clash_people        int,
  clashes             jsonb      -- [{name, start, end, half, status}], at most 20
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me    uuid    := public.current_employee_id();
  is_hr boolean := coalesce(public.can_eservice_hr(), false);
  alert numeric;
begin
  if me is null and not is_hr then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select (s.value ->> 'sick_plus_personal_alert_days')::numeric into alert
  from public.eservice_settings s where s.key = 'leave_policy';
  alert := coalesce(alert, 15);

  return query
  select
    r.id,
    b.id is not null,
    b.entitled_days + b.carried_over_days - b.used_days - greatest(b.pending_days - r.total_days, 0),
    b.entitled_days + b.carried_over_days - b.used_days - greatest(b.pending_days - r.total_days, 0) - r.total_days,
    greatest(b.pending_days - r.total_days, 0),
    case when t.code in ('SICK', 'PERSONAL') then (
      select sum(x.total_days)
      from public.leave_requests x
      join public.leave_types xt on xt.id = x.leave_type_id
      where x.employee_id = r.employee_id
        and xt.code in ('SICK', 'PERSONAL')
        and x.status in ('pending', 'approved')
        and extract(year from x.start_date) = extract(year from r.start_date)
    ) end,
    alert,
    team.size,
    coalesce(c.people, 0),
    coalesce(c.list, '[]'::jsonb)
  from public.leave_requests r
  join public.employees e on e.id = r.employee_id
  join public.leave_types t on t.id = r.leave_type_id
  left join public.leave_balances b
    on b.employee_id = r.employee_id
   and b.leave_type_id = r.leave_type_id
   and b.year = extract(year from r.start_date)::int
  -- The team: the same manager; without a manager, the same department
  cross join lateral (
    select count(*)::int + 1 as size
    from public.employees m
    where m.is_active and m.id <> e.id
      and case when e.manager_id is not null then m.manager_id = e.manager_id
               else m.department_id = e.department_id end
  ) team
  cross join lateral (
    select count(distinct k.employee_id)::int as people,
           jsonb_agg(jsonb_build_object(
             'name', k.full_name_th, 'start', k.start_date, 'end', k.end_date,
             'half', k.total_days = 0.5, 'status', k.status) order by k.start_date, k.full_name_th)
             filter (where k.n <= 20) as list
    from (
      select x.employee_id, m.full_name_th, x.start_date, x.end_date, x.total_days, x.status,
             row_number() over (order by x.start_date, m.full_name_th) as n
      from public.leave_requests x
      join public.employees m on m.id = x.employee_id
      where m.is_active and m.id <> e.id
        and case when e.manager_id is not null then m.manager_id = e.manager_id
                 else m.department_id = e.department_id end
        and x.status in ('pending', 'approved')
        and x.start_date <= r.end_date and x.end_date >= r.start_date
    ) k
  ) c
  where r.status = 'pending'
    and r.employee_id is distinct from me
    and (is_hr or r.approver_id = me);
end;
$$;

revoke all on function public.eservice_leave_context() from public, anon, authenticated;
grant execute on function public.eservice_leave_context() to authenticated;

notify pgrst, 'reload schema';

-- ==========================================================================
-- Test after running (on staging)
--  1. An employee who manages nobody: no rows. Signed out: refused.
--  2. A manager: one row per request waiting on them, none of other teams.
--  3. Entitled 6, used 1, this request 2, another waiting request 1:
--     days_before 4, days_after 2, other_pending_days 1.
--  4. Two people of one team on the same day: each request names the other;
--     the answer holds no leave type and no reason.
--  5. A rejected or cancelled request, or one on other dates, is not a clash.
--  6. HR sees every pending request except their own.
--  7. Still works after a manager change: leave approved by the former
--     manager is counted as a clash.
-- ==========================================================================
