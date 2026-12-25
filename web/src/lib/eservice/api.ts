import { errorText, getSupabase } from "@/lib/admin/supabase";
import type { AttendanceLog, BalanceRow, LeaveBalance, LeaveContext, LeaveRequest, LeaveStatus, LeaveType, TrafficRow } from "./types";

/* ==========================================================================
   E-Service — every query and function call of phase 1 (migration 019).
   --------------------------------------------------------------------------
   Same client and same session as /admin (lib/admin/supabase.ts): only the
   public anon key, and row level security decides what comes back. Employees
   and managers never write a table directly — they call the eservice_*
   functions, which fill in the request number, approver, dates and clock.
   ========================================================================== */

const ATTACHMENT_BUCKET = "leave-attachments";
const ATTACHMENT_TYPES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };
export const ATTACHMENT_ACCEPT = Object.keys(ATTACHMENT_TYPES).join(",");
export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

const REQUEST_COLUMNS = "*, leave_type:leave_types(code, name_th), employee:employees!leave_requests_employee_id_fkey(full_name_th, employee_code)";

/** Thai message for a failed E-Service call; falls back to the back-office wording */
export function eserviceErrorText(error: unknown): string {
  const msg = (error as { message?: string } | null)?.message ?? "";
  const known: [string, string][] = [
    ["CSG_BAD_LEAVE_TYPE", "ไม่พบประเภทการลานี้ หรือถูกปิดใช้งานแล้ว"],
    ["CSG_BAD_DATES", "ช่วงวันที่ไม่ถูกต้อง — วันสิ้นสุดต้องไม่ก่อนวันเริ่ม และต้องอยู่ในปีเดียวกัน"],
    ["CSG_BAD_DAYS", "จำนวนวันลาไม่สอดคล้องกับช่วงวันที่ (ต้องไม่เกินจำนวนวันในช่วง และเป็นทวีคูณของครึ่งวัน)"],
    ["CSG_TOO_LONG", "ข้อความยาวเกินกำหนด"],
    ["CSG_BAD_ATTACHMENT", "ไฟล์แนบไม่ถูกต้อง กรุณาแนบใหม่"],
    ["CSG_NEED_ATTACHMENT", "การลาประเภทนี้ต้องแนบเอกสารประกอบ"],
    ["CSG_OVERLAP", "มีคำขอลาในช่วงวันที่นี้อยู่แล้ว"],
    ["CSG_NOT_FOUND", "ไม่พบคำขอนี้ หรือบัญชีนี้ไม่มีสิทธิ์ดำเนินการ"],
    ["CSG_NOT_PENDING", "คำขอนี้ถูกดำเนินการไปแล้ว"],
    ["CSG_SELF_APPROVAL", "ไม่สามารถอนุมัติคำขอของตัวเองได้"],
    ["CSG_BAD_DECISION", "กรุณาเลือกอนุมัติหรือไม่อนุมัติ"],
    ["CSG_ALREADY_IN", "วันนี้ลงเวลาเข้างานแล้ว"],
    ["CSG_BAD_NAME", "ชื่อภาษาอังกฤษยาวเกินกำหนด"],
    ["CSG_BAD_MARITAL_STATUS", "สถานภาพสมรสไม่ถูกต้อง"],
    ["CSG_BAD_PHONE", "เบอร์โทรไม่ถูกต้อง — ใช้ตัวเลข 6–30 ตัว และ + - ( ) ได้"],
    ["CSG_BAD_ADDRESS", "ที่อยู่ยาวเกินกำหนด"],
    ["CSG_NOT_IN", "ยังไม่ได้ลงเวลาเข้างาน หรือลงเวลาออกงานไปแล้ว"],
  ];
  const hit = known.find(([code]) => msg.includes(code));
  if (hit) return hit[1];
  return errorText(error);
}

/** Supabase answers { data, error }; the pages want a value or a throw */
function unwrap<T>(res: { data: unknown; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data as T;
}

/* ---------------- Reference + own data ---------------- */

export async function fetchLeaveTypes(): Promise<LeaveType[]> {
  return unwrap(await getSupabase().from("leave_types").select("*").eq("is_active", true).order("code"));
}

export async function fetchMyBalances(employeeId: string, year: number): Promise<LeaveBalance[]> {
  return unwrap(await getSupabase().from("leave_balances").select("*").eq("employee_id", employeeId).eq("year", year));
}

/** Own balances of every year: a request for January counts against next year */
export async function fetchMyBalancesAllYears(employeeId: string): Promise<LeaveBalance[]> {
  return unwrap(await getSupabase().from("leave_balances").select("*").eq("employee_id", employeeId));
}

export async function fetchMyRequests(employeeId: string): Promise<LeaveRequest[]> {
  return unwrap(
    await getSupabase().from("leave_requests").select(REQUEST_COLUMNS).eq("employee_id", employeeId).order("created_at", { ascending: false }).limit(100),
  );
}

/* ---------------- Attendance ---------------- */

export async function fetchAttendance(employeeId: string, workDate: string): Promise<AttendanceLog | null> {
  return unwrap(await getSupabase().from("attendance_logs").select("*").eq("employee_id", employeeId).eq("work_date", workDate).maybeSingle());
}

/** The person's own latest days, newest first */
export async function fetchRecentAttendance(employeeId: string, limit: number): Promise<AttendanceLog[]> {
  return unwrap(await getSupabase().from("attendance_logs").select("*").eq("employee_id", employeeId).order("work_date", { ascending: false }).limit(limit));
}

export async function checkIn(wfh: boolean): Promise<void> {
  unwrap(await getSupabase().rpc("eservice_check_in", { p_wfh: wfh }));
}

export async function checkOut(): Promise<void> {
  unwrap(await getSupabase().rpc("eservice_check_out"));
}

/** Today's head counts per department. Small departments come back with null counts (suppressed). */
export async function fetchTrafficLight(): Promise<TrafficRow[]> {
  return unwrap(await getSupabase().from("v_department_traffic_light").select("*").order("department_code"));
}

/* ---------------- Leave: submit / cancel / decide ---------------- */

/** Uploads into the caller's own folder of the private bucket; returns the path to store on the request */
export async function uploadAttachment(employeeId: string, file: File): Promise<string> {
  const ext = ATTACHMENT_TYPES[file.type];
  if (!ext) throw new Error("CSG_BAD_ATTACHMENT");
  const path = `${employeeId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await getSupabase().storage.from(ATTACHMENT_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

/** A link to the file that works for one minute (the bucket is private) */
export async function attachmentUrl(path: string): Promise<string> {
  const { data, error } = await getSupabase().storage.from(ATTACHMENT_BUCKET).createSignedUrl(path, 60);
  if (error) throw error;
  return data.signedUrl;
}

export interface LeaveForm {
  leaveTypeCode: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  attachmentPath: string | null;
}

export async function submitLeave(form: LeaveForm): Promise<{ request_no: string; exceeds_limit_flag: boolean }> {
  return unwrap(
    await getSupabase().rpc("eservice_submit_leave", {
      p_leave_type_code: form.leaveTypeCode,
      p_start_date: form.startDate,
      p_end_date: form.endDate,
      p_total_days: form.totalDays,
      p_reason: form.reason || null,
      p_attachment_path: form.attachmentPath,
    }),
  );
}

export async function cancelLeave(requestId: string): Promise<void> {
  unwrap(await getSupabase().rpc("eservice_cancel_leave", { p_request_id: requestId }));
}

export async function decideLeave(requestId: string, approve: boolean, note: string): Promise<void> {
  unwrap(await getSupabase().rpc("eservice_decide_leave", { p_request_id: requestId, p_approve: approve, p_note: note || null }));
}

/* ---------------- Approver + HR lists ---------------- */

/** Requests waiting for a decision: all of them for HR, otherwise those sent to this manager */
export async function fetchPendingRequests(hr: boolean, employeeId: string | null): Promise<LeaveRequest[]> {
  if (!hr && !employeeId) return [];
  let query = getSupabase().from("leave_requests").select(REQUEST_COLUMNS).eq("status", "pending").order("created_at", { ascending: true }).limit(200);
  if (!hr && employeeId) query = query.eq("approver_id", employeeId);
  const rows = unwrap<LeaveRequest[]>(await query);
  // Nobody decides their own request (the database refuses it too)
  return rows.filter((r) => r.employee_id !== employeeId);
}

/** Balance and team clashes per waiting request, by request id. null = migration 025 has not been run. */
export async function fetchLeaveContext(): Promise<Map<string, LeaveContext> | null> {
  const { data, error } = await getSupabase().rpc("eservice_leave_context");
  if (error?.code === "PGRST202" || error?.code === "42883") return null;
  if (error) throw error;
  return new Map((data as LeaveContext[]).map((row) => [row.request_id, row]));
}

/** HR register: every request that starts in `year`, optionally one status */
export async function fetchRegister(year: number, status: LeaveStatus | "all"): Promise<LeaveRequest[]> {
  let query = getSupabase()
    .from("leave_requests")
    .select(REQUEST_COLUMNS)
    .gte("start_date", `${year}-01-01`)
    .lte("start_date", `${year}-12-31`)
    .order("start_date", { ascending: false })
    .limit(500);
  if (status !== "all") query = query.eq("status", status);
  return unwrap(await query);
}

/** HR register: every balance row of `year` */
export async function fetchAllBalances(year: number): Promise<BalanceRow[]> {
  return unwrap(
    await getSupabase()
      .from("leave_balances")
      .select("*, leave_type:leave_types(code, name_th), employee:employees(full_name_th, employee_code)")
      .eq("year", year)
      .limit(2000),
  );
}
