import { getSupabase } from "@/lib/admin/supabase";
import { holidayName } from "@/data/eservice-calendar";
import type { AttendanceLog, LeaveRequest } from "./types";

/* ==========================================================================
   E-Service — the employee's own attendance: queries and the arithmetic.
   --------------------------------------------------------------------------
   No new tables. Row level security also lets a manager and HR read other
   people's rows, so every query here names the employee.
   There is no shift or overtime table: the shift length is the constant below,
   breaks are not deducted, and "over shift" is not approved overtime.
   ========================================================================== */

export const SHIFT_MINUTES = 8 * 60 + 30;

export async function fetchAttendanceBetween(employeeId: string, from: string, to: string): Promise<AttendanceLog[]> {
  const { data, error } = await getSupabase()
    .from("attendance_logs")
    .select("*")
    .eq("employee_id", employeeId)
    .gte("work_date", from)
    .lte("work_date", to)
    .order("work_date", { ascending: false })
    .limit(1000);
  if (error) throw error;
  return data as AttendanceLog[];
}

/** Own approved and waiting requests that touch the range */
export async function fetchLeaveBetween(employeeId: string, from: string, to: string): Promise<LeaveRequest[]> {
  const { data, error } = await getSupabase()
    .from("leave_requests")
    .select("*, leave_type:leave_types(code, name_th)")
    .eq("employee_id", employeeId)
    .in("status", ["approved", "pending"])
    .lte("start_date", to)
    .gte("end_date", from)
    .limit(500);
  if (error) throw error;
  return data as LeaveRequest[];
}

/** Start of the working day and the grace minutes, as eservice_check_in() reads them */
export async function fetchLateAfter(): Promise<number> {
  const { data, error } = await getSupabase().from("eservice_settings").select("value").eq("key", "attendance").maybeSingle();
  if (error) throw error;
  const value = (data?.value ?? {}) as { work_start?: string; late_after_minutes?: number };
  const [h, m] = (value.work_start ?? "09:00").split(":").map(Number);
  return h * 60 + m + (value.late_after_minutes ?? 0);
}

/* ---------------- Dates ("YYYY-MM-DD", no time zone involved) ---------------- */

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const isoOf = (d: Date) => d.toISOString().slice(0, 10);

export const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;

/** The same day one month earlier, held inside that month (31 Mar → 28 Feb) */
export function monthBefore(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1, 0)).getUTCDate();
  return isoOf(new Date(Date.UTC(y, m - 2, Math.min(d, last))));
}

/** Monday to Friday, both ends included, without the holidays of the E-Service calendar */
export function workingDays(start: string, end: string): string[] {
  const days: string[] = [];
  for (const d = utc(start); isoOf(d) <= end && days.length < 400; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = isoOf(d);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6 && !holidayName(iso)) days.push(iso);
  }
  return days;
}

/* ---------------- Rows of the history table ---------------- */

export type DayStatus = "normal" | "late" | "leave" | "absent";
export const DAY_STATUS_LABEL: Record<DayStatus, string> = { normal: "ปกติ", late: "มาสาย", leave: "ลางาน", absent: "ขาดงาน" };

export interface DayRow {
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  /** Minutes between check-in and check-out; null until both exist */
  worked: number | null;
  status: DayStatus;
  place: "onsite" | "wfh" | null;
  halfLeave: boolean;
}

const bangkokMinutes = (iso: string) => {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Bangkok" }).format(new Date(iso)).split(":").map(Number);
  return h * 60 + m;
};

/** One row per day that has a clock entry, an HR entry or approved leave. Newest first. */
export function buildRows(logs: AttendanceLog[], leaves: LeaveRequest[], from: string, to: string, lateAfter: number): DayRow[] {
  const rows = new Map<string, DayRow>();
  for (const log of logs) {
    const { check_in_at: checkIn, check_out_at: checkOut, traffic_status: traffic } = log;
    // The database records a late work-from-home check-in as "wfh" only
    const late = traffic === "late" || (traffic === "wfh" && checkIn !== null && bangkokMinutes(checkIn) > lateAfter);
    rows.set(log.work_date, {
      date: log.work_date,
      checkIn,
      checkOut,
      worked: checkIn && checkOut ? Math.floor((Date.parse(checkOut) - Date.parse(checkIn)) / 60_000) : null,
      status: traffic === "leave" || traffic === "absent" ? traffic : late ? "late" : "normal",
      place: traffic === "wfh" ? "wfh" : checkIn ? "onsite" : null,
      halfLeave: false,
    });
  }
  for (const leave of leaves) {
    if (leave.status !== "approved") continue;
    for (const date of workingDays(leave.start_date, leave.end_date)) {
      if (date < from || date > to) continue;
      const row = rows.get(date);
      const half = leave.total_days === 0.5;
      if (row?.checkIn) rows.set(date, { ...row, halfLeave: half });
      else rows.set(date, { date, checkIn: null, checkOut: null, worked: null, status: "leave", place: null, halfLeave: half });
    }
  }
  return [...rows.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export interface Totals {
  worked: number;
  over: number;
  late: number;
}

export const totals = (rows: DayRow[]): Totals =>
  rows.reduce<Totals>(
    (sum, r) => ({
      worked: sum.worked + (r.worked ?? 0),
      over: sum.over + Math.max(0, (r.worked ?? 0) - SHIFT_MINUTES),
      late: sum.late + (r.status === "late" ? 1 : 0),
    }),
    { worked: 0, over: 0, late: 0 },
  );

/** 510 → "8 ชม. 30 นาที" */
export function formatMinutes(total: number): string {
  const abs = Math.abs(total);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h === 0) return `${m} นาที`;
  return m === 0 ? `${h} ชม.` : `${h} ชม. ${m} นาที`;
}
