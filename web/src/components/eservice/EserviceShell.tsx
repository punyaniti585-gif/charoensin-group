"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftRight, BookOpen, CalendarCheck, ClipboardList, ExternalLink, LayoutDashboard, LogOut, Menu, Send, Settings, ShieldAlert, Wrench, X } from "lucide-react";
import { adminConfigured, errorText, getSupabase } from "@/lib/admin/supabase";
import { ROLE_LABEL, isAppRole, type AppRole } from "@/lib/admin/types";
import type { Employee } from "@/lib/eservice/types";
import { Spinner, ToastProvider, btnGhost, btnPrimary } from "@/components/admin/ui";

/* ==========================================================================
   E-Service shell: session check, sidebar (5 groups), sign-out.
   --------------------------------------------------------------------------
   One sign-in for /admin and /eservice: the same Supabase client and session
   (lib/admin/supabase.ts), and the same login page (/admin/login/?next=…).
   Who gets in:
     employee   a row of public.employees with this account and is_active
     HR         an active back-office role admin / super_admin / hr
   Like the back office, this guard only decides what to SHOW. The site is a
   static export; what an account can read or change is decided by row level
   security and the eservice_* functions of migration 019.
   This is a functional skeleton — layout and colours are meant to be
   replaced by the UX/UI design without touching the data code.
   ========================================================================== */

const HR_ROLES: AppRole[] = ["admin", "super_admin", "hr"];
const IDLE_MS = 30 * 60_000;
const HOME = "/eservice/";

export interface EserviceSession {
  userId: string;
  email: string;
  /** null = an HR officer who has no employee profile */
  employee: Employee | null;
  /** E-Service HR (can_eservice_hr() in the database) */
  hr: boolean;
  /** Has at least one direct report */
  manager: boolean;
  /** An active back-office role, if any — shows the switch to /admin */
  role: AppRole | null;
}

type AuthState =
  | { status: "unconfigured" }
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "no-access"; email: string; role: AppRole | null }
  | { status: "error"; message: string }
  | ({ status: "ready" } & EserviceSession);

const EserviceContext = createContext<EserviceSession | null>(null);

/** The signed-in person. Only available inside the guarded /eservice pages. */
export function useEservice(): EserviceSession {
  const session = useContext(EserviceContext);
  if (!session) throw new Error("useEservice() used outside the e-service shell");
  return session;
}

type NavItem = { href: string; label: string; icon: typeof Send; show?: (s: EserviceSession) => boolean; soon?: boolean };
const GROUPS: { title: string; items: NavItem[] }[] = [
  { title: "ภาพรวม", items: [{ href: HOME, label: "ภาพรวมวันนี้", icon: LayoutDashboard }] },
  {
    title: "ระบบลางาน",
    items: [
      { href: "/eservice/leave/", label: "ยื่นลา / ติดตาม", icon: Send, show: (s) => Boolean(s.employee) },
      { href: "/eservice/leave/approvals/", label: "อนุมัติคำขอลา", icon: CalendarCheck, show: (s) => s.hr || s.manager },
      { href: "/eservice/leave/register/", label: "ทะเบียนวันลา", icon: ClipboardList, show: (s) => s.hr },
    ],
  },
  { title: "บริการ", items: [{ href: "/eservice/services/", label: "บริการและเบิกจ่าย", icon: Wrench, soon: true }] },
  { title: "ข้อมูล", items: [{ href: "/eservice/info/", label: "ข้อมูลและคู่มือ", icon: BookOpen, soon: true }] },
  { title: "ระบบ", items: [{ href: "/eservice/settings/", label: "ตั้งค่า", icon: Settings, soon: true }] },
];
const ALL_ITEMS = GROUPS.flatMap((g) => g.items);

const withSlash = (p: string) => (p.endsWith("/") ? p : `${p}/`);
const loginPath = (next: string) => `/admin/login/?next=${encodeURIComponent(next)}`;

export default function EserviceShell({ children }: { children: ReactNode }) {
  const pathname = withSlash(usePathname() ?? HOME);
  const router = useRouter();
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
      // RLS: both queries return the caller's own row only (or nothing)
      const [roleRes, empRes] = await Promise.all([
        supabase.from("user_roles").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("employees").select("*").eq("user_id", user.id).maybeSingle(),
      ]);
      if (!alive || current !== user.id) return;
      const email = user.email ?? "";
      if (empRes.error) {
        setAuth({ status: "error", message: errorText(empRes.error) });
        return;
      }
      const roleRow = roleRes.error ? null : roleRes.data;
      const role: AppRole | null = roleRow && isAppRole(roleRow.role) && roleRow.active !== false ? roleRow.role : null;
      const hr = role !== null && HR_ROLES.includes(role);
      const employee = empRes.data && (empRes.data as Employee).is_active ? (empRes.data as Employee) : null;
      if (!employee && !hr) {
        setAuth({ status: "no-access", email, role });
        return;
      }
      let manager = false;
      if (employee) {
        const { count } = await supabase.from("employees").select("id", { count: "exact", head: true }).eq("manager_id", employee.id);
        if (!alive || current !== user.id) return;
        manager = (count ?? 0) > 0;
      }
      setAuth({ status: "ready", userId: user.id, email, employee, hr, manager, role });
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

  // No session → the shared login page, which sends the person back here afterwards
  useEffect(() => {
    if (auth.status === "signed-out") router.replace(loginPath(pathname));
  }, [auth.status, pathname, router]);

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut();
    router.replace(loginPath(HOME));
  }, [router]);

  // Idle timeout, as in the back office: an unattended screen signs itself out
  const signedIn = auth.status === "ready";
  useEffect(() => {
    if (!signedIn) return;
    let timer = 0;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(signOut, IDLE_MS);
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
          เว็บไซต์ชุดนี้ถูก build โดยไม่มีค่า <code>NEXT_PUBLIC_SUPABASE_URL</code> และ <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> ระบบ E-Service จึงยังใช้งานไม่ได้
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

  if (auth.status === "no-access") {
    return (
      <Screen>
        <Notice title="บัญชีนี้ยังไม่มีข้อมูลพนักงานในระบบ E-Service">
          เข้าสู่ระบบด้วย <strong className="break-all">{auth.email || "บัญชีนี้"}</strong> แล้ว แต่ยังไม่มีข้อมูลพนักงานที่ผูกกับบัญชีนี้ หรือถูกปิดการใช้งาน กรุณาติดต่อฝ่ายบุคคล
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {auth.role && (
              <Link href="/admin/" className={btnGhost}>
                ไประบบหลังบ้าน
              </Link>
            )}
            <button type="button" className={btnPrimary} onClick={signOut}>
              <LogOut className="h-4 w-4" aria-hidden /> ออกจากระบบ
            </button>
          </div>
        </Notice>
      </Screen>
    );
  }

  if (auth.status !== "ready") {
    return (
      <Screen>
        <Spinner label={auth.status === "signed-out" ? "กำลังไปยังหน้าเข้าสู่ระบบ…" : "กำลังตรวจสอบสิทธิ์…"} />
      </Screen>
    );
  }

  const session: EserviceSession = { userId: auth.userId, email: auth.email, employee: auth.employee, hr: auth.hr, manager: auth.manager, role: auth.role };
  const visible = (item: NavItem) => !item.show || item.show(session);
  // The longest matching href wins, so /eservice/leave/approvals/ does not also light up /eservice/leave/
  const matched = ALL_ITEMS.filter((n) => (n.href === HOME ? pathname === HOME : pathname.startsWith(n.href))).sort((a, b) => b.href.length - a.href.length)[0];
  // Route guard: a page the account has no use for is not rendered (typing its address does not help)
  const blocked = matched ? !visible(matched) : false;
  const who = auth.employee?.full_name_th ?? auth.email;
  const subtitle = auth.employee ? [auth.employee.employee_code, auth.employee.position].filter(Boolean).join(" · ") : auth.role ? ROLE_LABEL[auth.role] : "";

  return (
    <EserviceContext.Provider value={session}>
      <ToastProvider>
        <div className="min-h-screen bg-[#FAF8F5] font-sarabun text-[#0F172A] lg:flex">
          {/* Mobile top bar */}
          <div className="sticky top-0 z-30 flex items-center gap-3 bg-[#0F172A] px-4 py-3 text-white lg:hidden">
            <button type="button" onClick={() => setMenuOpen(true)} aria-label="เปิดเมนู" aria-expanded={menuOpen} className="rounded-lg p-2 hover:bg-white/10">
              <Menu className="h-5 w-5" aria-hidden />
            </button>
            <span className="font-kanit text-[17px] font-semibold">CSG E-Service</span>
          </div>

          {menuOpen && <button type="button" aria-label="ปิดเมนู" className="fixed inset-0 z-40 cursor-default bg-[#0F172A]/50 lg:hidden" onClick={() => setMenuOpen(false)} />}

          <aside
            className={`fixed inset-y-0 left-0 z-50 flex w-[272px] max-w-[85vw] flex-col bg-[#0F172A] text-white transition-[transform,visibility] duration-300 ease-out motion-reduce:transition-none lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:shrink-0 lg:translate-x-0 ${
              menuOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full max-lg:invisible"
            }`}
          >
            <div className="flex shrink-0 items-center gap-3 border-b border-[#D4AF37]/25 px-5 py-3.5">
              <Image src="/img/csg-emblem.png" alt="" width={40} height={40} className="h-10 w-10 object-contain" />
              <div className="min-w-0 flex-1">
                <p className="font-kanit text-[17px] font-semibold leading-tight">Charoensin Group</p>
                <p className="text-[13px] tracking-wide text-[#D4AF37]">บริการพนักงาน · E-Service</p>
              </div>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="ปิดเมนู" className="rounded-lg p-2 text-white/70 hover:bg-white/10 lg:hidden">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            <nav aria-label="เมนู E-Service" className="admin-nav-scroll min-h-0 flex-1 overflow-y-auto px-3 py-2">
              {GROUPS.map((group, i) => {
                const items = group.items.filter(visible);
                if (items.length === 0) return null;
                return (
                  <div key={group.title} className={i > 0 ? "mt-2.5" : ""}>
                    <p className="px-3 pb-0.5 font-kanit text-[12px] text-[#D4AF37]">
                      {i + 1}. {group.title}
                    </p>
                    <ul className="space-y-px">
                      {items.map(({ href, label, icon: Icon, soon }) => {
                        const active = matched?.href === href;
                        return (
                          <li key={href}>
                            <Link
                              href={href}
                              onClick={() => setMenuOpen(false)}
                              aria-current={active ? "page" : undefined}
                              className={`flex items-center gap-3 rounded-xl border px-3 py-1.5 font-kanit text-[15px] transition-colors focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                                active
                                  ? "border-[rgba(200,169,106,0.45)] bg-gradient-to-r from-[rgba(200,169,106,0.18)] to-[rgba(200,169,106,0.05)] text-white"
                                  : "border-transparent text-white/65 hover:bg-white/5 hover:text-white"
                              }`}
                            >
                              <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-[#E5C785]" : "text-white/45"}`} aria-hidden />
                              <span className="min-w-0 flex-1 whitespace-nowrap">{label}</span>
                              {soon && <span className="shrink-0 whitespace-nowrap rounded-full border border-white/25 px-1.5 text-[11px] leading-[18px] text-white/65">เร็วๆ นี้</span>}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </nav>

            <div className="shrink-0 space-y-0.5 border-t border-[#D4AF37]/25 px-3 py-2.5">
              <div className="px-3 pb-1">
                <p className="truncate text-sm text-white" title={auth.email}>
                  {who}
                </p>
                {subtitle && <p className="truncate text-[13px] text-[#D4AF37]">{subtitle}</p>}
              </div>
              {auth.role && (
                <Link href="/admin/" className="flex items-center gap-3 rounded-xl px-3 py-1.5 text-[15px] text-white/80 hover:bg-white/5 hover:text-white">
                  <ArrowLeftRight className="h-[18px] w-[18px] text-white/50" aria-hidden />
                  ไประบบหลังบ้าน
                </Link>
              )}
              <a href="/" target="_blank" rel="noopener" className="flex items-center gap-3 rounded-xl px-3 py-1.5 text-[15px] text-white/80 hover:bg-white/5 hover:text-white">
                <ExternalLink className="h-[18px] w-[18px] text-white/50" aria-hidden />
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
                    หน้า “{matched?.label}” เปิดได้เฉพาะผู้ที่เกี่ยวข้อง
                    <div className="mt-5 flex justify-center">
                      <Link href={HOME} className={btnPrimary}>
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
    </EserviceContext.Provider>
  );
}

function Screen({ children }: { children: ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 py-10 font-sarabun text-[#0F172A]">{children}</div>;
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="w-full max-w-md rounded-2xl border border-[#C8A96A]/35 bg-white px-7 py-9 text-center shadow-sm" role="alert">
      <ShieldAlert className="mx-auto h-10 w-10 text-[#C8A96A]" aria-hidden />
      <h1 className="mt-3 font-kanit text-xl font-semibold">{title}</h1>
      <div className="mt-2 text-[15px] leading-relaxed text-[#0F172A]/70">{children}</div>
    </div>
  );
}
