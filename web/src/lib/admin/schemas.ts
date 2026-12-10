import { z } from "zod";
import { sanitizeText } from "@/lib/submissions";

/* ==========================================================================
   Back office — Zod schemas for every form.
   --------------------------------------------------------------------------
   Each schema sanitises (plain text only: tags, angle brackets and control
   characters are dropped) and then checks the same limits as the CHECK
   constraints in supabase/migrations 001–004. This runs in the browser, so
   it is for clean data and clear messages; the database enforces the limits
   again, and RLS decides who may write at all.
   ========================================================================== */

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const tooLong = (max: number) => `ไม่เกิน ${max.toLocaleString()} ตัวอักษร`;

/** One line of plain text */
const line = (max: number) =>
  z
    .string()
    .transform((v) => sanitizeText(v))
    .pipe(z.string().max(max, tooLong(max)));
/** Optional line: "" becomes null */
const optionalLine = (max: number) => line(max).transform((v) => v || null);
/** Multi-line plain text; "" becomes null */
const optionalBlock = (max: number) =>
  z
    .string()
    .transform((v) => sanitizeText(v, true))
    .pipe(z.string().max(max, tooLong(max)))
    .transform((v) => v || null);
/** One item per line → text[] */
const bulletList = z.string().transform((v) =>
  v
    .split("\n")
    .map((s) => sanitizeText(s))
    .filter(Boolean),
);

/** /admin/login */
export const loginSchema = z.object({
  email: z
    .string()
    .transform((v) => v.trim().toLowerCase())
    .pipe(z.string().max(254).regex(EMAIL_RE)),
  password: z.string().min(1).max(200),
});

/** job_positions (003) */
export const positionSchema = z.object({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/, "ใช้ a–z, 0–9 และขีดกลาง (-) ยาว 2–80 ตัวอักษร ขึ้นต้นด้วยตัวอักษรหรือตัวเลข"),
  title: line(200).pipe(z.string().min(2, "กรอกชื่อตำแหน่ง 2–200 ตัวอักษร")),
  company_key: z.enum(["csh", "cpl", "ttn", "other"], "เลือกกลุ่มบริษัท"),
  company_name: line(200).pipe(z.string().min(2, "กรอกชื่อบริษัท 2–200 ตัวอักษร")),
  urgent: z.boolean(),
  employment_type: optionalLine(80),
  experience: optionalLine(80),
  education: optionalLine(120),
  salary: optionalLine(160),
  location: optionalLine(240),
  work_hours: optionalLine(160),
  map_query: optionalLine(300),
  responsibilities: bulletList,
  qualifications: bulletList,
  about: optionalBlock(4000),
  eservice_url: z
    .string()
    .transform((v) => v.trim())
    .pipe(z.union([z.literal(""), z.string().max(500, tooLong(500)).regex(/^https:\/\/[^\s<>"']+$/, "ลิงก์ต้องขึ้นต้นด้วย https://")]))
    .transform((v) => v || null),
  posted_at: z
    .string()
    .pipe(z.union([z.literal(""), z.string().regex(DATE_RE, "วันที่ไม่ถูกต้อง")]))
    .transform((v) => v || null),
  sort_order: z
    .string()
    .transform((v) => v.trim())
    .pipe(z.string().regex(/^-?\d{1,6}$/, "กรอกเป็นตัวเลขจำนวนเต็ม"))
    .transform(Number),
  published: z.boolean(),
});

/** calendar_announcements (002) */
export const announcementSchema = z.object({
  date: z.string().regex(DATE_RE, "กรุณาเลือกวันที่"),
  title: line(200).pipe(z.string().min(1, "กรอกหัวข้อ 1–200 ตัวอักษร")),
  body: optionalBlock(2000),
  link: z
    .string()
    .transform((v) => v.trim())
    .pipe(
      z.union([
        z.literal(""),
        // a page of this site, or an https address — never javascript: / data:
        z.string().max(500, tooLong(500)).regex(/^(\/(?!\/)|https:\/\/)[^\s<>"']*$/, "ลิงก์ต้องขึ้นต้นด้วย / (หน้าในเว็บไซต์) หรือ https://"),
      ]),
    )
    .transform((v) => v || null),
  published: z.boolean(),
});

/** status + internal note of an application, a contact message or a complaint */
export const handlingSchema = <T extends string>(statuses: readonly T[], noteMax: number) =>
  z.object({
    status: z.enum(statuses as [T, ...T[]], "เลือกสถานะจากรายการ"),
    internal_note: optionalBlock(noteMax),
  });

/** First message per field, for showing under the inputs */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}
