"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Briefcase, CalendarDays, ExternalLink, Inbox, LayoutDashboard, LayoutTemplate, LogOut, Menu, Newspaper, ShieldAlert, Users, X } from "lucide-react";
import { adminConfigured, errorText, getSupabase } from "@/lib/admin/supabase";
import { ROLE_LABEL, type AppRole } from "@/lib/admin/types";
import { Spinner, ToastProvider, btnGhost, btnPrimary } from "./ui";

/* ==========================================================================
   Back office shell: session + role check, sidebar, sign-out.
   --------------------------------------------------------------------------
   This guard runs in the browser (the site is a static export — no
   Middleware). It decides what to SHOW. What a user can actually read or
   change is enforced on the server by row level security in Supabase: every
   request carries the user's own token and Postgres checks user_roles
   (is_staff / is_admin) before returning or changing a row. An account
   without a role gets no data even if it bypasses this component.
   ========================================================================== */

type AuthState =
  | { status: "unconfigured" }
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "no-role"; email: string }
  | { status: "error"; message: string }
  | { status: "ready"; userId: string; email: string; role: AppRole };

export interface AdminSession {
  userId: string;
  email: string;
  role: AppRole;
  /** complaint_submissions and deletes are admin-only in the database */
  isAdmin: boolean;
}

const AdminContext = createContext<AdminSession | null>(null);

/** The signed-in staff member. Only available inside the guarded admin pages. */
export function useAdmin(): AdminSession {
  const session = useContext(AdminContext);
  if (!session) throw new Error("useAdmin() used outside the admin shell");
  return session;
}

const LOGIN_PATH = "/admin/login/";
/** Sign out after this long without a click, key press or scroll */
const IDLE_MS = 30 * 60_000;
const IDLE_FLAG = "csg-admin-idle";

const NAV = [
  { href: "/admin/", label: "ภาพรวม", icon: LayoutDashboard },
  { href: "/admin/careers/", label: "ใบสมัครงาน", icon: Users },
  { href: "/admin/careers/positions/", label: "ตำแหน่งงาน", icon: Briefcase },
  { href: "/admin/calendar/", label: "ปฏิทินประกาศ", icon: CalendarDays },
  { href: "/admin/news/", label: "ข่าวประชาสัมพันธ์", icon: Newspaper },
  { href: "/admin/site-content/", label: "จัดการหน้าเว็บไซต์", icon: LayoutTemplate },
  { href: "/admin/inbox/", label: "กล่องข้อความ", icon: Inbox },
];

const isRole = (v: unknown): v is AppRole => v === "admin" || v === "assistant";
const withSlash = (p: string) => (p.endsWith("/") ? p : `${p}/`);

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = withSlash(usePathname() ?? "");
  const router = useRouter();
  const onLogin = pathname.startsWith("/admin/login");
  const [auth, setAuth] = useState<AuthState>(adminConfigured ? { status: "loading" } : { status: "unconfigured" });
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!adminConfigured) return;
    const supabase = getSupabase();
    let alive = true;
    /** undefined = nothing resolved yet */
    let current: string | null | undefined;

    const resolve = async (user: { id: string; email?: string } | null) => {
      current = user?.id ?? null;
      if (!user) {
        setAuth({ status: "signed-out" });
        return;
      }
      // RLS: a user can read only their own row (policy "roles: read own or admin")
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
      if (!alive || current !== user.id) return;
      const email = user.email ?? "";
      if (error) setAuth({ status: "error", message: errorText(error) });
      else if (!data || !isRole(data.role)) setAuth({ status: "no-role", email });
      else setAuth({ status: "ready", userId: user.id, email, role: data.role });
    };

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      // SIGNED_IN also fires when the tab regains focus — only react to a real change of user
      const next = session?.user.id ?? null;
      if (event !== "INITIAL_SESSION" && next === current) return;
      // Never call Supabase from inside this callback (it holds the auth lock) — defer
      window.setTimeout(() => alive && resolve(session?.user ?? null), 0);
    });

    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Send visitors without a session to the login page, and signed-in staff away from it
  useEffect(() => {
    if (auth.status === "signed-out" && !onLogin) router.replace(LOGIN_PATH);
    if (auth.status === "ready" && onLogin) router.replace("/admin/");
  }, [auth.status, onLogin, router]);

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut();
    router.replace(LOGIN_PATH);
  }, [router]);

  // Idle timeout: an unattended, signed-in screen signs itself out
  const signedIn = auth.status === "ready";
  useEffect(() => {
    if (!signedIn) return;
    let timer = 0;
    const expire = () => {
      try {
        sessionStorage.setItem(IDLE_FLAG, "1");
      } catch {}
      signOut();
    };
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(expire, IDLE_MS);
    };
    const events = ["pointerdown", "keydown", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true, capture: true }));
    reset();
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset, { capture: true }));
    };
  }, [signedIn, signOut]);

  if (auth.status === "unconfigured") {
    return (
      <Screen>
        <Notice title="ยังไม่ได้ตั้งค่าการเชื่อมต่อฐานข้อมูล">
          เว็บไซต์ชุดนี้ถูก build โดยไม่มีค่า <code>NEXT_PUBLIC_SUPABASE_URL</code> และ <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> ระบบหลังบ้านจึงยังใช้งานไม่ได้
          กรุณาตั้งค่าทั้งสองตัวแปรแล้ว build ใหม่
        </Notice>
      </Screen>
    );
  }

  if (auth.status === "error") {
    return (
      <Screen>
        <Notice title="ตรวจสอบสิทธิ์ไม่สำเร็จ">
          {auth.message}
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" className={btnPrimary} onClick={() => window.location.reload()}>
              ลองใหม่
            </button>
            <button type="button" className={btnGhost} onClick={signOut}>
              ออกจากระบบ
            </button>
          </div>
        </Notice>
      </Screen>
    );
  }

  if (auth.status === "no-role") {
    return (
      <Screen>
        <Notice title="บัญชีนี้ยังไม่มีสิทธิ์เข้าใช้ระบบหลังบ้าน">
          เข้าสู่ระบบด้วย <strong className="break-all">{auth.email || "บัญชีนี้"}</strong> แล้ว แต่ยังไม่ได้รับการกำหนดสิทธิ์
          กรุณาติดต่อผู้ดูแลระบบเพื่อเพิ่มสิทธิ์ให้บัญชีนี้
          <div className="mt-5 flex justify-center">
            <button type="button" className={btnPrimary} onClick={signOut}>
              <LogOut className="h-4 w-4" aria-hidden /> ออกจากระบบ
            </button>
          </div>
        </Notice>
      </Screen>
    );
  }

  if (onLogin) {
    // signed-out → the login form; ready → about to be redirected to the dashboard
    return <Screen>{auth.status === "signed-out" ? children : <Spinner label="กำลังตรวจสอบสิทธิ์…" />}</Screen>;
  }

  if (auth.status !== "ready") {
    return (
      <Screen>
        <Spinner label={auth.status === "signed-out" ? "กำลังไปยังหน้าเข้าสู่ระบบ…" : "กำลังตรวจสอบสิทธิ์…"} />
      </Screen>
    );
  }

  const session: AdminSession = { userId: auth.userId, email: auth.email, role: auth.role, isAdmin: auth.role === "admin" };
  // The longest matching href wins, so /admin/careers/positions/ does not also light up /admin/careers/
  const activeHref = NAV.map((n) => n.href)
    .filter((href) => (href === "/admin/" ? pathname === href : pathname.startsWith(href)))
    .sort((a, b) => b.length - a.length)[0];

  return (
    <AdminContext.Provider value={session}>
      <ToastProvider>
        <div className="min-h-screen bg-[#FAF8F5] font-sarabun text-[#0F172A] lg:flex">
          {/* Mobile top bar */}
          <div className="sticky top-0 z-30 flex items-center gap-3 bg-[#0F172A] px-4 py-3 text-white lg:hidden">
            <button type="button" onClick={() => setMenuOpen(true)} aria-label="เปิดเมนู" aria-expanded={menuOpen} className="rounded-lg p-2 hover:bg-white/10">
              <Menu className="h-5 w-5" aria-hidden />
            </button>
            <span className="font-kanit text-[17px] font-semibold">CSG Back Office</span>
          </div>

          {/* Backdrop of the mobile drawer */}
          {menuOpen && <button type="button" aria-label="ปิดเมนู" className="admin-fade fixed inset-0 z-40 cursor-default bg-[#0F172A]/50 lg:hidden" onClick={() => setMenuOpen(false)} />}

          <aside
            className={`fixed inset-y-0 left-0 z-50 flex w-[272px] max-w-[85vw] flex-col bg-[#0F172A] text-white transition-[transform,visibility] duration-300 ease-out lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:shrink-0 lg:translate-x-0 ${
              menuOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full max-lg:invisible"
            }`}
          >
            <div className="flex items-center gap-3 border-b border-[#D4AF37]/25 px-5 py-5">
              <Image src="/img/csg-emblem.png" alt="" width={40} height={40} className="h-10 w-10 object-contain" />
              <div className="min-w-0 flex-1">
                <p className="font-kanit text-[17px] font-semibold leading-tight">Charoensin Group</p>
                <p className="text-[13px] tracking-wide text-[#D4AF37]">ระบบหลังบ้าน · Back Office</p>
              </div>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="ปิดเมนู" className="rounded-lg p-2 text-white/70 hover:bg-white/10 lg:hidden">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            <nav aria-label="เมนูระบบหลังบ้าน" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {NAV.map(({ href, label, icon: Icon }) => {
                const active = href === activeHref;
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-kanit text-[16px] transition focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                      active ? "bg-white/10 text-white shadow-[inset_3px_0_0_#D4AF37]" : "text-white/65 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Icon className={`h-5 w-5 ${active ? "text-[#D4AF37]" : "text-white/45"}`} aria-hidden />
                    {label}
                  </Link>
                );
              })}
            </nav>

            <div className="space-y-1 border-t border-[#D4AF37]/25 px-3 py-4">
              <div className="px-3 pb-2">
                <p className="truncate text-sm text-white" title={session.email}>
                  {session.email}
                </p>
                <p className="text-[13px] text-[#D4AF37]">{ROLE_LABEL[session.role]}</p>
              </div>
              <a href="/" target="_blank" rel="noopener" className="flex items-center gap-3 rounded-xl px-3 py-2 text-[15px] text-white/70 hover:bg-white/5 hover:text-white">
                <ExternalLink className="h-[18px] w-[18px] text-white/45" aria-hidden />
                เปิดหน้าเว็บไซต์
              </a>
              <button type="button" onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[15px] text-[#F3B4AC] hover:bg-white/5 hover:text-[#FFD5CF]">
                <LogOut className="h-[18px] w-[18px]" aria-hidden />
                ออกจากระบบ
              </button>
            </div>
          </aside>

          <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
            <div className="mx-auto w-full max-w-[1200px]">{children}</div>
          </main>
        </div>
      </ToastProvider>
    </AdminContext.Provider>
  );
}

function Screen({ children }: { children: ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 py-10 font-sarabun text-[#0F172A]">{children}</div>;
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="w-full max-w-md rounded-2xl border border-[#D4AF37]/25 bg-white px-7 py-9 text-center shadow-sm" role="alert">
      <ShieldAlert className="mx-auto h-10 w-10 text-[#D4AF37]" aria-hidden />
      <h1 className="mt-3 font-kanit text-xl font-semibold">{title}</h1>
      <div className="mt-2 text-[15px] leading-relaxed text-[#0F172A]/70">{children}</div>
    </div>
  );
}
