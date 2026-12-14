import { createClient, type SupabaseClient } from "@supabase/supabase-js";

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
  });
  return client;
}

/** Thai message for a failed query; the raw error goes to the console for the developer. */
export function errorText(error: unknown): string {
  console.error("[admin]", error);
  const e = (error ?? {}) as { code?: string; message?: string; status?: number };
  const msg = e.message ?? "";
  // Messages raised on purpose by the functions and guards in migration 009
  if (msg.includes("CSG_NO_ACCOUNT")) return "ไม่พบบัญชีที่ใช้อีเมลนี้ใน Supabase Auth — สร้างบัญชีก่อนที่ Supabase Dashboard › Authentication › Users › Add user แล้วกลับมาเพิ่มสิทธิ์";
  if (msg.includes("CSG_HAS_ROLE")) return "บัญชีนี้มีสิทธิ์อยู่แล้ว — แก้ไขบทบาทได้จากรายการในตาราง";
  if (msg.includes("CSG_SELF")) return "ไม่สามารถเปลี่ยนบทบาท ระงับ หรือลบบัญชีของตัวเองได้ — ให้ผู้ดูแลระบบสูงสุดอีกท่านดำเนินการ";
  if (msg.includes("CSG_LAST_ADMIN")) return "ต้องมีผู้ดูแลระบบสูงสุดที่ใช้งานอยู่อย่างน้อย 1 บัญชี";
  if (msg.includes("CSG_IN_USE")) return "ลบไม่ได้ — ไฟล์นี้ยังถูกใช้อยู่บนหน้าเว็บไซต์หรือในข่าว กรุณาเปลี่ยนรูป/ไฟล์ในหน้านั้นก่อน";
  if (msg.includes("CSG_BAD_ROLE")) return "ไม่รู้จักบทบาทนี้";
  if (e.code === "PGRST202" || e.code === "42883") return "ไม่พบฟังก์ชันนี้ในฐานข้อมูล — ยังไม่ได้รัน migration 009_rbac_and_audit_log.sql หรือไม่";
  if (e.code === "42P01" || e.code === "PGRST205") return "ไม่พบตารางนี้ในฐานข้อมูล — ยังไม่ได้รัน migration ที่เกี่ยวข้องหรือไม่";
  if (e.code === "42501" || e.status === 401 || e.status === 403) return "บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้";
  if (e.code === "22P02") return "ฐานข้อมูลไม่รู้จักค่าสถานะนี้ — ตรวจสอบว่ารัน migration 004_admin_backoffice.sql แล้ว";
  if (e.code === "23505") return "ข้อมูลซ้ำกับรายการที่มีอยู่ (เช่น slug ซ้ำ)";
  if (e.code === "23514") return "ข้อมูลไม่ผ่านเงื่อนไขของฐานข้อมูล กรุณาตรวจสอบความยาวและรูปแบบ";
  if (e.code === "PGRST116") return "ไม่พบรายการ หรือบัญชีนี้ไม่มีสิทธิ์แก้ไขรายการนี้";
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return "เชื่อมต่อฐานข้อมูลไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";
  return msg ? `เกิดข้อผิดพลาด: ${msg}` : "เกิดข้อผิดพลาด กรุณาลองใหม่";
}
