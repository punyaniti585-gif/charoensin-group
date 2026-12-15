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

/** Form values may arrive as null (empty DB column) or a number: treat both as text */
const asText = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (v === null || v === undefined ? "" : Array.isArray(v) ? v.join("\n") : typeof v === "number" ? String(v) : v), schema);

/** job_positions (003; sms / tws and headcount from 014). Every key here has a field in PositionsPanel. */
export const positionSchema = z.object({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/, "ใช้ a–z, 0–9 และขีดกลาง (-) ยาว 2–80 ตัวอักษร ขึ้นต้นด้วยตัวอักษรหรือตัวเลข"),
  title: asText(line(200).pipe(z.string().min(2, "กรอกชื่อตำแหน่ง 2–200 ตัวอักษร"))),
  company_key: z.enum(["csh", "cpl", "ttn", "sms", "tws", "other"], "เลือกกลุ่มบริษัทจากรายการ"),
  company_name: asText(line(200).pipe(z.string().min(2, "กรอกชื่อบริษัท 2–200 ตัวอักษร"))),
  urgent: z.coerce.boolean(),
  employment_type: asText(optionalLine(80)),
  experience: asText(optionalLine(80)),
  education: asText(optionalLine(120)),
  salary: asText(optionalLine(160)),
  location: asText(optionalLine(240)),
  work_hours: asText(optionalLine(160)),
  map_query: asText(optionalLine(300)),
  responsibilities: asText(bulletList),
  qualifications: asText(bulletList),
  about: asText(optionalBlock(4000)),
  headcount: asText(z.string())
    .pipe(z.string())
    .transform((v) => v.trim())
    .pipe(z.union([z.literal(""), z.string().regex(/^[1-9]\d{0,2}$/, "กรอกจำนวน 1–999 หรือเว้นว่าง")]))
    .transform((v) => (v ? Number(v) : null)),
  posted_at: asText(z.string())
    .pipe(z.string())
    .pipe(z.union([z.literal(""), z.string().regex(DATE_RE, "วันที่ไม่ถูกต้อง")]))
    .transform((v) => v || null),
  sort_order: asText(z.string())
    .pipe(z.string())
    .transform((v) => v.trim())
    .pipe(z.string().regex(/^-?\d{1,6}$/, "กรอกเป็นตัวเลขจำนวนเต็ม"))
    .transform(Number),
  published: z.coerce.boolean(),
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

/** One item per line → text[], with a limit on items and on each item's length */
const bulletListMax = (items: number, each: number) =>
  bulletList.pipe(z.array(z.string().max(each, `แต่ละข้อ${tooLong(each)}`)).max(items, `ไม่เกิน ${items} ข้อ`));

/** news_articles (006) */
export const newsSchema = z.object({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/, "ใช้ a–z, 0–9 และขีดกลาง (-) ยาว 2–80 ตัวอักษร ขึ้นต้นด้วยตัวอักษรหรือตัวเลข"),
  category: z.enum(["executive", "announcements", "activities", "sustainability"], "เลือกหมวดหมู่"),
  title_th: line(200).pipe(z.string().min(2, "กรอกหัวข้อภาษาไทย 2–200 ตัวอักษร")),
  title_en: optionalLine(200),
  excerpt_th: optionalLine(400),
  excerpt_en: optionalLine(400),
  content_th: z
    .string()
    .transform((v) => sanitizeText(v, true))
    .pipe(z.string().max(20000, tooLong(20000))),
  content_en: optionalBlock(20000),
  highlights: bulletListMax(8, 300),
  highlights_en: bulletListMax(8, 300),
  // a picture of this site (/img/…) or an https address — never javascript: / data:
  cover_image_url: z
    .string()
    .transform((v) => v.trim())
    .pipe(z.union([z.literal(""), z.string().max(500, tooLong(500)).regex(/^(\/img\/|https:\/\/)[^\s<>"']+$/, "ที่อยู่รูปไม่ถูกต้อง")]))
    .transform((v) => v || null),
  external_url: z
    .string()
    .transform((v) => v.trim())
    .pipe(z.union([z.literal(""), z.string().max(500, tooLong(500)).regex(/^https:\/\/[^\s<>"']+$/, "ลิงก์ต้องขึ้นต้นด้วย https://")]))
    .transform((v) => v || null),
  published_at: z.string().regex(DATE_RE, "กรุณาเลือกวันที่"),
  published: z.boolean(),
  featured: z.boolean(),
});

/** One editable text of /admin/site-content: plain text, "" = use the website's built-in text */
export const siteTextSchema = (max: number, multiline: boolean, numeric: boolean) =>
  z
    .string()
    .transform((v) => sanitizeText(v, multiline))
    .pipe(numeric ? z.union([z.literal(""), z.string().max(max, tooLong(max)).regex(/^[0-9][0-9.,+]*$/, "กรอกเป็นตัวเลข")]) : z.string().max(max, tooLong(max)));

/** Order and membership of an editable list of /admin/site-content (timeline, directors, advisors): unique item ids */
export const idListSchema = z
  .array(z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/, "รหัสรายการไม่ถูกต้อง"))
  .min(1, "ต้องมีอย่างน้อย 1 รายการ")
  .max(40, "มีได้ไม่เกิน 40 รายการ")
  .refine((ids) => new Set(ids).size === ids.length, "มีรายการซ้ำ");

/** status + internal note of an application, a contact message or a complaint */
export const handlingSchema = <T extends string>(statuses: readonly T[], noteMax: number) =>
  z.object({
    status: z.enum(statuses as [T, ...T[]], "เลือกสถานะจากรายการ"),
    internal_note: optionalBlock(noteMax),
  });

/** The reply shown to the visitor on /track (011) — plain text, "" → null */
export const PUBLIC_NOTE_MAX = 1000;
export const publicNoteSchema = optionalBlock(PUBLIC_NOTE_MAX);

/** First message per field, for showing under the inputs */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

/** /admin/users — a staff member's profile and role (009). The database checks the role and the lengths again. */
const staffProfile = {
  role: z.enum(["super_admin", "hr", "content"], "เลือกบทบาท"),
  full_name: optionalLine(120),
  position_title: optionalLine(120),
};
export const staffAddSchema = z.object({
  email: z
    .string()
    .transform((v) => v.trim().toLowerCase())
    .pipe(z.string().max(254, tooLong(254)).regex(EMAIL_RE, "รูปแบบอีเมลไม่ถูกต้อง")),
  ...staffProfile,
});
/** Editing keeps a legacy role ("admin" / "assistant") if it is left unchanged */
export const staffEditSchema = z.object({
  ...staffProfile,
  role: z.enum(["super_admin", "hr", "content", "admin", "assistant"], "เลือกบทบาท"),
  active: z.boolean(),
});
