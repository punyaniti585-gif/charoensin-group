import { getSupabase } from "@/lib/admin/supabase";
import { eserviceErrorText, ATTACHMENT_ACCEPT, ATTACHMENT_MAX_BYTES } from "./api";
import { workingDays } from "./attendance";
import { everything } from "./hr";
import { fetchOnboarding, ssoDeadline } from "./onboarding";
import { bangkokToday } from "./types";

/* ==========================================================================
   E-Service "ปฏิทินยื่นแบบราชการ" (migration 030). HR / admin only: row level
   security gives nobody else a row, and every change is a function call.
   What is due is worked out here from the rules; the database only stores what
   has been dealt with. Nothing is filed or paid from this page.
   ========================================================================== */

export interface Company {
  id: string;
  name: string;
  is_active: boolean;
}

export type Frequency = "monthly" | "yearly";

export interface FilingRule {
  id: string;
  company_id: string;
  form_code: string;
  title: string;
  agency: string | null;
  frequency: Frequency;
  due_month: number | null;
  due_day: number;
  starts_on: string;
  owner_id: string | null;
  to_confirm: boolean;
  is_active: boolean;
}

export interface FilingRecord {
  id: string;
  rule_id: string | null;
  period: string | null;
  employee_id: string | null;
  due_date: string;
  status: "filed" | "na";
  filed_on: string | null;
  receipt_no: string | null;
  receipt_path: string | null;
  receipt_name: string | null;
  set_by_email: string;
}

export interface FilingPerson {
  id: string;
  employee_code: string;
  full_name_th: string;
  company_id: string | null;
  is_active: boolean;
  left_on: string | null;
}

export interface NewHire {
  id: string;
  name: string;
  companyId: string | null;
  startDate: string;
  due: string;
}

export interface FilingsData {
  companies: Company[];
  rules: FilingRule[];
  records: FilingRecord[];
  people: FilingPerson[];
  hires: NewHire[];
}

/** Something to file. `rule` or `person` (สปส.6-09) or `hire` (สปส.1-03, ticked off in its checklist). */
export interface DueItem {
  key: string;
  companyId: string | null;
  code: string;
  title: string;
  /** Which month or year, or who */
  about: string;
  due: string;
  left: number;
  rule?: FilingRule;
  period?: string;
  person?: FilingPerson;
  hire?: NewHire;
}

export const STANDARD_FORMS = [
  { key: "KR11", label: "คร.11 (ลูกจ้าง 10 คนขึ้นไป)" },
  { key: "SSO110", label: "สปส.1-10 เงินสมทบประกันสังคม" },
  { key: "EWF", label: "สกล.3 กองทุนสงเคราะห์ลูกจ้าง" },
] as const;

export const WARN_DAYS = 7;
const BUCKET = "filing-receipts";

/* ---------------- Dates ("YYYY-MM-DD") ---------------- */

const iso = (y: number, month0: number, day: number) => new Date(Date.UTC(y, month0, day)).toISOString().slice(0, 10);
const addDays = (date: string, days: number) => iso(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) + days);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
/** A day the month does not have becomes its last day (the same as eservice_filing_day) */
const dayOf = (y: number, month0: number, day: number) => {
  const last = iso(y, month0 + 1, 0);
  const wanted = iso(y, month0, day);
  return wanted < last ? wanted : last;
};

export function dueDate(rule: Pick<FilingRule, "frequency" | "due_month" | "due_day">, period: string): string {
  const y = Number(period.slice(0, 4));
  return rule.frequency === "yearly" ? dayOf(y, (rule.due_month ?? 1) - 1, rule.due_day) : dayOf(y, Number(period.slice(5, 7)), rule.due_day);
}

/** สปส.6-09: the 15th of the month after the last day of employment */
export const leaverDue = (leftOn: string) => iso(Number(leftOn.slice(0, 4)), Number(leftOn.slice(5, 7)), 15);

export const periodLabel = (frequency: Frequency, period: string) =>
  frequency === "yearly" ? `รอบยื่นปี ${Number(period.slice(0, 4)) + 543}` : `งวด ${new Date(`${period}T00:00:00`).toLocaleDateString("th-TH", { month: "short", year: "numeric" })}`;

/** The last working day up to a deadline that falls on a day off; null when it is a working day */
export function fileBefore(due: string): string | null {
  const days = workingDays(addDays(due, -14), due);
  const last = days[days.length - 1];
  return last && last !== due ? last : null;
}

/* ---------------- What is due ---------------- */

/** Everything open whose deadline is at most `days` away, the late ones included; soonest first */
export function dueItems(data: FilingsData, today: string, days: number): DueItem[] {
  const until = addDays(today, days);
  const active = new Set(data.companies.filter((c) => c.is_active).map((c) => c.id));
  const settled = new Set(data.records.map((r) => (r.rule_id ? `${r.rule_id}|${r.period}` : r.employee_id)));
  const items: DueItem[] = [];
  const push = (item: Omit<DueItem, "left">) => {
    if (item.due <= until) items.push({ ...item, left: daysBetween(today, item.due) });
  };

  for (const rule of data.rules) {
    if (!rule.is_active || !active.has(rule.company_id)) continue;
    const step = rule.frequency === "yearly" ? 12 : 1;
    for (let i = 0; i < 600; i++) {
      const period = iso(Number(rule.starts_on.slice(0, 4)), Number(rule.starts_on.slice(5, 7)) - 1 + i * step, 1);
      const due = dueDate(rule, period);
      if (due > until) break;
      if (!settled.has(`${rule.id}|${period}`)) push({ key: `${rule.id}|${period}`, companyId: rule.company_id, code: rule.form_code, title: rule.title, about: periodLabel(rule.frequency, period), due, rule, period });
    }
  }
  for (const person of data.people) {
    if (person.left_on && !settled.has(person.id)) {
      push({ key: person.id, companyId: person.company_id, code: "สปส.6-09", title: "แจ้งพนักงานออกจากงาน", about: `${person.full_name_th} (${person.employee_code})`, due: leaverDue(person.left_on), person });
    }
  }
  for (const hire of data.hires) {
    push({ key: `hire-${hire.id}`, companyId: hire.companyId, code: "สปส.1-03", title: "ขึ้นทะเบียนพนักงานใหม่", about: hire.name, due: hire.due, hire });
  }
  return items.sort((a, b) => a.due.localeCompare(b.due) || a.code.localeCompare(b.code, "th"));
}

/* ---------------- Reading ---------------- */

const NOT_THERE = ["PGRST205", "PGRST200", "42P01", "42703"];

/** Null = migration 030 has not been run yet */
export async function fetchFilings(): Promise<FilingsData | null> {
  const db = getSupabase();
  try {
    const [companies, rules, records, people, onboarding] = await Promise.all([
      everything<Company>((a, b) => db.from("eservice_companies").select("id, name, is_active").order("name").range(a, b)),
      everything<FilingRule>((a, b) => db.from("filing_rules").select("*").order("form_code").order("id").range(a, b)),
      everything<FilingRecord>((a, b) => db.from("filing_records").select("*").order("due_date", { ascending: false }).order("id").range(a, b)),
      everything<FilingPerson>((a, b) => db.from("employees").select("id, employee_code, full_name_th, company_id, is_active, left_on").order("employee_code").range(a, b)),
      fetchOnboarding(),
    ]);
    const today = bangkokToday();
    const companyOf = new Map(people.map((p) => [p.employee_code, p.company_id]));
    const hires = (onboarding?.checklists ?? []).flatMap((c): NewHire[] => {
      const deadline = ssoDeadline(c, today);
      return deadline ? [{ id: c.id, name: c.full_name, companyId: (c.employee && companyOf.get(c.employee.employee_code)) ?? null, startDate: c.start_date, due: deadline.due }] : [];
    });
    return { companies, rules, records, people, hires };
  } catch (error) {
    if (NOT_THERE.includes((error as { code?: string }).code ?? "")) return null;
    throw error;
  }
}

/** Late or due within a week, for the number on the menu. New employees have their own number. */
export async function countUrgentFilings(): Promise<number> {
  try {
    const data = await fetchFilings();
    return data ? dueItems({ ...data, hires: [] }, bangkokToday(), WARN_DAYS).length : 0;
  } catch {
    return 0;
  }
}

/* ---------------- Changing ---------------- */

export function filingErrorText(error: unknown): string {
  const msg = (error as { message?: string } | null)?.message ?? "";
  const known: [string, string][] = [
    ["CSG_FIL_SAME_COMPANY", "มีบริษัทชื่อนี้แล้ว"],
    ["CSG_FIL_COMPANY", "กรุณากรอกชื่อบริษัท (ไม่เกิน 160 ตัวอักษร)"],
    ["CSG_FIL_TEXT", "กรุณากรอกรหัสแบบและชื่อแบบ"],
    ["CSG_FIL_SCHEDULE", "กำหนดส่งไม่ถูกต้อง"],
    ["CSG_FIL_OWNER", "ไม่พบผู้รับผิดชอบคนนี้"],
    ["CSG_FIL_FREQUENCY", "แบบนี้มีประวัติการยื่นแล้ว เปลี่ยนระหว่างรายเดือนกับรายปีไม่ได้ ให้ปิดใช้แล้วเพิ่มแบบใหม่"],
    ["CSG_FIL_FILED_ON", "วันที่ยื่นต้องไม่เป็นวันในอนาคต"],
    ["CSG_FIL_FILE", "ไฟล์ใบเสร็จไม่ถูกต้อง กรุณาเลือกใหม่"],
    ["CSG_FIL_PERIOD", "ไม่พบงวดนี้ อาจมีการเปลี่ยนงวดเริ่มต้น"],
    ["CSG_FIL_NOT_FOUND", "ไม่พบรายการนี้ อาจมีการเปลี่ยนแปลงไปแล้ว"],
  ];
  return known.find(([code]) => msg.includes(code))?.[1] ?? eserviceErrorText(error);
}

async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await getSupabase().rpc(`eservice_filing_${name}`, args);
  if (error) throw error;
  return data as T;
}

export const saveCompany = (id: string | null, name: string, active: boolean, forms: string[]) => call<string>("save_company", { p_id: id, p_name: name, p_active: active, p_forms: forms });

export interface RuleForm {
  code: string;
  title: string;
  agency: string;
  frequency: Frequency;
  dueMonth: number;
  dueDay: number;
  startsOn: string;
  ownerId: string;
  toConfirm: boolean;
  active: boolean;
}

export const saveRule = (id: string | null, companyId: string, f: RuleForm) =>
  call<null>("save_rule", {
    p_id: id,
    p_company: companyId,
    p_code: f.code,
    p_title: f.title,
    p_agency: f.agency,
    p_frequency: f.frequency,
    p_due_month: f.frequency === "yearly" ? f.dueMonth : null,
    p_due_day: f.dueDay,
    p_starts: f.startsOn,
    p_owner: f.ownerId || null,
    p_to_confirm: f.toConfirm,
    p_active: f.active,
  });

/** "" = fine */
export const receiptProblem = (file: File) => (!ATTACHMENT_ACCEPT.split(",").includes(file.type) ? "รองรับเฉพาะ PDF, JPG และ PNG" : file.size > ATTACHMENT_MAX_BYTES ? "ไฟล์ใหญ่เกิน 10 MB" : "");

const removeFile = async (path: string | null) => {
  // The record no longer points to it: a file left behind is out of sight, HR only
  if (path) await getSupabase().storage.from(BUCKET).remove([path]).catch(() => undefined);
};

export interface FilingTarget {
  ruleId?: string;
  period?: string;
  employeeId?: string;
}

/** Without a file the receipt that is there stays */
export async function recordFiling(target: FilingTarget, f: { status: "filed" | "na"; filedOn: string; receiptNo: string; file: File | null }): Promise<void> {
  let path: string | null = null;
  if (f.file) {
    const ext = f.file.type === "application/pdf" ? "pdf" : f.file.type === "image/png" ? "png" : "jpg";
    path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await getSupabase().storage.from(BUCKET).upload(path, f.file, { contentType: f.file.type, upsert: false });
    if (error) throw error;
  }
  try {
    const replaced = await call<string | null>("record", {
      p_rule: target.ruleId ?? null,
      p_period: target.period ?? null,
      p_employee: target.employeeId ?? null,
      p_status: f.status,
      p_filed_on: f.status === "filed" ? f.filedOn : null,
      p_receipt_no: f.receiptNo,
      p_path: path,
      p_file_name: f.file?.name.slice(-200) ?? null,
    });
    await removeFile(replaced);
  } catch (err) {
    await removeFile(path);
    throw err;
  }
}

export async function undoFiling(recordId: string): Promise<void> {
  await removeFile(await call<string | null>("undo", { p_id: recordId }));
}

/** A link that works for one minute (the bucket is private) */
export async function receiptUrl(path: string): Promise<string> {
  const { data, error } = await getSupabase().storage.from(BUCKET).createSignedUrl(path, 60);
  if (error) throw error;
  return data.signedUrl;
}
