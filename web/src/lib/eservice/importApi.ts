import { getSupabase } from "@/lib/admin/supabase";
import { eserviceErrorText } from "./api";
import type { MatchBy } from "./scanMatch";

/* The database side of the scanner import (migrations 024 and 031). */

export interface ImportProblem {
  code: string;
  date: string | null;
  reason: string;
}

export interface ImportLog {
  id: string;
  file_name: string;
  imported_by_email: string;
  dry_run: boolean;
  total_rows: number;
  ok_rows: number;
  skipped_rows: number;
  error_rows: number;
  problems: ImportProblem[];
  created_at: string;
  /** Migration 031; null on older rows */
  matched_by?: MatchBy | null;
  company_name?: string | null;
}

export interface ImportResult {
  dry_run: boolean;
  ok: number;
  skipped: number;
  errors: number;
  problems: ImportProblem[];
}

export const REASON_LABEL: Record<string, string> = {
  bad_format: "รูปแบบวันที่หรือเวลาผิด",
  not_found: "ไม่พบรหัสนี้",
  ambiguous: "รหัสตรงกับหลายคน",
  other_company: "เป็นของบริษัทอื่น หรือยังไม่ได้ระบุบริษัท",
  inactive: "พนักงานถูกปิดสถานะ",
  own_row: "แถวของผู้นำเข้าเอง",
  bad_date: "วันที่อยู่นอกช่วง (อนาคต หรือเก่ากว่า 400 วัน)",
  missing_in: "ไม่มีเวลาเข้า",
  out_before_in: "เวลาออกก่อนเวลาเข้า",
  duplicate: "ข้อมูลซ้ำ",
  nothing_to_fill: "มีเวลาบันทึกไว้แล้ว",
};

const notThere = (code?: string) => ["PGRST205", "PGRST202", "42P01", "42883"].includes(code ?? "");

/** null = migration 024 has not been run */
export async function fetchImportLogs(): Promise<ImportLog[] | null> {
  const { data, error } = await getSupabase().from("attendance_import_logs").select("*").order("created_at", { ascending: false }).limit(50);
  if (error) {
    if (notThere(error.code)) return null;
    throw error;
  }
  return data as ImportLog[];
}

/** Whether a confirmed import writes to attendance_logs, or is only a trial */
export async function fetchImportEnabled(): Promise<boolean> {
  const { data, error } = await getSupabase().from("eservice_settings").select("value").eq("key", "attendance_import").maybeSingle();
  if (error) throw error;
  return (data?.value as { enabled?: boolean } | undefined)?.enabled === true;
}

export async function runImport(fileName: string, rows: unknown[], dryRun: boolean, by: MatchBy, companyId: string): Promise<ImportResult> {
  const args = { p_file_name: fileName.slice(0, 200), p_rows: rows, p_dry_run: dryRun };
  const db = getSupabase();
  let { data, error } = await db.rpc("eservice_import_attendance", { ...args, p_match: by, p_company: companyId || null });
  // Before 031 the database only knows the employee code: use it for exactly that, never instead of the other
  if (error && notThere(error.code) && by === "code" && !companyId) ({ data, error } = await db.rpc("eservice_import_attendance", args));
  if (error) throw error;
  return data as ImportResult;
}

export function importErrorText(error: unknown): string {
  const msg = (error as { message?: string } | null)?.message ?? "";
  if (notThere((error as { code?: string } | null)?.code)) return "ฐานข้อมูลยังจับคู่ด้วยรหัสสแกนนิ้วหรือบริษัทไม่ได้ (รอติดตั้ง migration 031)";
  if (msg.includes("CSG_BAD_COMPANY")) return "ไม่พบบริษัทนี้";
  if (msg.includes("CSG_IMPORT_OFF")) return "ยังไม่เปิดให้เขียนลงบันทึกเวลาจริง";
  if (msg.includes("CSG_BAD_ROWS")) return "จำนวนรายการไม่ถูกต้อง (1–5,000 รายการต่อครั้ง)";
  if (msg.includes("CSG_BAD_FILE_NAME")) return "ชื่อไฟล์ไม่ถูกต้อง";
  return eserviceErrorText(error);
}
