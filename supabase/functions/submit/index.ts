// ==========================================================================
// submit — the one door for the three public forms
// --------------------------------------------------------------------------
// NOT DEPLOYED YET. See docs/security-phase3-setup.md for the order of steps.
//
// The website used to call submit_contact / submit_complaint /
// submit_job_application straight from the browser with the public key, and
// to upload a resume straight into the "job-resumes" bucket. Nothing could
// tell a person from a script, or one sender from another. This function
// sits in front of all of that:
//
//   1. Origin     only the site's own addresses may call it from a browser
//   2. Per-IP     a few submissions per hour per address (table
//                 submit_rate_limits, migration 017). Only a keyed hash of
//                 the address is stored, for a day, and never next to a
//                 submission — a whistleblowing report still carries no IP.
//   3. Turnstile  the token from the form is verified with Cloudflare
//   4. Resume     size and the file's real first bytes are checked here
//                 (PDF, JPG, PNG only); the file is stored under a random
//                 name with the service role
//   5. Database   the same RPCs as before do the insert, with all their own
//                 checks (lengths, formats, honeypot, duplicates)
//
// Once this is live and the website sends its forms here, migration 018
// closes the direct ways in.
//
// Secrets (supabase secrets set NAME=value) — never in the website's env:
//   TURNSTILE_SECRET_KEY   secret key of the Turnstile widget
//   ALLOWED_ORIGINS        comma separated, e.g.
//                          https://charoensin-group.vercel.app,https://www.charoensingroup.com
//   RATE_LIMIT_SALT        any long random string (keys the IP hash)
// Provided by Supabase automatically: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
//
// Deploy with JWT verification off (visitors have no session; the Origin
// check, the rate limit and Turnstile are the gate):
//   supabase functions deploy submit --no-verify-jwt
//
// No imports on purpose: plain fetch against the project's own REST and
// Storage APIs, so there is nothing to keep up to date.
// ==========================================================================

type Kind = "contact" | "complaint" | "job";

const env = (name: string) => Deno.env.get(name) ?? "";

/** The RPC behind each form, the fields it accepts, and its hourly limit per address */
const FORMS: Record<Kind, { rpc: string; fields: string[]; perHour: number }> = {
  contact: {
    rpc: "submit_contact",
    fields: ["full_name", "company", "email", "phone", "subject", "message", "consent", "lang", "website"],
    perHour: 5,
  },
  complaint: {
    rpc: "submit_complaint",
    fields: ["complaint_type", "related_company", "is_anonymous", "reporter_name", "reporter_email", "reporter_phone", "event_date", "event_place", "details", "consent", "lang", "website"],
    perHour: 5,
  },
  job: {
    rpc: "submit_job_application",
    fields: ["position_slug", "full_name", "email", "phone", "message", "consent", "lang", "website"],
    perHour: 10,
  },
};

const RESUME_BUCKET = "job-resumes";
const RESUME_MAX_BYTES = 10 * 1024 * 1024;
/** Whole request: the resume plus the form fields */
const BODY_MAX_BYTES = RESUME_MAX_BYTES + 256 * 1024;
const JSON_MAX_BYTES = 64 * 1024;

/** Error codes the website understands (web/src/lib/submissions.ts, careers.ts) */
type ErrorCode = "origin" | "invalid" | "captcha" | "rate_limited" | "duplicate" | "busy" | "position_closed" | "file_type" | "file_size" | "not_configured" | "failed";

const STATUS: Record<ErrorCode, number> = {
  origin: 403,
  invalid: 400,
  captcha: 403,
  rate_limited: 429,
  duplicate: 409,
  busy: 503,
  position_closed: 409,
  file_type: 415,
  file_size: 413,
  not_configured: 503,
  failed: 500,
};

const allowedOrigins = () =>
  env("ALLOWED_ORIGINS")
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = { Vary: "Origin" };
  if (origin && allowedOrigins().includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "content-type, apikey, authorization";
    headers["Access-Control-Max-Age"] = "600";
  }
  return headers;
}

const reply = (origin: string | null, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });

const fail = (origin: string | null, code: ErrorCode) => reply(origin, STATUS[code], { error: code });

/** The visitor's address as the platform reports it (first hop), or "" */
function clientIp(req: Request): string {
  const direct = (req.headers.get("cf-connecting-ip") ?? "").trim();
  if (direct) return direct;
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
}

/** HMAC-SHA256(salt, value) as hex — the address itself is never stored */
async function keyedHash(salt: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(salt), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const serviceHeaders = () => {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  return { apikey: key, Authorization: `Bearer ${key}` };
};
const apiBase = () => env("SUPABASE_URL").replace(/\/+$/, "");

async function rpc(name: string, args: Record<string, unknown>): Promise<{ ok: true; data: unknown } | { ok: false; message: string; code: string }> {
  const res = await fetch(`${apiBase()}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { ...serviceHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (res.ok) return { ok: true, data: await res.json().catch(() => null) };
  const body = (await res.json().catch(() => null)) as { message?: string; code?: string } | null;
  return { ok: false, message: body?.message ?? "", code: body?.code ?? String(res.status) };
}

async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  const form = new URLSearchParams({ secret: env("TURNSTILE_SECRET_KEY"), response: token });
  if (ip) form.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
    if (!res.ok) return false;
    const body = (await res.json()) as { success?: boolean };
    return body.success === true;
  } catch {
    return false;
  }
}

/** The format the file's first bytes say it is — the name and the declared type are not trusted */
function sniffResume(bytes: Uint8Array): { ext: "pdf" | "jpg" | "png"; mime: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes.length < 8) return null;
  if (ascii(0, 5) === "%PDF-") return { ext: "pdf", mime: "application/pdf" };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG" && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return { ext: "png", mime: "image/png" };
  return null;
}

async function storeResume(file: File): Promise<{ ok: true; path: string; ext: string } | { ok: false; code: ErrorCode }> {
  if (file.size === 0 || file.size > RESUME_MAX_BYTES) return { ok: false, code: "file_size" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffResume(bytes);
  if (!kind) return { ok: false, code: "file_type" };
  const now = new Date();
  const path = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${kind.ext}`;
  const res = await fetch(`${apiBase()}/storage/v1/object/${RESUME_BUCKET}/${path}`, {
    method: "POST",
    headers: { ...serviceHeaders(), "Content-Type": kind.mime, "x-upsert": "false" },
    body: bytes,
  });
  if (!res.ok) {
    console.error("submit: resume upload failed, HTTP", res.status);
    return { ok: false, code: "failed" };
  }
  return { ok: true, path, ext: kind.ext };
}

async function removeResume(path: string) {
  await fetch(`${apiBase()}/storage/v1/object/${RESUME_BUCKET}/${path}`, { method: "DELETE", headers: serviceHeaders() }).catch(() => {});
}

/** Only the fields the form has — anything else in the request is dropped */
function pick(source: unknown, fields: string[]): Record<string, unknown> | null {
  if (typeof source !== "object" || source === null || Array.isArray(source)) return null;
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const v = (source as Record<string, unknown>)[f];
    if (v === undefined) continue;
    if (v !== null && typeof v !== "string" && typeof v !== "boolean") return null;
    out[f] = v;
  }
  return out;
}

/** What the database said → the code the form shows */
function errorCode(message: string, code: string): ErrorCode {
  if (message.includes("duplicate")) return "duplicate";
  if (message.includes("rate_limited")) return "rate_limited";
  if (message.includes("position_closed")) return "position_closed";
  if (message.includes("busy")) return "busy";
  // rejected = honeypot; 23514 / 23502 / 22xxx = a value the checks refuse
  if (message.includes("rejected") || code.startsWith("23") || code.startsWith("22")) return "invalid";
  return "failed";
}

interface Parsed {
  kind: Kind;
  payload: Record<string, unknown>;
  token: string;
  resume: File | null;
}

async function parse(req: Request): Promise<Parsed | ErrorCode> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  const type = (req.headers.get("content-type") ?? "").toLowerCase();
  let kind: unknown;
  let rawPayload: unknown;
  let token: unknown;
  let resume: File | null = null;

  if (type.startsWith("multipart/form-data")) {
    if (declared > BODY_MAX_BYTES) return "file_size";
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return "invalid";
    }
    kind = form.get("kind");
    token = form.get("captcha_token");
    try {
      rawPayload = JSON.parse(String(form.get("payload") ?? ""));
    } catch {
      return "invalid";
    }
    const file = form.get("resume");
    if (file instanceof File) resume = file;
  } else if (type.startsWith("application/json")) {
    if (declared > JSON_MAX_BYTES) return "invalid";
    let text: string;
    try {
      text = await req.text();
    } catch {
      return "invalid";
    }
    if (text.length > JSON_MAX_BYTES) return "invalid";
    try {
      const body = JSON.parse(text) as Record<string, unknown>;
      kind = body?.kind;
      rawPayload = body?.payload;
      token = body?.captcha_token;
    } catch {
      return "invalid";
    }
  } else {
    return "invalid";
  }

  if (kind !== "contact" && kind !== "complaint" && kind !== "job") return "invalid";
  if (resume && kind !== "job") return "invalid";
  const payload = pick(rawPayload, FORMS[kind].fields);
  if (!payload) return "invalid";
  if (typeof token !== "string" || token.length < 10 || token.length > 4096) return "captcha";
  return { kind, payload, token, resume };
}

export async function handle(req: Request): Promise<Response> {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders(origin) });

  if (!env("TURNSTILE_SECRET_KEY") || !env("RATE_LIMIT_SALT") || !env("SUPABASE_SERVICE_ROLE_KEY") || !apiBase() || allowedOrigins().length === 0) {
    console.error("submit: a required secret is missing (TURNSTILE_SECRET_KEY, RATE_LIMIT_SALT, ALLOWED_ORIGINS)");
    return fail(origin, "not_configured");
  }
  if (!origin || !allowedOrigins().includes(origin)) return fail(origin, "origin");

  const parsed = await parse(req);
  if (typeof parsed === "string") return fail(origin, parsed);
  const { kind, payload, token, resume } = parsed;
  const form = FORMS[kind];

  // Per-address limit first: it is the cheapest check and also covers failed captcha attempts.
  // Without an address (should not happen behind the platform's gateway) everyone shares one bucket.
  const ip = clientIp(req);
  const ipHash = await keyedHash(env("RATE_LIMIT_SALT"), ip || "unknown");
  const allowed = await rpc("submit_rate_check", { p_bucket: kind, p_key: ipHash, p_max: form.perHour, p_window_seconds: 3600 });
  if (!allowed.ok) {
    console.error("submit: rate check failed —", allowed.code, allowed.message);
    return fail(origin, "failed");
  }
  if (allowed.data !== true) return fail(origin, "rate_limited");

  if (!(await verifyTurnstile(token, ip))) return fail(origin, "captcha");

  let attachment: string | null = null;
  if (kind === "job" && resume) {
    const stored = await storeResume(resume);
    if (!stored.ok) return fail(origin, stored.code);
    attachment = stored.path;
    payload.attachment_path = attachment;
    // The name HR sees ends with the format the file really has, whatever it was called
    payload.attachment_name = `${resume.name.replace(/\.[^./\\]{1,8}$/, "").slice(0, 190) || "resume"}.${stored.ext}`;
  }

  const result = await rpc(form.rpc, { payload });
  if (!result.ok) {
    if (attachment) await removeResume(attachment);
    const code = errorCode(result.message, result.code);
    if (code === "failed") console.error(`submit: ${form.rpc} failed —`, result.code, result.message);
    return fail(origin, code);
  }
  if (typeof result.data !== "string" || !result.data) {
    if (attachment) await removeResume(attachment);
    return fail(origin, "failed");
  }
  return reply(origin, 200, { ticket: result.data });
}

if (typeof Deno !== "undefined" && typeof Deno.serve === "function") Deno.serve(handle);
