import { getSupabase } from "@/lib/admin/supabase";
import { eserviceErrorText } from "./api";
import type { Department } from "./hr";
import { bangkokToday } from "./types";

/* ==========================================================================
   E-Service "เช็กลิสต์พนักงานใหม่" (migration 028). HR / admin only: row level
   security gives nobody else a row, and every change is a function call.
   Only the status of a paper is kept — no file, no note (PDPA).
   ========================================================================== */

export const TASK_CATEGORY = { documents: "เอกสาร", government: "ราชการ", setup: "เตรียมงาน", start: "เริ่มงาน" } as const;
export type TaskCategory = keyof typeof TASK_CATEGORY;
export const TASK_CATEGORIES = Object.keys(TASK_CATEGORY) as TaskCategory[];

export type TaskStatus = "todo" | "done" | "na";
export const TASK_STATUS: Record<TaskStatus, string> = { todo: "รอ", done: "เสร็จ", na: "ไม่เกี่ยวข้อง" };

export interface OnboardingItem {
  id: string;
  title: string;
  category: TaskCategory;
  is_sso: boolean;
  sort: number;
}

export interface OnboardingTask extends OnboardingItem {
  status: TaskStatus;
  set_at: string | null;
  set_by_email: string | null;
}

export interface Checklist {
  id: string;
  full_name: string;
  position: string | null;
  department_id: string | null;
  start_date: string;
  closed_at: string | null;
  employee: { employee_code: string } | null;
  tasks: OnboardingTask[];
}

export interface OnboardingData {
  checklists: Checklist[];
  items: OnboardingItem[];
  departments: Department[];
}

/** Social security: registered within this many days after the start date */
export const SSO_DAYS = 30;
/** From this many days before the deadline it is shown as urgent */
export const SSO_WARN_DAYS = 7;

const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** The deadline of a checklist, and how many days are left (negative = late). Null when that point is settled. */
export function ssoDeadline(c: Checklist, today: string): { due: string; left: number } | null {
  if (c.closed_at || c.tasks.find((t) => t.is_sso)?.status !== "todo") return null;
  const due = addDays(c.start_date, SSO_DAYS);
  return { due, left: Math.round((Date.parse(due) - Date.parse(today)) / 86_400_000) };
}

export function onboardingErrorText(error: unknown): string {
  const msg = (error as { message?: string } | null)?.message ?? "";
  const known: [string, string][] = [
    ["CSG_ONB_NAME", "กรุณากรอกชื่อพนักงาน (ไม่เกิน 160 ตัวอักษร)"],
    ["CSG_ONB_START", "วันเริ่มงานไม่ถูกต้อง (ล่วงหน้าได้ไม่เกิน 1 ปี)"],
    ["CSG_ONB_DEPARTMENT", "ไม่พบแผนกนี้"],
    ["CSG_ONB_CODE", "ไม่พบรหัสพนักงานนี้ในระบบ เว้นว่างไว้ก่อน แล้วเพิ่มพนักงานจากเช็กลิสต์ได้"],
    ["CSG_ONB_LINKED", "รหัสพนักงานนี้เชื่อมกับเช็กลิสต์อื่นแล้ว"],
    ["CSG_ONB_ITEM", "กรุณากรอกชื่อรายการ (ไม่เกิน 120 ตัวอักษร)"],
    ["CSG_ONB_TOO_MANY", "รายการเต็มแล้ว ลบรายการที่ไม่ใช้ก่อน"],
    ["CSG_ONB_SSO", "รายการประกันสังคมลบหรือแก้ไขไม่ได้ ถ้าไม่ต้องทำให้เลือก “ไม่เกี่ยวข้อง”"],
    ["CSG_ONB_OPEN_TASKS", "ยังมีรายการที่รออยู่ ทำให้ครบหรือเลือก “ไม่เกี่ยวข้อง” ก่อนปิด"],
    ["CSG_ONB_CLOSED", "เช็กลิสต์นี้ปิดแล้ว เปิดอีกครั้งก่อนแก้ไข"],
    ["CSG_ONB_NOT_FOUND", "ไม่พบรายการนี้ อาจถูกลบไปแล้ว"],
  ];
  return known.find(([code]) => msg.includes(code))?.[1] ?? eserviceErrorText(error);
}

/** Null = the tables of migration 028 are not there yet */
export async function fetchOnboarding(): Promise<OnboardingData | null> {
  const db = getSupabase();
  const [checklists, items, departments] = await Promise.all([
    db.from("onboarding_checklists").select("*, employee:employees(employee_code), tasks:onboarding_tasks(*)").order("start_date", { ascending: false }).limit(500),
    db.from("onboarding_items").select("*").order("sort"),
    db.from("departments").select("id, code, name_th").order("code"),
  ]);
  const error = checklists.error ?? items.error ?? departments.error;
  if (error) {
    if (["PGRST205", "PGRST200", "42P01"].includes(error.code)) return null;
    throw error;
  }
  return { checklists: checklists.data as Checklist[], items: items.data as OnboardingItem[], departments: departments.data as Department[] };
}

/** Checklists whose social security deadline is near or past, for the number on the menu */
export async function countUrgentOnboarding(): Promise<number> {
  const { count, error } = await getSupabase()
    .from("onboarding_checklists")
    .select("id, tasks:onboarding_tasks!inner(id)", { count: "exact", head: true })
    .is("closed_at", null)
    .lte("start_date", addDays(bangkokToday(), SSO_WARN_DAYS - SSO_DAYS))
    .eq("tasks.is_sso", true)
    .eq("tasks.status", "todo");
  return error ? 0 : (count ?? 0);
}

async function call(name: string, args: Record<string, unknown>): Promise<void> {
  const { error } = await getSupabase().rpc(`eservice_onboarding_${name}`, args);
  if (error) throw error;
}

export interface ChecklistForm {
  fullName: string;
  position: string;
  departmentId: string;
  startDate: string;
  employeeCode: string;
}

export const saveChecklist = (id: string | null, f: ChecklistForm) =>
  call("save", { p_id: id, p_full_name: f.fullName, p_position: f.position, p_department: f.departmentId || null, p_start: f.startDate, p_employee_code: f.employeeCode });
export const setTask = (id: string, status: TaskStatus) => call("set_task", { p_task: id, p_status: status });
export const addTask = (checklistId: string, title: string, category: TaskCategory) => call("add_task", { p_checklist: checklistId, p_title: title, p_category: category });
export const removeTask = (id: string) => call("remove_task", { p_task: id });
export const closeChecklist = (id: string, closed: boolean) => call("close", { p_id: id, p_closed: closed });
export const deleteChecklist = (id: string) => call("delete", { p_id: id });
export const saveItem = (id: string | null, title: string, category: TaskCategory) => call("save_item", { p_id: id, p_title: title, p_category: category });
export const removeItem = (id: string) => call("remove_item", { p_id: id });
