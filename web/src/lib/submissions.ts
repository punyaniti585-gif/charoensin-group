import { z } from "zod";
import { TURNSTILE_SITE_KEY, getTurnstileToken } from "@/lib/turnstile";

/* ==========================================================================
   Contact + whistleblowing submissions (browser → Supabase)
   --------------------------------------------------------------------------
   The site is a static export, so there is no server of our own: the browser
   calls a Postgres function (`submit_contact` / `submit_complaint`, see
   supabase/migrations/001_init_cms_and_contact.sql) with the PUBLIC anon key.
   The function validates again, inserts, and returns the ticket number — the
   `anon` role never gets SELECT on the tables.

   Everything in this file runs in the visitor's browser and can be bypassed.
   It exists for good UX and to stop casual spam; the rules that matter
   (lengths, formats, honeypot, 15-minute duplicate window, RLS) are enforced
   again in the database. Never put a service-role key in a NEXT_PUBLIC_ var.
   ========================================================================== */

/** Stable keys stored in the database — same order as the i18n arrays */
export const CONTACT_SUBJECTS = ["business_info", "sales", "investor", "office"] as const;
export const COMPLAINT_TYPES = ["corruption", "ethics", "harassment", "safety", "privacy", "other"] as const;

export type ContactSubject = (typeof CONTACT_SUBJECTS)[number];
export type ComplaintType = (typeof COMPLAINT_TYPES)[number];

/** Error codes; each one is a key of `errors` in src/i18n/contact.ts */
export type FormErrorCode =
  | "required"
  | "email"
  | "phone"
  | "tooShort"
  | "tooLong"
  | "select"
  | "consent"
  | "date"
  | "contactRequired"
  | "duplicate"
  | "tooFast"
  | "notConfigured"
  | "failed";

export const LIMITS = {
  name: 120,
  company: 160,
  email: 254,
  phone: 20,
  place: 200,
  message: 3000,
  details: 5000,
} as const;

/* ---------------- Sanitising ---------------- */

/**
 * Plain text only: drops HTML / script tags, stray angle brackets and control
 * characters, and trims. React already escapes on render — this keeps markup
 * out of the database and out of the notification emails.
 */
export function sanitizeText(input: string, multiline = false): string {
  let s = input
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  s = multiline
    ? s.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n")
    : s.replace(/\s+/g, " ");
  return s.trim();
}

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
/** Thai local (0 + 8–9 digits) or international (+ and 8–15 digits) */
const PHONE_RE = /^(?:\+[1-9]\d{7,14}|0\d{8,9})$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const normalizePhone = (v: string) => v.replace(/[\s\-.()]/g, "");

/* ---------------- Schemas ---------------- */

const line = (min: number, max: number) =>
  z
    .string()
    .transform((v) => sanitizeText(v))
    .pipe(
      (min > 0 ? z.string().min(1, "required") : z.string()).min(min, "tooShort").max(max, "tooLong"),
    );

const block = (min: number, max: number) =>
  z
    .string()
    .transform((v) => sanitizeText(v, true))
    .pipe(z.string().min(1, "required").min(min, "tooShort").max(max, "tooLong"));

const email = z
  .string()
  .transform((v) => v.trim().toLowerCase())
  .pipe(z.string().min(1, "required").max(LIMITS.email, "tooLong").regex(EMAIL_RE, "email"));

const phone = z
  .string()
  .transform(normalizePhone)
  .pipe(z.string().min(1, "required").max(LIMITS.phone, "phone").regex(PHONE_RE, "phone"));

const optional = <T extends z.ZodType>(schema: T) => z.union([z.literal("").transform(() => ""), schema]);

export const contactSchema = z.object({
  name: line(2, LIMITS.name),
  company: optional(line(0, LIMITS.company)),
  email,
  phone,
  subject: z.enum(CONTACT_SUBJECTS, "select"),
  message: block(10, LIMITS.message),
  consent: z.literal(true, "consent"),
});

export const complaintSchema = z
  .object({
    type: z.enum(COMPLAINT_TYPES, "select"),
    company: optional(line(0, LIMITS.company)),
    anonymous: z.boolean(),
    firstName: optional(line(0, LIMITS.name)),
    lastName: optional(line(0, LIMITS.name)),
    email: optional(email),
    phone: optional(phone),
    eventDate: optional(z.string().regex(DATE_RE, "date")),
    place: optional(line(0, LIMITS.place)),
    details: block(20, LIMITS.details),
    confirmTruth: z.literal(true, "consent"),
    consent: z.literal(true, "consent"),
  })
  .superRefine((v, ctx) => {
    if (v.eventDate && new Date(`${v.eventDate}T00:00:00`).getTime() > Date.now()) {
      ctx.addIssue({ code: "custom", path: ["eventDate"], message: "date" });
    }
    if (v.anonymous) return;
    if (!v.firstName) ctx.addIssue({ code: "custom", path: ["firstName"], message: "required" });
    if (!v.email && !v.phone) ctx.addIssue({ code: "custom", path: ["email"], message: "contactRequired" });
  });

export type ContactInput = z.input<typeof contactSchema>;
export type ContactData = z.output<typeof contactSchema>;
export type ComplaintInput = z.input<typeof complaintSchema>;
export type ComplaintData = z.output<typeof complaintSchema>;

const CODES: FormErrorCode[] = ["required", "email", "phone", "tooShort", "tooLong", "select", "consent", "date", "contactRequired"];

/** First error per field, as an i18n error code */
export function fieldErrors<T extends string>(error: z.ZodError): Partial<Record<T, FormErrorCode>> {
  const out: Partial<Record<T, FormErrorCode>> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "") as T;
    if (!key || out[key]) continue;
    out[key] = CODES.includes(issue.message as FormErrorCode) ? (issue.message as FormErrorCode) : "required";
  }
  return out;
}

/**
 * Complaint errors per field. Zod skips `superRefine` while any single field
 * is still invalid, so the cross-field rules (named reports need a name and a
 * way to reply; no future dates) are repeated here — the step-by-step form
 * needs them before the later steps are filled in.
 */
export function complaintErrors(values: unknown): Partial<Record<keyof ComplaintInput, FormErrorCode>> {
  const parsed = complaintSchema.safeParse(values);
  const out = parsed.success ? {} : fieldErrors<keyof ComplaintInput>(parsed.error);
  const v = (values ?? {}) as Partial<Record<keyof ComplaintInput, unknown>>;
  const text = (x: unknown) => (typeof x === "string" ? sanitizeText(x) : "");
  if (v.anonymous === false) {
    if (!out.firstName && !text(v.firstName)) out.firstName = "required";
    if (!out.email && !out.phone && !text(v.email) && !text(v.phone)) out.email = "contactRequired";
  }
  const date = text(v.eventDate);
  if (!out.eventDate && DATE_RE.test(date) && new Date(`${date}T00:00:00`).getTime() > Date.now()) out.eventDate = "date";
  return out;
}

/* ---------------- Anti-spam (client side — UX only, see header) ---------------- */

export const MIN_FILL_MS = 3000;
export const DUPLICATE_WINDOW_MS = 15 * 60 * 1000;
const SEEN_KEY = "csg-submissions";

type Kind = "contact" | "complaint";
type Seen = { k: Kind; h: string; t: number };

/** SHA-256 (hex) of the normalised content — the same recipe as the database */
export async function contentHash(parts: (string | null | undefined)[]): Promise<string> {
  const text = parts.map((p) => (p ?? "").toLowerCase().replace(/\s+/g, " ").trim()).join("|");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function readSeen(): Seen[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]") as Seen[];
    const now = Date.now();
    return Array.isArray(raw) ? raw.filter((s) => now - s.t < DUPLICATE_WINDOW_MS) : [];
  } catch {
    return [];
  }
}

function rememberSeen(k: Kind, h: string) {
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify([...readSeen(), { k, h, t: Date.now() }].slice(-20)));
  } catch {
    /* private mode / storage full: the database still blocks duplicates */
  }
}

/* ---------------- Captcha (Cloudflare Turnstile) ----------------
   On only when the site is built with NEXT_PUBLIC_TURNSTILE_SITE_KEY. The
   token is sent as `captcha_token` and verified server-side by the Edge
   Function `submit` — a token checked only in the browser protects nothing. */

let captchaProvider: (() => Promise<string | null>) | null = TURNSTILE_SITE_KEY ? getTurnstileToken : null;
/** Tests can swap the provider */
export function setCaptchaProvider(fn: (() => Promise<string | null>) | null) {
  captchaProvider = fn;
}

/* ---------------- Transport ---------------- */

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** False until the two public env vars are set — forms then show the fallback */
export const submissionsConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/* ---------------- Gateway (Edge Function `submit`) ----------------
   With a Turnstile site key the forms no longer talk to the database
   themselves: they post to the Edge Function, which checks the captcha,
   limits each address, checks the resume and then calls the same database
   functions (supabase/functions/submit). Without the key the forms use the
   direct path below, as before — that path stops working once migration 018
   has been run, so the key and 018 go together. */

export const gatewayEnabled = Boolean(TURNSTILE_SITE_KEY && SUPABASE_URL && SUPABASE_ANON_KEY);

export type GatewayResult = { ok: true; ticket: string } | { ok: false; code: string };

/** Posts one form to the Edge Function. `code` is the function's error code, or "captcha" / "network". */
export async function postToGateway(kind: "contact" | "complaint" | "job", payload: Record<string, unknown>, resume?: File | null): Promise<GatewayResult> {
  let token: string | null = null;
  try {
    token = captchaProvider ? await captchaProvider() : null;
  } catch {
    token = null;
  }
  if (!token) return { ok: false, code: "captcha" };

  let body: BodyInit;
  const headers: Record<string, string> = { apikey: SUPABASE_ANON_KEY };
  if (resume) {
    const form = new FormData();
    form.set("kind", kind);
    form.set("payload", JSON.stringify(payload));
    form.set("captcha_token", token);
    form.set("resume", resume);
    body = form; // the browser sets the multipart boundary itself
  } else {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify({ kind, payload, captcha_token: token });
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/submit`, { method: "POST", headers, body });
    const answer = (await res.json().catch(() => null)) as { ticket?: unknown; error?: unknown } | null;
    if (res.ok && typeof answer?.ticket === "string" && answer.ticket) return { ok: true, ticket: answer.ticket };
    return { ok: false, code: typeof answer?.error === "string" ? answer.error : `http_${res.status}` };
  } catch {
    return { ok: false, code: "network" };
  }
}

export type SubmitResult = { ok: true; ticket: string } | { ok: false; error: FormErrorCode };

interface Guard {
  /** Honeypot field value — humans leave it empty */
  honeypot: string;
  /** performance.now() / Date.now() when the form was first shown */
  startedAt: number;
}

/** Why a submission failed, in the console — never the form contents */
function logFailure(fn: string, reason: string, detail?: unknown) {
  console.error(`[${fn}] submission failed: ${reason}`, detail ?? "");
}

async function callRpc(fn: string, kind: Kind, hash: string, payload: Record<string, unknown>, guard: Guard): Promise<SubmitResult> {
  if (guard.honeypot.trim() !== "") {
    logFailure(fn, "the hidden anti-bot field was filled (browser autofill or a password manager can do this)");
    return { ok: false, error: "failed" };
  }
  if (Date.now() - guard.startedAt < MIN_FILL_MS) {
    logFailure(fn, `sent less than ${MIN_FILL_MS / 1000}s after the form appeared`);
    return { ok: false, error: "tooFast" };
  }
  if (readSeen().some((s) => s.k === kind && s.h === hash)) {
    logFailure(fn, "same content already sent from this browser in the last 15 minutes");
    return { ok: false, error: "duplicate" };
  }
  if (!submissionsConfigured) {
    logFailure(fn, "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY were not set when the site was built");
    return { ok: false, error: "notConfigured" };
  }

  if (gatewayEnabled) {
    const sent = await postToGateway(kind, { ...payload, website: guard.honeypot });
    if (sent.ok) {
      rememberSeen(kind, hash);
      return { ok: true, ticket: sent.ticket };
    }
    logFailure(fn, `the submit function answered "${sent.code}"`);
    if (sent.code === "duplicate") {
      rememberSeen(kind, hash);
      return { ok: false, error: "duplicate" };
    }
    return { ok: false, error: sent.code === "rate_limited" ? "tooFast" : "failed" };
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        payload: { ...payload, content_hash: hash, website: guard.honeypot },
      }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { message?: string; code?: string; details?: string; hint?: string } | null;
      const message = body?.message ?? "";
      logFailure(fn, `Supabase responded HTTP ${res.status}`, { code: body?.code, message, details: body?.details, hint: body?.hint });
      if (message.includes("duplicate")) {
        rememberSeen(kind, hash);
        return { ok: false, error: "duplicate" };
      }
      return { ok: false, error: "failed" };
    }
    const ticket = (await res.json()) as unknown;
    if (typeof ticket !== "string" || !ticket) {
      logFailure(fn, "Supabase answered without a ticket number", ticket);
      return { ok: false, error: "failed" };
    }
    rememberSeen(kind, hash);
    return { ok: true, ticket };
  } catch (error) {
    logFailure(fn, "network error — the request did not reach Supabase (offline, blocked by an extension, or wrong URL)", error);
    return { ok: false, error: "failed" };
  }
}

export async function submitContact(data: ContactData, guard: Guard, lang: string): Promise<SubmitResult> {
  const hash = await contentHash([data.email, data.subject, data.message]);
  return callRpc(
    "submit_contact",
    "contact",
    hash,
    {
      full_name: data.name,
      company: data.company || null,
      email: data.email,
      phone: data.phone,
      subject: data.subject,
      message: data.message,
      consent: data.consent,
      lang,
    },
    guard,
  );
}

export async function submitComplaint(data: ComplaintData, guard: Guard, lang: string): Promise<SubmitResult> {
  const hash = await contentHash([data.type, data.company, data.details]);
  const named = !data.anonymous;
  return callRpc(
    "submit_complaint",
    "complaint",
    hash,
    {
      complaint_type: data.type,
      related_company: data.company || null,
      is_anonymous: data.anonymous,
      // Anonymous reports never carry identity fields, even if they were typed
      reporter_name: named ? [data.firstName, data.lastName].filter(Boolean).join(" ") || null : null,
      reporter_email: named ? data.email || null : null,
      reporter_phone: named ? data.phone || null : null,
      event_date: data.eventDate || null,
      event_place: data.place || null,
      details: data.details,
      consent: data.consent,
      lang,
    },
    guard,
  );
}
