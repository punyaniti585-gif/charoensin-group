"use client";

import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { useLanguage } from "@/components/common/LanguageSwitcher";
import {
  CONTENT_DEFAULTS,
  type CompanyKey,
  type ContentKey,
  type JobPosition,
} from "@/data/careers-data";
import { createLiveStore, onLiveWake, restGet, useLive } from "@/lib/live";
import { MIN_FILL_MS, contentHash, gatewayEnabled, postToGateway, sanitizeText } from "@/lib/submissions";

/* ==========================================================================
   Careers (browser → Supabase)
   --------------------------------------------------------------------------
   • Positions: read from `job_positions` with the PUBLIC anon key. There is
     no built-in list: the page shows "no open positions" until rows arrive.
   • Editable texts: published `site_contents` rows (page 'careers') replace
     the defaults in CONTENT_DEFAULTS.
   • Applications: the resume is uploaded to the private `job-resumes` bucket,
     then the RPC `submit_job_application` inserts the row and returns the
     application number (JOB-YYMMDD-XXXXXX).

   Everything here runs in the visitor's browser and can be bypassed. The
   rules that matter (formats, honeypot, duplicate window, per-email rate
   limit, file type / size, RLS) are enforced again in the database and the
   bucket — see supabase/migrations/003_careers.sql.
   ========================================================================== */

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const careersConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const headers = () => ({ apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` });

/* ---------------- Positions ---------------- */

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : []);
const COMPANY_KEYS: CompanyKey[] = ["csh", "cpl", "ttn", "sms", "tws", "other"];

function toPosition(r: Row): JobPosition | null {
  const slug = str(r.slug);
  const title = str(r.title);
  if (!slug || !title) return null;
  const key = COMPANY_KEYS.includes(r.company_key as CompanyKey) ? (r.company_key as CompanyKey) : "other";
  return {
    slug,
    title,
    companyKey: key,
    companyName: str(r.company_name) ?? "",
    urgent: r.urgent === true,
    employmentType: str(r.employment_type),
    experience: str(r.experience),
    education: str(r.education),
    salary: str(r.salary),
    location: str(r.location),
    workHours: str(r.work_hours),
    mapQuery: str(r.map_query),
    responsibilities: list(r.responsibilities),
    qualifications: list(r.qualifications),
    about: str(r.about),
    headcount: typeof r.headcount === "number" && r.headcount > 0 ? r.headcount : null,
    postedAt: str(r.posted_at),
  };
}

let positionsRequest: Promise<JobPosition[] | null> | null = null;
/** Do not re-ask more often than this when the tab regains focus */
const REFRESH_MIN_MS = 15_000;

/**
 * Positions with published = true (the "เปิดรับสมัคร" switch in the back
 * office). Components on one page share a request; `fresh` asks again.
 * null = keep what is shown (the last good answer, or nothing).
 */
function loadPositions(fresh = false): Promise<JobPosition[] | null> {
  if (!careersConfigured) return Promise.resolve(null);
  if (fresh) positionsRequest = null;
  positionsRequest ??= fetch(`${SUPABASE_URL}/rest/v1/job_positions?select=*&published=eq.true&order=sort_order.asc,posted_at.desc`, {
    headers: headers(),
    cache: "no-store",
  })
    .then(async (res) => {
      if (!res.ok) {
        // e.g. 401 "permission denied" = an RLS / grant problem in the database
        console.error(`[careers] job_positions: HTTP ${res.status}`, await res.text().catch(() => ""));
        return null;
      }
      const rows = (await res.json()) as unknown;
      if (!Array.isArray(rows)) return null;
      return rows.map((r) => toPosition(r as Row)).filter((p): p is JobPosition => p !== null);
    })
    .catch(() => null);
  return positionsRequest;
}

/**
 * Open positions, straight from the Supabase table — HR adds or removes a row
 * in /admin and the page follows on the next visit, without a rebuild.
 * `loading` is true until the first answer; `live` says that answer was a
 * real list (false = Supabase not configured or unreachable, list stays empty).
 */
export function useJobPositions(): { positions: JobPosition[]; live: boolean; loading: boolean } {
  const [state, setState] = useState<{ positions: JobPosition[]; live: boolean; loading: boolean }>({ positions: [], live: false, loading: true });
  useEffect(() => {
    let alive = true;
    let last = Date.now();
    const apply = (rows: JobPosition[] | null) => {
      if (!alive) return;
      // A failed refresh keeps the last good list
      setState((s) => (rows ? { positions: rows, live: true, loading: false } : { ...s, loading: false }));
    };
    loadPositions().then(apply);
    // Back in view, once a minute, or right after HR saved in another tab (force) → ask again
    const stop = onLiveWake((force) => {
      if (!force && Date.now() - last < REFRESH_MIN_MS) return;
      last = Date.now();
      loadPositions(true).then(apply);
    });
    return () => {
      alive = false;
      stop();
    };
  }, []);
  return state;
}

/** Every position opens in the viewer page, which reads the live table */
export const positionHref = (slug: string) => `/careers/view/?slug=${encodeURIComponent(slug)}`;

/* ---------------- Editable texts (site_contents) ---------------- */

type Rows = { th: Record<string, string>; en: Record<string, string> };
const NO_ROWS: Rows = { th: {}, en: {} };

const isRows = (v: unknown): v is Rows =>
  typeof v === "object" && v !== null && typeof (v as Rows).th === "object" && (v as Rows).th !== null && typeof (v as Rows).en === "object" && (v as Rows).en !== null;

/** Published careers texts, Thai and English — kept fresh like the other pages (see lib/live.ts) */
const contentStore = createLiveStore<Rows>(
  "csg-live-careers-v1",
  async () => {
    const rows = await restGet<{ key: string; lang: string; value: string }>("site_contents?select=key,lang,value&page=eq.careers&published=eq.true&lang=in.(th,en)&order=key.asc,lang.asc&limit=1000", "careers content");
    if (!rows) return null;
    const out: Rows = { th: {}, en: {} };
    for (const r of rows) {
      if (typeof r.value !== "string" || !r.value.trim()) continue;
      if (r.lang === "th" || r.lang === "en") out[r.lang][r.key] = r.value;
    }
    return out;
  },
  isRows,
);

/** One value for every language (stored under 'th') */
const SHARED_KEYS = new Set<string>(["hr.phone", "hr.email", "hr.hours"]);

/**
 * c(key, t) → the published `site_contents` value for the visitor's language,
 * else the translated built-in text. Thai and English can be edited in /admin;
 * Chinese and Japanese keep the translations built into the website. Contact
 * details (phone, e-mail, hours) are one value for everyone.
 */
export function useCareersContent() {
  const [lang] = useLanguage();
  const rows = useLive(contentStore) ?? NO_ROWS;
  return useMemo(
    () => (key: ContentKey, t: (s: string) => string) => {
      const own = (m: Record<string, string>) => (Object.prototype.hasOwnProperty.call(m, key) ? m[key] : undefined);
      const hit = SHARED_KEYS.has(key) ? own(rows.th) : lang === "th" ? own(rows.th) : lang === "en" ? own(rows.en) : undefined;
      return hit ?? t(CONTENT_DEFAULTS[key]);
    },
    [rows, lang],
  );
}

/* ---------------- Application form ---------------- */

export type ApplyErrorCode =
  | "required"
  | "email"
  | "phone"
  | "tooShort"
  | "tooLong"
  | "consent"
  | "fileType"
  | "fileSize"
  | "duplicate"
  | "rateLimited"
  | "tooFast"
  | "closed"
  | "notConfigured"
  | "failed";

/** Thai source text per error code — translated with t() where it is shown */
export const APPLY_ERRORS: Record<ApplyErrorCode, string> = {
  required: "กรุณากรอกข้อมูลช่องนี้",
  email: "รูปแบบอีเมลไม่ถูกต้อง ต้องมีเครื่องหมาย @",
  phone: "เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลัก และขึ้นต้นด้วย 0",
  tooShort: "ข้อความสั้นเกินไป",
  tooLong: "ข้อความยาวเกินกำหนด",
  consent: "กรุณาทำเครื่องหมายยินยอมก่อนส่ง",
  fileType: "รองรับเฉพาะไฟล์ PDF, JPG และ PNG",
  fileSize: "ไฟล์มีขนาดเกิน 10 MB",
  duplicate: "คุณส่งใบสมัครตำแหน่งนี้ไปแล้ว กรุณารอ 15 นาทีก่อนส่งซ้ำ",
  rateLimited: "ส่งใบสมัครครบจำนวนที่กำหนดต่อวันแล้ว กรุณาลองใหม่ในวันถัดไป",
  tooFast: "ส่งเร็วเกินไป กรุณาตรวจสอบข้อมูลแล้วลองอีกครั้ง",
  closed: "ตำแหน่งนี้ปิดรับสมัครแล้ว",
  notConfigured: "ระบบรับสมัครออนไลน์ยังไม่เปิดใช้งาน กรุณาติดต่อฝ่ายทรัพยากรบุคคล",
  failed: "ส่งใบสมัครไม่สำเร็จ กรุณาลองอีกครั้ง",
};

export const APPLY_LIMITS = { name: 120, email: 254, message: 2000 } as const;
export const RESUME_MAX_BYTES = 10 * 1024 * 1024;
/** PDF and pictures only — a Word file can carry a macro (decided 2026-12-18) */
export const RESUME_ACCEPT = ".pdf,.jpg,.jpeg,.png";
const RESUME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
/** Exactly 10 digits, starting with 0 */
const PHONE_RE = /^0\d{9}$/;

export const applySchema = z.object({
  name: z
    .string()
    .transform((v) => sanitizeText(v))
    .pipe(z.string().min(1, "required").min(2, "tooShort").max(APPLY_LIMITS.name, "tooLong")),
  email: z
    .string()
    .transform((v) => v.trim().toLowerCase())
    .pipe(z.string().min(1, "required").max(APPLY_LIMITS.email, "tooLong").includes("@", "email").regex(EMAIL_RE, "email")),
  // No normalising: spaces, dashes or +66 are errors the applicant sees at once
  phone: z
    .string()
    .transform((v) => v.trim())
    .pipe(z.string().min(1, "required").regex(PHONE_RE, "phone")),
  message: z
    .string()
    .transform((v) => sanitizeText(v, true))
    .pipe(z.string().max(APPLY_LIMITS.message, "tooLong")),
  consent: z.literal(true, "consent"),
});

export type ApplyInput = z.input<typeof applySchema>;
export type ApplyData = z.output<typeof applySchema>;
export type ApplyField = keyof ApplyInput | "resume";

const FIELD_CODES: ApplyErrorCode[] = ["required", "email", "phone", "tooShort", "tooLong", "consent"];

/** First error per field (all fields, or just `only`) */
export function applyErrors(values: unknown, only?: keyof ApplyInput): Partial<Record<ApplyField, ApplyErrorCode>> {
  const parsed = applySchema.safeParse(values);
  const out: Partial<Record<ApplyField, ApplyErrorCode>> = {};
  if (parsed.success) return out;
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "") as keyof ApplyInput;
    if (!key || out[key] || (only && key !== only)) continue;
    out[key] = FIELD_CODES.includes(issue.message as ApplyErrorCode) ? (issue.message as ApplyErrorCode) : "required";
  }
  return out;
}

const fileExt = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

/** Client-side file check; the bucket enforces the same limits */
export function resumeError(file: File | null): ApplyErrorCode | undefined {
  if (!file) return undefined;
  if (!(fileExt(file.name) in RESUME_TYPES)) return "fileType";
  if (file.size > RESUME_MAX_BYTES) return "fileSize";
  return undefined;
}

/* ---------------- Anti-spam (client side — UX only, see header) ---------------- */

const SEEN_KEY = "csg-applications";
const WINDOW_MS = 15 * 60 * 1000;
/** Local brake: at most 5 applications from one browser per day */
const DAY_MS = 24 * 60 * 60 * 1000;
const DAILY_MAX = 5;

type Seen = { h: string; t: number };

function readSeen(): Seen[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]") as Seen[];
    const now = Date.now();
    return Array.isArray(raw) ? raw.filter((s) => now - s.t < DAY_MS) : [];
  } catch {
    return [];
  }
}

function rememberSeen(h: string) {
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify([...readSeen(), { h, t: Date.now() }].slice(-20)));
  } catch {
    /* private mode / storage full: the database still enforces the limits */
  }
}

/* ---------------- Transport ---------------- */

export type ApplyResult = { ok: true; applicationNo: string } | { ok: false; error: ApplyErrorCode };

interface Guard {
  /** Honeypot field value — humans leave it empty */
  honeypot: string;
  /** Date.now() when the form was first shown */
  startedAt: number;
}

/** Why a submission failed, in the console — never the form contents */
function logFailure(reason: string, detail?: unknown) {
  console.error(`[submit_job_application] failed: ${reason}`, detail ?? "");
}

async function uploadResume(file: File): Promise<{ path: string } | null> {
  const ext = fileExt(file.name);
  const now = new Date();
  const path = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${ext}`;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/job-resumes/${path}`, {
    method: "POST",
    headers: { ...headers(), "Content-Type": RESUME_TYPES[ext] ?? "application/octet-stream", "x-upsert": "false" },
    body: file,
  });
  if (!res.ok) {
    logFailure(`resume upload responded HTTP ${res.status}`, await res.text().catch(() => ""));
    return null;
  }
  return { path };
}

export async function submitApplication(
  position: Pick<JobPosition, "slug">,
  data: ApplyData,
  resume: File | null,
  guard: Guard,
  lang: string,
): Promise<ApplyResult> {
  if (guard.honeypot.trim() !== "") {
    logFailure("the hidden anti-bot field was filled (browser autofill or a password manager can do this)");
    return { ok: false, error: "failed" };
  }
  if (Date.now() - guard.startedAt < MIN_FILL_MS) {
    logFailure(`sent less than ${MIN_FILL_MS / 1000}s after the form appeared`);
    return { ok: false, error: "tooFast" };
  }
  const fileIssue = resumeError(resume);
  if (fileIssue) return { ok: false, error: fileIssue };

  const hash = await contentHash([data.email, position.slug]);
  const seen = readSeen();
  if (seen.some((s) => s.h === hash && Date.now() - s.t < WINDOW_MS)) {
    logFailure("same position already applied for from this browser in the last 15 minutes");
    return { ok: false, error: "duplicate" };
  }
  if (seen.length >= DAILY_MAX) {
    logFailure("daily limit reached in this browser");
    return { ok: false, error: "rateLimited" };
  }
  if (!careersConfigured) {
    logFailure("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY were not set when the site was built");
    return { ok: false, error: "notConfigured" };
  }

  if (gatewayEnabled) {
    // The Edge Function checks the captcha and the file, stores the resume and creates the application
    const sent = await postToGateway(
      "job",
      { position_slug: position.slug, full_name: data.name, email: data.email, phone: data.phone, message: data.message || null, consent: data.consent, lang, website: guard.honeypot },
      resume,
    );
    if (sent.ok) {
      rememberSeen(hash);
      return { ok: true, applicationNo: sent.ticket };
    }
    logFailure(`the submit function answered "${sent.code}"`);
    if (sent.code === "duplicate") rememberSeen(hash);
    const known: Record<string, ApplyErrorCode> = { duplicate: "duplicate", rate_limited: "rateLimited", position_closed: "closed", file_type: "fileType", file_size: "fileSize" };
    return { ok: false, error: known[sent.code] ?? "failed" };
  }

  try {
    const uploaded = resume ? await uploadResume(resume) : null;
    if (resume && !uploaded) return { ok: false, error: "failed" };

    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_job_application`, {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify({
        payload: {
          position_slug: position.slug,
          full_name: data.name,
          email: data.email,
          phone: data.phone,
          message: data.message || null,
          attachment_path: uploaded?.path ?? null,
          attachment_name: resume ? sanitizeText(resume.name).slice(0, 200) : null,
          consent: data.consent,
          lang,
          website: guard.honeypot,
        },
      }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { message?: string; code?: string } | null;
      const message = body?.message ?? "";
      logFailure(`Supabase responded HTTP ${res.status}`, { code: body?.code, message });
      if (message.includes("duplicate")) {
        rememberSeen(hash);
        return { ok: false, error: "duplicate" };
      }
      if (message.includes("rate_limited")) return { ok: false, error: "rateLimited" };
      if (message.includes("position_closed")) return { ok: false, error: "closed" };
      return { ok: false, error: "failed" };
    }
    const applicationNo = (await res.json()) as unknown;
    if (typeof applicationNo !== "string" || !applicationNo) {
      logFailure("Supabase answered without an application number", applicationNo);
      return { ok: false, error: "failed" };
    }
    rememberSeen(hash);
    return { ok: true, applicationNo };
  } catch (error) {
    logFailure("network error — the request did not reach Supabase", error);
    return { ok: false, error: "failed" };
  }
}
