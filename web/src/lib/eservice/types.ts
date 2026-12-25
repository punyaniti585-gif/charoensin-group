import type { Tone } from "@/lib/admin/types";

/* ==========================================================================
   E-Service — row types and Thai labels.
   Column names and values mirror supabase/migrations/019_eservice_phase1.sql.
   Change the migration → change this file.
   ========================================================================== */

/** public.employees */
export interface Employee {
  id: string;
  user_id: string | null;
  employee_code: string;
  full_name_th: string;
  full_name_en: string | null;
  email: string;
  department_id: string | null;
  position: string | null;
  manager_id: string | null;
  hire_date: string | null;
  is_active: boolean;
}

/** public.leave_types */
export interface LeaveType {
  id: string;
  code: string;
  name_th: string;
  default_days_per_year: number;
  require_attachment: boolean;
  is_active: boolean;
}

/** public.leave_balances */
export interface LeaveBalance {
  id: string;
  employee_id: string;
  leave_type_id: string;
  year: number;
  entitled_days: number;
  carried_over_days: number;
  used_days: number;
  pending_days: number;
}

export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";

/** public.leave_requests, with the two look-ups the lists show */
export interface LeaveRequest {
  id: string;
  request_no: string;
  employee_id: string;
  leave_type_id: string;
  start_date: string;
  end_date: string;
  total_days: number;
  reason: string | null;
  attachment_path: string | null;
  status: LeaveStatus;
  approver_id: string | null;
  approved_at: string | null;
  approver_note: string | null;
  exceeds_limit_flag: boolean;
  created_at: string;
  leave_type?: Pick<LeaveType, "code" | "name_th"> | null;
  /** null when row level security hides the person from the reader */
  employee?: Pick<Employee, "full_name_th" | "employee_code"> | null;
}

/** One row of eservice_leave_context() (migration 025): what the approver sees next to a request */
export interface LeaveContext {
  request_id: string;
  has_balance: boolean;
  /** Other waiting requests are already taken off */
  days_before: number | null;
  days_after: number | null;
  other_pending_days: number | null;
  /** Sick + personal leave of that year, this request included; null for other types */
  sick_personal_days: number | null;
  sick_personal_alert: number;
  /** Active people of the team, the requester included */
  team_size: number;
  clash_people: number;
  /** Team mates on leave on the same dates. No leave type and no reason, on purpose. */
  clashes: { name: string; start: string; end: string; half: boolean; status: "pending" | "approved" }[];
}

export type TrafficStatus = "present" | "wfh" | "late" | "leave" | "absent";

/** public.attendance_logs */
export interface AttendanceLog {
  id: string;
  employee_id: string;
  work_date: string;
  check_in_at: string | null;
  check_out_at: string | null;
  traffic_status: TrafficStatus;
  note: string | null;
}

/** One row of public.v_department_traffic_light. The four counts are null when `suppressed`. */
export interface TrafficRow {
  department_id: string;
  department_code: string;
  department_name_th: string;
  work_date: string;
  headcount: number;
  green: number | null;
  yellow: number | null;
  red: number | null;
  not_reported: number | null;
  suppressed: boolean;
}

/** A balance row joined for the HR register */
export interface BalanceRow extends LeaveBalance {
  leave_type?: Pick<LeaveType, "code" | "name_th"> | null;
  employee?: Pick<Employee, "full_name_th" | "employee_code"> | null;
}

export const LEAVE_STATUS_LABEL: Record<LeaveStatus, string> = {
  pending: "รออนุมัติ",
  approved: "อนุมัติแล้ว",
  rejected: "ไม่อนุมัติ",
  cancelled: "ยกเลิกแล้ว",
};
export const LEAVE_STATUS_TONE: Record<LeaveStatus, Tone> = {
  pending: "gold",
  approved: "green",
  rejected: "red",
  cancelled: "gray",
};

export const TRAFFIC_LABEL: Record<TrafficStatus, string> = {
  present: "มาทำงาน",
  wfh: "ทำงานจากที่บ้าน",
  late: "มาสาย",
  leave: "ลา",
  absent: "ขาดงาน",
};
export const TRAFFIC_TONE: Record<TrafficStatus, Tone> = {
  present: "green",
  wfh: "gold",
  late: "gold",
  leave: "gold",
  absent: "red",
};

/** Days still free to request: entitlement + carried over − used − waiting for a decision */
export const remainingDays = (b: Pick<LeaveBalance, "entitled_days" | "carried_over_days" | "used_days" | "pending_days">) =>
  b.entitled_days + b.carried_over_days - b.used_days - b.pending_days;

/** 1 → "1", 1.5 → "1.5" */
export const formatDays = (n: number) => String(Math.round(n * 100) / 100);

/** "2026-12-21" → "21 ธ.ค. 2569" */
export const formatDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });

/** A timestamp → "08:57" in Bangkok time */
export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });

/** Today's date in Bangkok, "YYYY-MM-DD" — the same day the database uses for check-in */
export const bangkokToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
