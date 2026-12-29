import { getSupabase } from "@/lib/admin/supabase";
import { buildRows, fetchLateAfter, workingDays } from "./attendance";
import type { ExportKind } from "./mask";
import type { AttendanceLog, Employee, LeaveRequest } from "./types";

/* ==========================================================================
   E-Service — the HR monthly report on the Dashboard.
   --------------------------------------------------------------------------
   No new tables. Row level security gives these rows to HR / admin only.
   Definitions (agreed with the user):
     working day   Monday–Friday without the holidays of the calendar
     on time       check-ins that were not late ÷ all check-ins
     missing       a working day before today with no check-in and no approved
                   leave
   Only people who are active NOW are counted: there is no leaving date.
   ========================================================================== */

export interface Department {
  id: string;
  code: string;
  name_th: string;
}

export const LEAVE_COLUMNS = ["SICK", "PERSONAL", "ANNUAL"] as const;

export interface PersonMonth {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  department: string;
  present: number;
  late: number;
  sick: number;
  personal: number;
  annual: number;
  other: number;
  missing: number;
}

export interface MonthReport {
  people: PersonMonth[];
  departments: Department[];
  /** Last day "missing" was counted for; null = the month has not started */
  countedTo: string | null;
}

/** PostgREST returns at most 1,000 rows a request: read page by page */
export async function everything<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const all: T[] = [];
  for (let start = 0; start < 100_000; start += 1000) {
    const { data, error } = await page(start, start + 999);
    if (error) throw error;
    const rows = data as T[];
    all.push(...rows);
    if (rows.length < 1000) break;
  }
  return all;
}

const dayBefore = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

export async function fetchMonthReport(monthStart: string, monthEnd: string, today: string): Promise<MonthReport> {
  const db = getSupabase();
  const [employees, departments, logs, leaves, lateAfter] = await Promise.all([
    everything<Employee>((a, b) => db.from("employees").select("*").eq("is_active", true).order("employee_code").range(a, b)),
    everything<Department>((a, b) => db.from("departments").select("id, code, name_th").order("code").range(a, b)),
    everything<AttendanceLog>((a, b) => db.from("attendance_logs").select("*").gte("work_date", monthStart).lte("work_date", monthEnd).order("work_date").order("id").range(a, b)),
    everything<LeaveRequest>((a, b) =>
      db.from("leave_requests").select("*, leave_type:leave_types(code, name_th)").eq("status", "approved").lte("start_date", monthEnd).gte("end_date", monthStart).order("start_date").order("id").range(a, b),
    ),
    fetchLateAfter(),
  ]);

  const yesterday = dayBefore(today);
  const countedTo = monthStart > yesterday ? null : monthEnd < yesterday ? monthEnd : yesterday;
  const byPerson = <T extends { employee_id: string }>(rows: T[]) => {
    const map = new Map<string, T[]>();
    for (const row of rows) map.set(row.employee_id, [...(map.get(row.employee_id) ?? []), row]);
    return map;
  };
  const logsOf = byPerson(logs);
  const leavesOf = byPerson(leaves);
  const names = new Map(departments.map((d) => [d.id, d.name_th]));

  const people = employees
    .filter((e) => !e.hire_date || e.hire_date <= monthEnd)
    .map((e): PersonMonth => {
      const from = e.hire_date && e.hire_date > monthStart ? e.hire_date : monthStart;
      const own = leavesOf.get(e.id) ?? [];
      const rows = buildRows(logsOf.get(e.id) ?? [], own, from, monthEnd, lateAfter);
      const covered = new Set(rows.filter((r) => r.checkIn !== null || r.status === "leave").map((r) => r.date));
      const person: PersonMonth = {
        id: e.id,
        code: e.employee_code,
        name: e.full_name_th,
        departmentId: e.department_id ?? "",
        department: names.get(e.department_id ?? "") ?? "ไม่ระบุแผนก",
        present: rows.filter((r) => r.checkIn !== null).length,
        late: rows.filter((r) => r.status === "late").length,
        sick: 0,
        personal: 0,
        annual: 0,
        other: 0,
        missing: countedTo && from <= countedTo ? workingDays(from, countedTo).filter((d) => !covered.has(d)).length : 0,
      };
      for (const leave of own) {
        const inside = leave.start_date >= monthStart && leave.end_date <= monthEnd;
        // A request that runs over two months: only its working days of this one
        const days = inside
          ? Number(leave.total_days)
          : workingDays(leave.start_date > monthStart ? leave.start_date : monthStart, leave.end_date < monthEnd ? leave.end_date : monthEnd).length;
        const code = leave.leave_type?.code;
        person[code === "SICK" ? "sick" : code === "PERSONAL" ? "personal" : code === "ANNUAL" ? "annual" : "other"] += days;
      }
      return person;
    });

  return { people, departments, countedTo };
}

export const leaveDays = (p: PersonMonth) => p.sick + p.personal + p.annual + p.other;

/** Writes an "export" line in the audit log. Before 026 is run the line does not say which kind. */
export async function logHrExport(month: string, count: number, kind: ExportKind): Promise<void> {
  const db = getSupabase();
  let { error } = await db.rpc("eservice_log_hr_export", { p_month: month, p_count: count, p_kind: kind });
  if (error?.code === "PGRST202" || error?.code === "42883") ({ error } = await db.rpc("eservice_log_hr_export", { p_month: month, p_count: count }));
  if (error) throw error;
}

/** Everyone on file, to check the codes of an import against */
export async function everyEmployee(): Promise<Employee[]> {
  return everything<Employee>((a, b) => getSupabase().from("employees").select("*").order("employee_code").range(a, b));
}
