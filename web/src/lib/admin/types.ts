/* ==========================================================================
   Back office — row types and Thai labels.
   Column names, types and enum values mirror supabase/migrations 001–004.
   Change a migration → change this file.
   ========================================================================== */

/** public.app_role (001) */
/** public.app_role — 001 ("admin", "assistant") + 009 ("super_admin", "hr", "content") + 015 ("viewer") */
export type AppRole = "super_admin" | "hr" | "content" | "viewer" | "admin" | "assistant";
export const ROLE_LABEL: Record<AppRole, string> = {
  super_admin: "ผู้ดูแลระบบสูงสุด",
  hr: "ฝ่ายบุคคล",
  content: "ฝ่ายสื่อสารองค์กร",
  viewer: "ผู้ชม (อ่านอย่างเดียว)",
  // The two roles from before 009 keep working: admin = super_admin, assistant = everything but the admin-only parts
  admin: "ผู้ดูแลระบบสูงสุด",
  assistant: "ผู้ช่วย (สิทธิ์แบบเดิม)",
};
export const isAppRole = (v: unknown): v is AppRole => typeof v === "string" && Object.prototype.hasOwnProperty.call(ROLE_LABEL, v);

/** Roles that can be given in /admin/users (the old two are shown but no longer handed out) */
export const ASSIGNABLE_ROLES: { value: AppRole; label: string; hint: string }[] = [
  { value: "super_admin", label: ROLE_LABEL.super_admin, hint: "ทุกเมนู รวมเรื่องร้องเรียน ผู้ดูแลระบบ และประวัติการใช้งาน" },
  { value: "hr", label: ROLE_LABEL.hr, hint: "ภาพรวม ใบสมัครงาน และตำแหน่งงาน" },
  { value: "content", label: ROLE_LABEL.content, hint: "ภาพรวม ข่าวประชาสัมพันธ์ ปฏิทินประกาศ และจัดการหน้าเว็บไซต์" },
  { value: "viewer", label: ROLE_LABEL.viewer, hint: "ดูข่าว ปฏิทิน หน้าเว็บไซต์ คลังสื่อ และตำแหน่งงานได้ แต่แก้ไขอะไรไม่ได้ — ไม่เห็นใบสมัครและกล่องข้อความ" },
];

/** Parts of the back office. The same split is enforced in the database (can_hr / can_content / can_inbox / is_admin in 009). */
export type AdminArea = "applications" | "positions" | "calendar" | "news" | "site" | "media" | "inbox" | "users" | "audit";
const EVERYTHING: AdminArea[] = ["applications", "positions", "calendar", "news", "site", "media", "inbox", "users", "audit"];
export const ROLE_AREAS: Record<AppRole, AdminArea[]> = {
  super_admin: EVERYTHING,
  admin: EVERYTHING,
  hr: ["applications", "positions"],
  content: ["news", "calendar", "site", "media"],
  // Read-only (015): the database refuses every write and shows no personal data
  viewer: ["positions", "calendar", "news", "site", "media"],
  assistant: ["applications", "positions", "calendar", "news", "site", "media", "inbox"],
};
export const canAccess = (role: AppRole, area: AdminArea) => ROLE_AREAS[role].includes(area);
export const isTopRole = (role: AppRole) => role === "super_admin" || role === "admin";
/** Looks but never changes anything — enforced by the restrictive "viewer: no …" policies of migration 015 */
export const isReadOnlyRole = (role: AppRole) => role === "viewer";

/** One row of public.admin_list_users() (009) */
export interface StaffRow {
  user_id: string;
  email: string;
  full_name: string | null;
  position_title: string | null;
  role: string;
  active: boolean;
  created_at: string;
  last_sign_in_at: string | null;
}

/** public.media_files (010) — one row per file in the site-assets bucket */
export interface MediaFileRow {
  id: string;
  path: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  uploaded_by: string | null;
  created_at: string;
}

/** public.admin_audit_logs (009) — written by database triggers, read-only here */
export type AuditCategory = "site" | "media" | "news" | "calendar" | "positions" | "applications" | "inbox" | "users" | "eservice";
export const AUDIT_CATEGORIES: { value: AuditCategory; label: string; tone: Tone }[] = [
  { value: "site", label: "จัดการหน้าเว็บไซต์", tone: "gold" },
  { value: "media", label: "คลังสื่อและเอกสาร", tone: "gold" },
  { value: "news", label: "ข่าวประชาสัมพันธ์", tone: "blue" },
  { value: "calendar", label: "ปฏิทินประกาศ", tone: "blue" },
  { value: "positions", label: "ตำแหน่งงาน", tone: "green" },
  { value: "applications", label: "ใบสมัครงาน", tone: "green" },
  { value: "inbox", label: "กล่องข้อความ", tone: "gray" },
  { value: "users", label: "ผู้ดูแลระบบ", tone: "red" },
  { value: "eservice", label: "บริการพนักงาน (e-Service)", tone: "blue" },
];
/** create / update / delete / status: written by triggers (009). view / download / export: read events (016). */
export type AuditAction = "create" | "update" | "delete" | "status" | "view" | "download" | "export";
export const AUDIT_ACTION_LABEL: Record<string, string> = { create: "สร้าง", update: "แก้ไข", delete: "ลบ", status: "เปลี่ยนสถานะ", view: "เปิดอ่าน", download: "ดาวน์โหลด", export: "ส่งออกไฟล์" };
export interface AuditLogRow {
  id: number;
  created_at: string;
  actor_id: string | null;
  actor_email: string;
  category: string;
  action: string;
  entity_id: string | null;
  detail: string;
}

export type Tone = "gold" | "blue" | "green" | "red" | "gray";

export interface StatusOption<T extends string> {
  value: T;
  label: string;
  tone: Tone;
}

/** public.application_status (004) — job_applications.status */
export type ApplicationStatus = "new" | "interview" | "passed" | "rejected";
export const APPLICATION_STATUSES: StatusOption<ApplicationStatus>[] = [
  { value: "new", label: "ใหม่", tone: "gold" },
  { value: "interview", label: "นัดสัมภาษณ์", tone: "blue" },
  { value: "passed", label: "ผ่านการคัดเลือก", tone: "green" },
  { value: "rejected", label: "ไม่ผ่าน", tone: "red" },
];

/** public.submission_status (001) — contact_submissions.status */
export type SubmissionStatus = "new" | "in_progress" | "resolved" | "spam";
export const SUBMISSION_STATUSES: StatusOption<SubmissionStatus>[] = [
  { value: "new", label: "ใหม่", tone: "gold" },
  { value: "in_progress", label: "กำลังดำเนินการ", tone: "blue" },
  { value: "resolved", label: "เสร็จสิ้น", tone: "green" },
  { value: "spam", label: "สแปม", tone: "gray" },
];

/** public.complaint_status (001) — complaint_submissions.status */
export type ComplaintStatus = "new" | "reviewing" | "resolved" | "dismissed";
export const COMPLAINT_STATUSES: StatusOption<ComplaintStatus>[] = [
  { value: "new", label: "ใหม่", tone: "gold" },
  { value: "reviewing", label: "กำลังตรวจสอบ", tone: "blue" },
  { value: "resolved", label: "ดำเนินการแล้ว", tone: "green" },
  { value: "dismissed", label: "ยุติเรื่อง", tone: "gray" },
];

/** A value the list does not know (e.g. before migration 004) is shown as-is. */
export function statusOf<T extends string>(options: StatusOption<T>[], value: string): { label: string; tone: Tone } {
  return options.find((o) => o.value === value) ?? { label: value, tone: "gray" };
}

/** contact_submissions.subject CHECK (001) */
export const CONTACT_SUBJECT_LABEL: Record<string, string> = {
  business_info: "ขอข้อมูลธุรกิจในเครือ",
  sales: "ติดต่อฝ่ายขาย",
  investor: "นักลงทุนสัมพันธ์",
  office: "ติดต่อสำนักงาน",
};

/** complaint_submissions.complaint_type CHECK (001) */
export const COMPLAINT_TYPE_LABEL: Record<string, string> = {
  corruption: "ทุจริต / คอร์รัปชัน",
  ethics: "ผิดจรรยาบรรณธุรกิจ",
  harassment: "การล่วงละเมิดหรือเลือกปฏิบัติ",
  safety: "ความปลอดภัยและสิ่งแวดล้อม",
  privacy: "ข้อมูลส่วนบุคคล",
  other: "อื่นๆ",
};

/** job_positions.company_key CHECK (003, sms / tws added in 014) */
export type CompanyKey = "csh" | "cpl" | "ttn" | "sms" | "tws" | "other";
export const COMPANY_KEYS: { value: CompanyKey; label: string }[] = [
  { value: "csh", label: "เจริญสิน โฮลดิ้ง" },
  { value: "cpl", label: "ซีพีแอล กรุ๊ป" },
  { value: "ttn", label: "ทีทีเอ็น นันวูเว่น" },
  { value: "sms", label: "SMS" },
  { value: "tws", label: "ไทย ไวร์ริ่ง ซิสเต็ม" },
  { value: "other", label: "อื่นๆ" },
];

/** public.job_positions (003) */
export interface JobPositionRow {
  id: string;
  slug: string;
  sort_order: number;
  title: string;
  company_key: CompanyKey;
  company_name: string;
  urgent: boolean;
  employment_type: string | null;
  experience: string | null;
  education: string | null;
  salary: string | null;
  location: string | null;
  work_hours: string | null;
  map_query: string | null;
  responsibilities: string[];
  qualifications: string[];
  about: string | null;
  /** 014 — absent until that migration is run */
  headcount?: number | null;
  posted_at: string | null;
  published: boolean;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

/** public.job_applications (003, status type from 004) */
export interface JobApplicationRow {
  id: string;
  application_no: string;
  status: string;
  position_slug: string;
  position_title: string;
  company: string;
  full_name: string;
  email: string;
  phone: string;
  message: string | null;
  attachment_path: string | null;
  attachment_name: string | null;
  consent: boolean;
  lang: string | null;
  handled_by: string | null;
  internal_note: string | null;
  /** Reply shown on /track (011); undefined until that migration has been run */
  public_note?: string | null;
  created_at: string;
  updated_at: string;
}

/** public.calendar_announcements (002) */
export interface CalendarRow {
  id: string;
  date: string;
  title: string;
  body: string | null;
  link: string | null;
  published: boolean;
  created_at: string;
  updated_at: string;
}

/** public.contact_submissions (001) */
export interface ContactRow {
  id: string;
  ticket_no: string;
  status: string;
  full_name: string;
  company: string | null;
  email: string;
  phone: string;
  subject: string;
  message: string;
  consent: boolean;
  lang: string | null;
  handled_by: string | null;
  internal_note: string | null;
  /** Reply shown on /track (011); undefined until that migration has been run */
  public_note?: string | null;
  created_at: string;
  updated_at: string;
}

/** public.complaint_submissions (001) */
export interface ComplaintRow {
  id: string;
  ticket_no: string;
  status: string;
  complaint_type: string;
  related_company: string | null;
  is_anonymous: boolean;
  reporter_name: string | null;
  reporter_email: string | null;
  reporter_phone: string | null;
  event_date: string | null;
  event_place: string | null;
  details: string;
  consent: boolean;
  lang: string | null;
  handled_by: string | null;
  internal_note: string | null;
  /** Reply shown on /track (011); undefined until that migration has been run */
  public_note?: string | null;
  created_at: string;
  updated_at: string;
}

/** Storage bucket for resumes (003): private, staff read through signed URLs */
export const RESUME_BUCKET = "job-resumes";

const dateTime = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" });
const dateOnly = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeZone: "Asia/Bangkok" });

export const formatDateTime = (iso: string | null) => (iso ? dateTime.format(new Date(iso)) : "—");
/** For `date` columns (YYYY-MM-DD) — pinned to noon so the day never shifts */
export const formatDate = (iso: string | null) => (iso ? dateOnly.format(new Date(`${iso.slice(0, 10)}T12:00:00+07:00`)) : "—");

/** public.news_articles (006) */
export type NewsCategoryKey = "executive" | "announcements" | "activities" | "sustainability";
export const NEWS_CATEGORY_OPTIONS: { value: NewsCategoryKey; label: string }[] = [
  { value: "executive", label: "ข่าวสารผู้บริหาร" },
  { value: "announcements", label: "ประกาศบริษัท" },
  { value: "activities", label: "กิจกรรมองค์กร" },
  { value: "sustainability", label: "ความยั่งยืน" },
];

export interface NewsRow {
  id: string;
  slug: string;
  category: NewsCategoryKey;
  title_th: string;
  title_en: string | null;
  excerpt_th: string | null;
  excerpt_en: string | null;
  content_th: string;
  content_en: string | null;
  highlights: string[];
  highlights_en: string[];
  cover_image_url: string | null;
  gallery: string[];
  external_url: string | null;
  published_at: string;
  published: boolean;
  featured: boolean;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

/** public.site_contents (001) */
export interface SiteContentRow {
  id: string;
  page: string;
  key: string;
  lang: string;
  value: string;
  published: boolean;
  updated_at: string;
}

/** public.site_media (001, video types from 006) */
export interface SiteMediaRow {
  id: string;
  slot: string;
  bucket: string;
  path: string;
  mime_type: string | null;
  published: boolean;
  updated_at: string;
}
