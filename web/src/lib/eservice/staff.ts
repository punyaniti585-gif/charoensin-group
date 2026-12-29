import { getSupabase } from "@/lib/admin/supabase";
import { eserviceErrorText } from "./api";
import { everything, type Department } from "./hr";
import type { Employee } from "./types";

/* ==========================================================================
   E-Service "จัดการพนักงาน" (migration 029). HR / admin read and write through
   row level security: never their own row, and nobody deletes. Linking a login
   is a function call for admin / super_admin.
   ========================================================================== */

export interface StaffMember extends Employee {
  /** Code in the fingerprint scanner; null = the same as employee_code */
  scan_code: string | null;
  card_no: string | null;
}

export interface StaffData {
  staff: StaffMember[];
  departments: Department[];
}

export interface StaffForm {
  code: string;
  nameTh: string;
  nameEn: string;
  email: string;
  position: string;
  departmentId: string;
  managerId: string;
  hireDate: string;
  scanCode: string;
  cardNo: string;
}

const COLUMNS = "id, user_id, employee_code, full_name_th, full_name_en, email, department_id, position, manager_id, hire_date, is_active, scan_code, card_no";

/** Null = the columns of migration 029 are not there yet */
export async function fetchStaff(): Promise<StaffData | null> {
  const db = getSupabase();
  try {
    const [staff, departments] = await Promise.all([
      everything<StaffMember>((a, b) => db.from("employees").select(COLUMNS).order("employee_code").range(a, b)),
      everything<Department>((a, b) => db.from("departments").select("id, code, name_th").order("code").range(a, b)),
    ]);
    return { staff, departments };
  } catch (error) {
    if ((error as { code?: string }).code === "42703") return null;
    throw error;
  }
}

export function staffErrorText(error: unknown): string {
  const { message = "", code = "" } = (error ?? {}) as { message?: string; code?: string };
  const known: [string, string][] = [
    ["CSG_STAFF_OWN", "แก้ข้อมูลของตัวเองไม่ได้ ให้ HR หรือผู้ดูแลระบบอีกคนแก้ให้"],
    ["CSG_LINK_NO_ACCOUNT", "ยังไม่มีบัญชีที่ใช้อีเมลนี้ สร้างที่ Supabase Dashboard › Authentication › Users › Add user ก่อน"],
    ["CSG_LINK_SHARED_EMAIL", "มีพนักงานหลายคนใช้อีเมลนี้ เชื่อมบัญชีไม่ได้ ต้องมีอีเมลของแต่ละคน"],
    ["CSG_LINK_TAKEN", "บัญชีนี้เชื่อมกับพนักงานคนอื่นอยู่แล้ว"],
    ["CSG_LINK_SELF", "เชื่อมบัญชีของตัวเองไม่ได้ ให้ผู้ดูแลระบบอีกคนทำให้"],
    ["CSG_LINK_INACTIVE", "พนักงานคนนี้ปิดสถานะอยู่ เปิดใช้อีกครั้งก่อน"],
    ["CSG_LINK_LOCKED", "พนักงานคนนี้มีบัญชีแล้ว การเปลี่ยนบัญชีทำได้ใน Supabase เท่านั้น"],
    ["CSG_LINK_HAS_PERSONAL", "พนักงานคนนี้มีเอกสารส่วนตัวจากบัญชีเดิม เชื่อมบัญชีใหม่ที่หน้านี้ไม่ได้"],
    ["CSG_LINK_NOT_FOUND", "ไม่พบพนักงานคนนี้"],
  ];
  const hit = known.find(([key]) => message.includes(key));
  if (hit) return hit[1];
  if (code === "23505") return "รหัสพนักงานนี้มีคนใช้แล้ว";
  return eserviceErrorText(error);
}

const orNull = (text: string) => text.trim() || null;

/** `id` null = a new employee. Codes are kept in capitals, so pgl-1 and PGL-1 are one code. */
export async function saveStaff(id: string | null, f: StaffForm): Promise<void> {
  const row = {
    employee_code: f.code.trim().toUpperCase(),
    full_name_th: f.nameTh.trim(),
    full_name_en: orNull(f.nameEn),
    email: f.email.trim().toLowerCase(),
    position: orNull(f.position),
    department_id: f.departmentId || null,
    manager_id: f.managerId || null,
    hire_date: f.hireDate || null,
    scan_code: orNull(f.scanCode),
    card_no: orNull(f.cardNo.toUpperCase()),
  };
  if (id) return update(id, row);
  const { error } = await getSupabase().from("employees").insert(row);
  if (error) throw error;
}

async function update(id: string, row: Record<string, unknown>): Promise<void> {
  const { data, error } = await getSupabase().from("employees").update(row).eq("id", id).select("id");
  if (error) throw error;
  // Row level security leaves one's own row alone without an error
  if (!data || data.length === 0) throw new Error("CSG_STAFF_OWN");
}

export const setStaffActive = (id: string, active: boolean) => update(id, { is_active: active });

export async function linkAccount(id: string): Promise<void> {
  const { error } = await getSupabase().rpc("eservice_link_account", { p_employee: id });
  if (error) throw error;
}

/** What the scanner knows a person by */
const scanCodeOf = (s: { scan_code: string | null; employee_code: string }) => s.scan_code ?? s.employee_code;

/** Active colleagues with the same value, `self` left out */
export function sameValue(staff: StaffMember[], self: string | null, f: Pick<StaffForm, "code" | "email" | "scanCode" | "cardNo">) {
  const others = staff.filter((s) => s.id !== self);
  const active = others.filter((s) => s.is_active);
  const code = f.code.trim().toUpperCase();
  const scan = f.scanCode.trim() || code;
  const card = f.cardNo.trim().toUpperCase();
  const email = f.email.trim().toLowerCase();
  return {
    code: code ? others.find((s) => s.employee_code.toUpperCase() === code) : undefined,
    email: email ? active.find((s) => s.email === email) : undefined,
    scan: scan ? active.find((s) => scanCodeOf(s).toUpperCase() === scan.toUpperCase()) : undefined,
    card: card ? active.find((s) => s.card_no?.toUpperCase() === card) : undefined,
  };
}
