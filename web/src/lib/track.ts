/* ==========================================================================
   Public status tracking (/track) — browser → Supabase
   --------------------------------------------------------------------------
   The site is a static export, so there is no API route of our own: the
   browser calls the Postgres function `track_status(ref)` with the PUBLIC
   anon key (supabase/migrations/011_public_status_tracking.sql). That
   function decides what may leave the database — kind, a public status, two
   dates and the staff's public note. No name, e-mail, phone or message.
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
}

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

export async function trackStatus(input: string): Promise<TrackResult> {
  const ref = normalizeRef(input);
  if (!isValidRef(ref)) return { state: "invalid" };
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return { state: "unavailable" };

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/track_status`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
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
    const steps: readonly string[] = TRACK_STEPS[kind];
    const status = steps.includes(text(row.status)) ? text(row.status) : steps[0];
    return {
      state: "found",
      record: {
        kind,
        ref: text(row.ref) || ref,
        status,
        step: steps.indexOf(status),
        createdAt: text(row.created_at),
        updatedAt: text(row.updated_at) || text(row.created_at),
        note: text(row.note).trim() || null,
      },
    };
  } catch (error) {
    console.error("[track_status] network error", error);
    return { state: "unavailable" };
  }
}
