import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { bumpLive } from "@/lib/live";

/* ==========================================================================
   Back office (/admin) — Supabase client
   --------------------------------------------------------------------------
   The site is a static export: there is no server of ours, so no Middleware
   and no server-side guard. Staff sign in with Supabase Auth in the browser
   and every query runs with their own session. What they may read or change
   is decided by row level security in the database (supabase/migrations) —
   the checks in the admin pages are for a clear UI, not for security.

   Only the PUBLIC anon key is used here. Never put a service-role key in a
   NEXT_PUBLIC_ variable or anywhere in this app.
   ========================================================================== */

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** false = the site was built without the two public Supabase variables */
export const adminConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/**
 * Every successful write to a table tells the public pages open in other tabs
 * of this browser to read their content again (lib/live.ts), so an editor sees
 * the change on the website right after saving, without reloading it.
 */
const fetchAndSignal: typeof fetch = async (input, init) => {
  const res = await fetch(input, init);
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (res.ok && method !== "GET" && method !== "HEAD" && url.includes("/rest/v1/")) bumpLive();
  return res;
};

let client: SupabaseClient | null = null;

/** Browser-only singleton. Call it from effects / event handlers, and only when `adminConfigured`. */
export function getSupabase(): SupabaseClient {
  client ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: "csg-admin-auth",
    },
    global: { fetch: fetchAndSignal },
  });
  return client;
}

/**
 * Thai message for a failed query, followed by what the database actually
 * said (message, details, hint) so the cause can be read off the toast —
 * which table refused, which constraint or column. The raw error also goes
 * to the console for the developer.
 */
export function errorText(error: unknown): string {
  console.error("[admin]", error);
  const e = (error ?? {}) as { code?: string; message?: string; details?: string; hint?: string; status?: number; statusCode?: string | number };
  const msg = e.message ?? "";
  const raw = [e.code ? `[${e.code}]` : "", msg, e.details ?? "", e.hint ?? ""].filter(Boolean).join(" ").slice(0, 400);
  const withRaw = (thai: string) => (raw ? `${thai} — ฐานข้อมูลแจ้งว่า: ${raw}` : thai);
  const status = Number(e.status ?? e.statusCode ?? 0);
  // Messages raised on purpose by the functions and guards in migration 009 / 010
  if (msg.includes("CSG_NO_ACCOUNT")) return "ไม่พบบัญชีที่ใช้อีเมลนี้ใน Supabase Auth — สร้างบัญชีก่อนที่ Supabase Dashboard › Authentication › Users › Add user แล้วกลับมาเพิ่มสิทธิ์";
  if (msg.includes("CSG_HAS_ROLE")) return "บัญชีนี้มีสิทธิ์อยู่แล้ว — แก้ไขบทบาทได้จากรายการในตาราง";
  if (msg.includes("CSG_SELF")) return "ไม่สามารถเปลี่ยนบทบาท ระงับ หรือลบบัญชีของตัวเองได้ — ให้ผู้ดูแลระบบสูงสุดอีกท่านดำเนินการ";
  if (msg.includes("CSG_LAST_ADMIN")) return "ต้องมีผู้ดูแลระบบสูงสุดที่ใช้งานอยู่อย่างน้อย 1 บัญชี";
  if (msg.includes("CSG_IN_USE")) return "ลบไม่ได้ — ไฟล์นี้ยังถูกใช้อยู่บนหน้าเว็บไซต์หรือในข่าว กรุณาเปลี่ยนรูป/ไฟล์ในหน้านั้นก่อน";
  if (msg.includes("CSG_BAD_ROLE")) return "ไม่รู้จักบทบาทนี้";
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return "เชื่อมต่อฐานข้อมูลไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  if (/jwt expired|invalid jwt|refresh token/i.test(msg) || e.code === "PGRST301") return withRaw("เซสชันหมดอายุ — กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่");
  if (e.code === "PGRST202" || e.code === "42883") return withRaw("ไม่พบฟังก์ชันนี้ในฐานข้อมูล — ยังไม่ได้รัน migration ที่เกี่ยวข้องหรือไม่");
  if (e.code === "42P01" || e.code === "PGRST205") return withRaw("ไม่พบตารางนี้ในฐานข้อมูล — ยังไม่ได้รัน migration ที่เกี่ยวข้องหรือไม่");
  if (e.code === "PGRST204" || e.code === "42703") return withRaw("ฐานข้อมูลยังไม่มีคอลัมน์ที่ฟอร์มนี้ส่งไป — ยังไม่ได้รัน migration ล่าสุดหรือไม่");
  if (e.code === "42501" || status === 401 || status === 403) return withRaw("บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้");
  if (e.code === "22P02") return withRaw("ฐานข้อมูลไม่รู้จักค่าที่ส่งไป (เช่น ค่าสถานะ) — ตรวจสอบว่ารัน migration ครบแล้ว");
  if (e.code === "23505") return withRaw("ข้อมูลซ้ำกับรายการที่มีอยู่ (เช่น slug ซ้ำ)");
  if (e.code === "23514") return withRaw("ข้อมูลไม่ผ่านเงื่อนไขของฐานข้อมูล กรุณาตรวจสอบความยาวและรูปแบบ");
  if (e.code === "23502") return withRaw("มีช่องที่จำเป็นต้องกรอกแต่ยังว่างอยู่");
  if (e.code === "23503") return withRaw("ข้อมูลนี้อ้างถึงรายการที่ไม่มีอยู่ หรือยังถูกรายการอื่นอ้างถึง");
  if (e.code === "PGRST116") return withRaw("ไม่พบรายการ หรือบัญชีนี้ไม่มีสิทธิ์แก้ไขรายการนี้");
  return raw ? `เกิดข้อผิดพลาด: ${raw}` : "เกิดข้อผิดพลาด กรุณาลองใหม่";
}
