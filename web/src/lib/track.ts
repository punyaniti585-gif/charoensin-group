/* ==========================================================================
   Public status tracking (/track) — browser → Supabase
   --------------------------------------------------------------------------
   The site is a static export, so there is no API route of our own: the
   browser calls the Postgres function `track_status(ref)` with the PUBLIC
   anon key (supabase/migrations/011_public_status_tracking.sql). That
   function decides what may leave the database — kind, a public status, two
   dates and the staff's public note. No name, e-mail, phone or message.
   `track_lookup(name, contact)` (migration 012) finds the reference numbers
   of someone who lost theirs; it too returns no personal data.
   ========================================================================== */

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export type TrackKind = "job" | "contact" | "complaint";

/** Public statuses, in timeline order, per kind (the database maps the internal ones onto these) */
export const TRACK_STEPS = {
  job: ["new", "interview", "decided"],
  contact: ["new", "in_progress", "resolved"],
  complaint: ["new", "reviewing", "closed"],
} as const satisfies Record<TrackKind, readonly string[]>;

export interface TrackRecord {
  kind: TrackKind;
  ref: string;
  status: string;
  /** 0-based position of `status` in TRACK_STEPS[kind] */
  step: number;
  createdAt: string;
  updatedAt: string;
  note: string | null;
  /** Job application that was not successful — shown as "consideration ended" (migration 012) */
  ended: boolean;
}

/** One row of a search by name: enough to pick the right one, nothing personal */
export interface TrackMatch {
  kind: TrackKind;
  ref: string;
  /** Job position title; null for contact messages */
  title: string | null;
  status: string;
  ended: boolean;
  createdAt: string;
}

export type TrackLookupResult =
  | { state: "matches"; items: TrackMatch[] }
  | { state: "noMatch" }
  | { state: "invalidName" }
  | { state: "throttled" }
  | { state: "unavailable" };

export type TrackResult =
  | { state: "found"; record: TrackRecord }
  | { state: "notFound" }
  | { state: "invalid" }
  | { state: "unavailable" };

/** PREFIX-YYMMDD-XXXXXX, tail from the alphabet of new_ticket_no() (no 0/O/1/I) */
const REF_RE = /^(JOB|CT|WB)-\d{6}-[2-9A-HJ-NP-Z]{6}$/;

/** Upper-case, no spaces, any dash look-alike → "-" */
export const normalizeRef = (value: string | null | undefined) =>
  (value ?? "")
    .toUpperCase()
    .replace(/[‐-―−_]/g, "-")
    .replace(/\s+/g, "")
    .slice(0, 24);

export const isValidRef = (value: string) => REF_RE.test(value);

/** Link to /track, optionally with the number already filled in */
export const trackHref = (ref?: string | null) => (ref ? `/track/?ref=${encodeURIComponent(ref)}` : "/track/");

const text = (v: unknown) => (typeof v === "string" ? v : "");

/** The database's public status → a step of TRACK_STEPS. 'ended' sits on the last job step. */
function resolveStatus(kind: TrackKind, raw: string) {
  const steps: readonly string[] = TRACK_STEPS[kind];
  const ended = kind === "job" && raw === "ended";
  const status = ended ? steps[steps.length - 1] : steps.includes(raw) ? raw : steps[0];
  return { status, step: steps.indexOf(status), ended };
}

const headers = () => ({
  "Content-Type": "application/json",
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
});

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
const PHONE_RE = /^(\+[1-9]\d{7,14}|0\d{8,9})$/;

export const normalizeName = (value: string) => value.trim().replace(/\s+/g, " ").slice(0, 120);
/** Phone numbers lose spaces, dashes, dots and brackets; e-mails are only trimmed */
export const normalizeContact = (value: string) => {
  const v = value.trim().slice(0, 254);
  return v.includes("@") ? v : v.replace(/[\s\-.()]/g, "");
};
export const isValidContact = (value: string) => EMAIL_RE.test(value) || PHONE_RE.test(value);

/** Search by full name + the phone number or e-mail used when submitting (both must match) */
export async function trackLookup(nameInput: string, contactInput: string): Promise<TrackLookupResult> {
  const name = normalizeName(nameInput);
  const contact = normalizeContact(contactInput);
  if (name.length < 2 || !isValidContact(contact)) return { state: "invalidName" };
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return { state: "unavailable" };

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/track_lookup`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ p_name: name, p_contact: contact }),
    });
    if (!res.ok) {
      console.error(`[track_lookup] Supabase responded HTTP ${res.status} (has migration 012 been run?)`);
      return { state: "unavailable" };
    }
    const body = (await res.json()) as { throttled?: unknown; items?: unknown } | null;
    if (!body || typeof body !== "object") return { state: "unavailable" };
    if (body.throttled === true) return { state: "throttled" };

    const items: TrackMatch[] = [];
    for (const raw of Array.isArray(body.items) ? body.items : []) {
      const row = raw as Record<string, unknown>;
      const kind = text(row.kind) as TrackKind;
      const ref = text(row.ref);
      if (!(kind in TRACK_STEPS) || !isValidRef(ref)) continue;
      const { status, ended } = resolveStatus(kind, text(row.status));
      items.push({ kind, ref, title: text(row.title).trim() || null, status, ended, createdAt: text(row.created_at) });
    }
    return items.length ? { state: "matches", items } : { state: "noMatch" };
  } catch (error) {
    console.error("[track_lookup] network error", error);
    return { state: "unavailable" };
  }
}

export async function trackStatus(input: string): Promise<TrackResult> {
  const ref = normalizeRef(input);
  if (!isValidRef(ref)) return { state: "invalid" };
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return { state: "unavailable" };

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/track_status`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ ref }),
    });
    if (!res.ok) {
      console.error(`[track_status] Supabase responded HTTP ${res.status} (has migration 011 been run?)`);
      return { state: "unavailable" };
    }
    const row = (await res.json()) as Record<string, unknown> | null;
    if (!row || typeof row !== "object") return { state: "notFound" };

    const kind = text(row.kind) as TrackKind;
    if (!(kind in TRACK_STEPS)) return { state: "unavailable" };
    const { status, step, ended } = resolveStatus(kind, text(row.status));
    return {
      state: "found",
      record: {
        kind,
        ref: text(row.ref) || ref,
        status,
        step,
        createdAt: text(row.created_at),
        updatedAt: text(row.updated_at) || text(row.created_at),
        note: text(row.note).trim() || null,
        ended,
      },
    };
  } catch (error) {
    console.error("[track_status] network error", error);
    return { state: "unavailable" };
  }
}
