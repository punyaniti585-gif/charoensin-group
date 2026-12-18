// ==========================================================================
// purge-retention — removes job applications older than one year
// --------------------------------------------------------------------------
// NOT DEPLOYED YET. See docs/security-phase3-setup.md.
//
// Retention decided on 2026-12-18:
//   job applications + resume files   1 year from the day they were sent
//   contact messages, whistleblowing  NOT removed automatically (to be
//                                     decided by legal / HR)
//
// Why an Edge Function and not just SQL: a resume is a file in the private
// "job-resumes" bucket, and Supabase only lets files be removed through the
// Storage API. So each run:
//   1. asks the database which applications are due (retention_due_applications)
//   2. removes their resume files through the Storage API
//   3. asks the database to delete those rows (retention_purge_applications),
//      which checks the age again and writes one line to the audit log
// The one-year rule lives in the database functions (migration 017), not here.
// At most 200 applications per run; schedule it daily and it catches up.
//
// Secrets:
//   CRON_SECRET   shared secret; every call must send it as x-cron-secret
// Provided by Supabase automatically: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
//
// Deploy with JWT verification off (the scheduler has no user session; the
// shared secret is the authentication):
//   supabase functions deploy purge-retention --no-verify-jwt
// ==========================================================================

const env = (name: string) => Deno.env.get(name) ?? "";
const apiBase = () => env("SUPABASE_URL").replace(/\/+$/, "");
const serviceHeaders = () => {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  return { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
};

const RESUME_BUCKET = "job-resumes";
const BATCH = 200;

/** Constant-time comparison, so the secret cannot be guessed by timing */
function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${apiBase()}/rest/v1/rpc/${name}`, { method: "POST", headers: serviceHeaders(), body: JSON.stringify(args) });
  if (!res.ok) throw new Error(`${name} responded ${res.status}`);
  return (await res.json()) as T;
}

export async function handle(req: Request): Promise<Response> {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const secret = env("CRON_SECRET");
  if (!secret || !safeEqual(req.headers.get("x-cron-secret") ?? "", secret)) return new Response("Unauthorized", { status: 401 });

  try {
    const due = await rpc<{ id: string; attachment_path: string | null }[]>("retention_due_applications", { p_limit: BATCH });
    if (!Array.isArray(due) || due.length === 0) return Response.json({ applications: 0, files: 0 });

    // Files first: if this fails nothing is deleted and the next run tries again
    const paths = due.map((r) => r.attachment_path).filter((p): p is string => typeof p === "string" && p !== "");
    if (paths.length) {
      const res = await fetch(`${apiBase()}/storage/v1/object/${RESUME_BUCKET}`, { method: "DELETE", headers: serviceHeaders(), body: JSON.stringify({ prefixes: paths }) });
      if (!res.ok) throw new Error(`storage delete responded ${res.status}`);
    }

    const removed = await rpc<number>("retention_purge_applications", { p_ids: due.map((r) => r.id) });
    return Response.json({ applications: removed, files: paths.length });
  } catch (error) {
    // Log the failure, never the applications themselves
    console.error("purge-retention failed:", error instanceof Error ? error.message : "unknown error");
    return new Response("Purge failed", { status: 500 });
  }
}

if (typeof Deno !== "undefined" && typeof Deno.serve === "function") Deno.serve(handle);
