"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftRight, Briefcase, CalendarDays, ExternalLink, History, Images, Inbox, LayoutDashboard, LayoutTemplate, LogOut, Menu, Newspaper, ShieldAlert, ShieldCheck, Users, X } from "lucide-react";
import { adminConfigured, errorText, getSupabase } from "@/lib/admin/supabase";
import { ROLE_LABEL, canAccess, isAppRole, isReadOnlyRole, isTopRole, type AdminArea, type AppRole } from "@/lib/admin/types";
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
   The same goes for the per-department menu below (hr / content / super
   admin): hiding a menu and blocking its page is for a clear UI — the
   restrictive policies of migration 009 are what stop the queries.
   ========================================================================== */

type AuthState =
  | { status: "unconfigured" }
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "no-role"; email: string }
  /** No back-office role, but an active employee profile (migration 019): belongs in /eservice */
  | { status: "employee"; email: string }
  | { status: "suspended"; email: string }
  | { status: "error"; message: string }
  | { status: "ready"; userId: string; email: string; role: AppRole };

export interface AdminSession {
  userId: string;
  email: string;
  role: AppRole;
  /** Super admin: complaint_submissions, deletes, staff and the audit log are admin-only in the database */
  isAdmin: boolean;
  /** The "viewer" role (015): pages hide their add / save / delete controls. The database refuses the writes either way. */
  readOnly: boolean;
  /** May this role open that part of the back office? */
  can: (area: AdminArea) => boolean;
}

const AdminContext = createContext<AdminSession | null>(null);

/** The signed-in staff member. Only available inside the guarded admin pages. */
export function useAdmin(): AdminSession {
  const session = useContext(AdminContext);
  if (!session) throw new Error("useAdmin() used outside the admin shell");
  return session;
}

const LOGIN_PATH = "/admin/login/";
const ESERVICE_HOME = "/eservice/";
/** Roles that are E-Service HR (can_eservice_hr() in migration 019) — they get the switch to /eservice */
const ESERVICE_ROLES: AppRole[] = ["admin", "super_admin", "hr"];

/**
 * Where the login page was asked to return to (/admin/login/?next=…). Only a
 * path inside /eservice/ is accepted, so the parameter cannot send anyone to
 * another site.
 */
function nextPath(): string | null {
  if (typeof window === "undefined") return null;
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  return /^\/eservice\/[a-z0-9\-/]*$/.test(next) ? next : null;
}
/** Sign out after this long without a click, key press or scroll */
const IDLE_MS = 30 * 60_000;
const IDLE_FLAG = "csg-admin-idle";

/** area: who may see the entry (none = every signed-in staff member) */
const NAV: { href: string; label: string; icon: typeof Users; area?: AdminArea }[] = [
  { href: "/admin/", label: "ภาพรวม", icon: LayoutDashboard },
  { href: "/admin/careers/", label: "ใบสมัครงาน", icon: Users, area: "applications" },
  { href: "/admin/careers/positions/", label: "ตำแหน่งงาน", icon: Briefcase, area: "positions" },
  { href: "/admin/calendar/", label: "ปฏิทินประกาศ", icon: CalendarDays, area: "calendar" },
  { href: "/admin/news/", label: "ข่าวประชาสัมพันธ์", icon: Newspaper, area: "news" },
  { href: "/admin/site-content/", label: "จัดการหน้าเว็บไซต์", icon: LayoutTemplate, area: "site" },
  { href: "/admin/media/", label: "คลังสื่อและเอกสาร", icon: Images, area: "media" },
  { href: "/admin/inbox/", label: "กล่องข้อความ", icon: Inbox, area: "inbox" },
  { href: "/admin/users/", label: "ผู้ดูแลระบบ", icon: ShieldCheck, area: "users" },
  { href: "/admin/audit-logs/", label: "ประวัติการใช้งาน", icon: History, area: "audit" },
];

/** Tells the sidebar to count the "new" items again (after a status was saved) */
const BADGE_EVENT = "csg-admin-badges";
export const refreshBadges = () => window.dispatchEvent(new Event(BADGE_EVENT));
const BADGE_REFRESH_MS = 60_000;

const withSlash = (p: string) => (p.endsWith("/") ? p : `${p}/`);

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = withSlash(usePathname() ?? "");
  const router = useRouter();
  const onLogin = pathname.startsWith("/admin/login");
  const [auth, setAuth] = useState<AuthState>(adminConfigured ? { status: "loading" } : { status: "unconfigured" });
  const [menuOpen, setMenuOpen] = useState(false);
  /** Position of the hover pill inside the nav (null = hidden) */
  const [pill, setPill] = useState<{ top: number; height: number } | null>(null);
  const movePill = (el: HTMLElement) => setPill({ top: el.offsetTop, height: el.offsetHeight });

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
      // "*" and not a column list: the "active" column only exists once migration 009 has been run
      const { data, error } = await supabase.from("user_roles").select("*").eq("user_id", user.id).maybeSingle();
      if (!alive || current !== user.id) return;
      const email = user.email ?? "";
      if (error) setAuth({ status: "error", message: errorText(error) });
      else if (!data || !isAppRole(data.role)) {
        // Not staff — an employee signing in through the shared login page? (RLS: own row only.
        // A project without migration 019 answers with an error, which counts as "no".)
        const { data: employee } = await supabase.from("employees").select("id, is_active").eq("user_id", user.id).maybeSingle();
        if (!alive || current !== user.id) return;
        setAuth(employee?.is_active ? { status: "employee", email } : { status: "no-role", email });
      }
      else if (data.active === false) setAuth({ status: "suspended", email });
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
    if (auth.status === "ready" && onLogin) router.replace(nextPath() ?? "/admin/");
    // An employee without a back-office role has nothing to see here
    if (auth.status === "employee") router.replace(nextPath() ?? ESERVICE_HOME);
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

  // Sidebar badges: how many items still have the status "new". Head-only count queries — no rows
  // are downloaded, and row level security decides what each role may count (complaints: admin only).
  const role = auth.status === "ready" ? auth.role : null;
  const [badges, setBadges] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    const supabase = getSupabase();
    const countNew = async (table: "job_applications" | "contact_submissions" | "complaint_submissions") => {
      const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true }).eq("status", "new");
      return error ? 0 : (count ?? 0);
    };
    const run = async () => {
      if (!role) return;
      const [applications, contacts, complaints] = await Promise.all([
        canAccess(role, "applications") ? countNew("job_applications") : 0,
        canAccess(role, "inbox") ? countNew("contact_submissions") : 0,
        isTopRole(role) ? countNew("complaint_submissions") : 0,
      ]);
      if (alive) setBadges({ "/admin/careers/": applications, "/admin/inbox/": contacts + complaints });
    };
    run();
    const timer = window.setInterval(() => document.visibilityState === "visible" && run(), BADGE_REFRESH_MS);
    window.addEventListener(BADGE_EVENT, run);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener(BADGE_EVENT, run);
    };
    // pathname: count again whenever the user moves to another admin page
  }, [signedIn, role, pathname]);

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

  if (auth.status === "suspended") {
    return (
      <Screen>
        <Notice title="บัญชีนี้ถูกระงับการใช้งาน">
          <strong className="break-all">{auth.email || "บัญชีนี้"}</strong> ถูกระงับสิทธิ์เข้าใช้ระบบหลังบ้านชั่วคราว กรุณาติดต่อผู้ดูแลระบบสูงสุด
          <div className="mt-5 flex justify-center">
            <button type="button" className={btnPrimary} onClick={signOut}>
              <LogOut className="h-4 w-4" aria-hidden /> ออกจากระบบ
            </button>
          </div>
        </Notice>
      </Screen>
    );
  }

  if (auth.status === "employee") {
    return (
      <Screen>
        <Spinner label="กำลังไปยังระบบ E-Service…" />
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
    // The login page is a full-bleed two-column layout of its own; the spinner keeps the centred screen
    return auth.status === "signed-out" ? <div className="min-h-screen font-sarabun text-[#0F172A]">{children}</div> : <Screen><Spinner label="กำลังตรวจสอบสิทธิ์…" /></Screen>;
  }

  if (auth.status !== "ready") {
    return (
      <Screen>
        <Spinner label={auth.status === "signed-out" ? "กำลังไปยังหน้าเข้าสู่ระบบ…" : "กำลังตรวจสอบสิทธิ์…"} />
      </Screen>
    );
  }

  const session: AdminSession = {
    userId: auth.userId,
    email: auth.email,
    role: auth.role,
    isAdmin: isTopRole(auth.role),
    readOnly: isReadOnlyRole(auth.role),
    can: (area) => canAccess(auth.role, area),
  };
  const allowed = (area?: AdminArea) => !area || canAccess(auth.role, area);
  const nav = NAV.filter((n) => allowed(n.area));
  // The longest matching href wins, so /admin/careers/positions/ does not also light up /admin/careers/
  const matched = NAV.filter((n) => (n.href === "/admin/" ? pathname === n.href : pathname.startsWith(n.href))).sort((a, b) => b.href.length - a.href.length)[0];
  // Route guard: a page of another department is not rendered at all (typing its address does not help)
  const blocked = matched ? !allowed(matched.area) : false;
  const activeHref = nav.map((n) => n.href)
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
            <div className="flex shrink-0 items-center gap-3 border-b border-[#D4AF37]/25 px-5 py-4">
              <Image src="/img/csg-emblem.png" alt="" width={40} height={40} className="h-10 w-10 object-contain" />
              <div className="min-w-0 flex-1">
                <p className="font-kanit text-[17px] font-semibold leading-tight">Charoensin Group</p>
                <p className="text-[13px] tracking-wide text-[#D4AF37]">ระบบหลังบ้าน · Back Office</p>
              </div>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="ปิดเมนู" className="rounded-lg p-2 text-white/70 hover:bg-white/10 lg:hidden">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            <nav aria-label="เมนูระบบหลังบ้าน" className="admin-nav-scroll relative min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 py-3" onPointerLeave={() => setPill(null)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setPill(null)}>
              {/* One soft gold pill slides to the item under the pointer (transform / opacity only) */}
              <span
                aria-hidden
                className="admin-nav-pill pointer-events-none absolute left-3 right-3 top-0 rounded-xl bg-[rgba(200,169,106,0.12)]"
                style={{ height: pill?.height ?? 0, opacity: pill ? 1 : 0, transform: `translateY(${pill?.top ?? 0}px)` }}
              />
              {nav.map(({ href, label, icon: Icon }) => {
                const active = href === activeHref;
                const pending = badges[href] ?? 0;
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMenuOpen(false)}
                    onPointerEnter={(e) => e.pointerType === "mouse" && movePill(e.currentTarget)}
                    onFocus={(e) => e.currentTarget.matches(":focus-visible") && movePill(e.currentTarget)}
                    aria-current={active ? "page" : undefined}
                    className={`group relative z-[1] flex items-center gap-3 rounded-xl border px-3 py-2 font-kanit text-[16px] transition-colors focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                      active
                        ? "border-[rgba(200,169,106,0.45)] bg-gradient-to-r from-[rgba(200,169,106,0.18)] to-[rgba(200,169,106,0.05)] text-white"
                        : "border-transparent text-white/65 hover:text-white"
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${active ? "text-[#E5C785]" : "text-white/45"}`}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0">{label}</span>
                    {pending > 0 && (
                      <span
                        aria-label={`รายการใหม่ ${pending} รายการ`}
                        className="min-w-[22px] shrink-0 rounded-full bg-[#D4AF37] px-1.5 text-center font-sarabun text-[12px] font-bold leading-[22px] text-[#0F172A]"
                      >
                        {pending > 99 ? "99+" : pending}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="shrink-0 space-y-0.5 border-t border-[#D4AF37]/25 px-3 py-3">
              <div className="px-3 pb-1.5">
                <p className="truncate text-sm text-white" title={session.email}>
                  {session.email}
                </p>
                <p className="text-[13px] text-[#D4AF37]">{ROLE_LABEL[session.role]}</p>
              </div>
              {ESERVICE_ROLES.includes(session.role) && (
                <Link href={ESERVICE_HOME} className="flex items-center gap-3 rounded-xl px-3 py-1.5 text-[15px] text-white/70 hover:bg-white/5 hover:text-white">
                  <ArrowLeftRight className="h-[18px] w-[18px] text-white/45" aria-hidden />
                  ไประบบ E-Service
                </Link>
              )}
              <a href="/" target="_blank" rel="noopener" className="flex items-center gap-3 rounded-xl px-3 py-1.5 text-[15px] text-white/70 hover:bg-white/5 hover:text-white">
                <ExternalLink className="h-[18px] w-[18px] text-white/45" aria-hidden />
                เปิดหน้าเว็บไซต์
              </a>
              <button type="button" onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left text-[15px] text-[#F3B4AC] hover:bg-white/5 hover:text-[#FFD5CF]">
                <LogOut className="h-[18px] w-[18px]" aria-hidden />
                ออกจากระบบ
              </button>
            </div>
          </aside>

          <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
            <div className="mx-auto w-full max-w-[1200px]">
              {blocked ? (
                <div className="flex min-h-[60vh] items-center justify-center">
                  <Notice title="บัญชีนี้ไม่มีสิทธิ์เข้าหน้านี้">
                    หน้า “{matched?.label}” เปิดได้เฉพาะบทบาทที่เกี่ยวข้อง บัญชีของคุณเข้าใช้งานในฐานะ{ROLE_LABEL[auth.role]} หากจำเป็นต้องใช้งานกรุณาติดต่อผู้ดูแลระบบสูงสุด
                    <div className="mt-5 flex justify-center">
                      <Link href="/admin/" className={btnPrimary}>
                        กลับหน้าภาพรวม
                      </Link>
                    </div>
                  </Notice>
                </div>
              ) : (
                children
              )}
            </div>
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
