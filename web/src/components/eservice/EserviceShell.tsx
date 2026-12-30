"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftRight, Briefcase, CalendarCheck, CalendarDays, ChevronDown, ClipboardList, Clock, Contact, ExternalLink, Landmark, History, LayoutDashboard, LogOut, Send, Settings, ShieldAlert, Upload, UserPlus, Users, Wrench, X } from "lucide-react";
import { BADGE_EVENT } from "@/components/admin/session";
import { adminConfigured, errorText, getSupabase } from "@/lib/admin/supabase";
import { ROLE_LABEL, canAccess, isAppRole, type AppRole } from "@/lib/admin/types";
import { countUrgentFilings } from "@/lib/eservice/filings";
import { countUrgentOnboarding } from "@/lib/eservice/onboarding";
import type { Employee } from "@/lib/eservice/types";
import TopBar, { type SearchEntry } from "./TopBar";
import { Spinner, ToastProvider, btnGhost, btnPrimary } from "@/components/admin/ui";

/* ==========================================================================
   E-Service shell: session check, sidebar, sign-out.
   --------------------------------------------------------------------------
   One sign-in for /admin and /eservice: the same Supabase client and session
   (lib/admin/supabase.ts), and the same login page (/admin/login/?next=…).
   Who gets in:
     employee   a row of public.employees with this account and is_active
     HR         an active back-office role admin / super_admin / hr
   Like the back office, this guard only decides what to SHOW. The site is a
   static export; what an account can read or change is decided by row level
   security and the eservice_* functions of migration 019.
   Look: "Soft Indigo" (design 3 of the previews) — navy gradient sidebar,
   icons on rounded tiles, the current page's tile in gold.
   ========================================================================== */

const HR_ROLES: AppRole[] = ["admin", "super_admin", "hr"];
const IDLE_MS = 30 * 60_000;
const HOME = "/eservice/";
const APPLICATIONS = "/eservice/hr/applications/";
const ONBOARDING = "/eservice/hr/onboarding/";
const FILINGS = "/eservice/hr/filings/";
const BADGE_REFRESH_MS = 60_000;
/** Menus that start folded unless the current page is inside them */
const FOLDED = ["บริการ"];

export interface EserviceSession {
  userId: string;
  email: string;
  /** null = an HR officer who has no employee profile */
  employee: Employee | null;
  /** E-Service HR (can_eservice_hr() in the database) */
  hr: boolean;
  /** Has at least one direct report */
  manager: boolean;
  /** An active back-office role, if any — all but "hr" get the switch to /admin */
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

type NavItem = { href: string; label: string; icon: typeof Send; show?: (s: EserviceSession) => boolean; soon?: boolean; keywords?: string };
/** A row of a collapsible menu: a page, a sub-menu (`children`), or neither = "coming soon" */
type SubItem = { label: string; href?: string; keywords?: string; children?: SubItem[] };
/** `collapsible` = one menu row that opens and closes its pages */
type NavGroup = { title: string; items: NavItem[]; collapsible?: typeof Send; hideTitle?: boolean; tree?: SubItem[] };
const SERVICES: SubItem[] = [
  { label: "Helpdesk", href: "/eservice/services/helpdesk/", keywords: "แจ้งซ่อม IT ระบบ ซอฟต์แวร์ ขอสิทธิ์" },
  { label: "การจองทรัพยากร", children: [{ label: "จองห้องประชุม", href: "/eservice/services/rooms/", keywords: "ห้อง ประชุม จอง" }, { label: "จองรถยนต์", href: "/eservice/services/vehicles/", keywords: "รถ ยานพาหนะ จอง เดินทาง" }] },
  { label: "เบิกจ่ายและจัดซื้อ" },
  { label: "ทรัพย์สินและเอกสาร" },
  { label: "คลังนโยบายและคู่มือ", href: "/eservice/services/library/", keywords: "นโยบาย ระเบียบ ข้อบังคับ คู่มือ เอกสาร สวัสดิการ policy handbook" },
];
const pages = (tree: SubItem[]): NavItem[] => tree.flatMap((t) => [...(t.href ? [{ href: t.href, label: t.label, icon: Wrench, keywords: t.keywords }] : []), ...pages(t.children ?? [])]);
const GROUPS: NavGroup[] = [
  {
    title: "ภาพรวม",
    items: [
      { href: HOME, label: "Dashboard", icon: LayoutDashboard, keywords: "ภาพรวม ลงเวลา เข้างาน wfh รายงาน สรุป export ฝ่ายบุคคล" },
      { href: "/eservice/calendar/", label: "ปฏิทิน", icon: CalendarDays, keywords: "วันหยุด กิจกรรม วันสำคัญ วันลา" },
    ],
  },
  {
    title: "ของฉัน",
    items: [
      { href: "/eservice/attendance/", label: "เวลาเข้างานของฉัน", icon: Clock, show: (s) => Boolean(s.employee), keywords: "ประวัติ ลงเวลา มาสาย ชั่วโมงทำงาน attendance" },
      { href: "/eservice/leave/", label: "ยื่นใบลา", icon: Send, show: (s) => Boolean(s.employee), keywords: "ลาป่วย ลากิจ ลาพักร้อน คำขอลา สถานะ ติดตาม" },
    ],
  },
  {
    title: "สรรหาและพนักงาน",
    items: [
      { href: APPLICATIONS, label: "ใบสมัครงาน", icon: Users, show: (s) => s.hr, keywords: "ผู้สมัคร เรซูเม่ resume recruitment สมัครงาน" },
      { href: "/eservice/hr/careers/", label: "ตำแหน่งงาน", icon: Briefcase, show: (s) => s.hr, keywords: "เปิดรับสมัคร ประกาศงาน careers recruitment" },
      { href: ONBOARDING, label: "พนักงานใหม่", icon: UserPlus, show: (s) => s.hr, keywords: "เช็กลิสต์ checklist onboarding ประกันสังคม เริ่มงาน เอกสาร ปฐมนิเทศ" },
      { href: "/eservice/hr/employees/", label: "จัดการพนักงาน", icon: Contact, show: (s) => s.hr, keywords: "เพิ่มพนักงาน รหัสพนักงาน รายชื่อ แผนก หัวหน้า บัญชี ลาออก employees staff" },
      { href: FILINGS, label: "ยื่นแบบราชการ", icon: Landmark, show: (s) => s.hr, keywords: "ปฏิทิน คร.11 ประกันสังคม สปส กองทุนสงเคราะห์ลูกจ้าง ใบเสร็จ กำหนดส่ง" },
    ],
  },
  {
    title: "จัดการการลา",
    items: [
      { href: "/eservice/leave/approvals/", label: "อนุมัติคำขอลา", icon: CalendarCheck, show: (s) => s.hr || s.manager },
      { href: "/eservice/leave/register/", label: "ทะเบียนวันลา", icon: ClipboardList, show: (s) => s.hr },
      { href: "/eservice/hr/import/", label: "นำเข้าเวลาสแกนบัตร", icon: Upload, show: (s) => s.hr, keywords: "สแกนนิ้ว บัตร import csv excel เวลาเข้างาน" },
    ],
  },
  { title: "บริการ", collapsible: Wrench, tree: SERVICES, items: pages(SERVICES) },
  {
    title: "ระบบ",
    items: [
      // A page of the back office; the same rule as its own menu there (admin / super_admin)
      { href: "/admin/audit-logs/", label: "ประวัติการใช้งาน", icon: History, show: (s) => s.role !== null && canAccess(s.role, "audit"), keywords: "audit log บันทึก ใครทำอะไร ตรวจสอบ ผู้ดูแลระบบ" },
      { href: "/eservice/settings/", label: "ตั้งค่า", icon: Settings, soon: true },
    ],
  },
];
/** A link at the foot of the menu */
const FOOT = "flex items-center gap-2 rounded-[10px] px-2 py-1.5 text-[14px] text-[#C9D3EE] hover:bg-white/[0.07] hover:text-white";
const ALL_ITEMS = GROUPS.flatMap((g) => g.items);

const withSlash = (p: string) => (p.endsWith("/") ? p : `${p}/`);
const loginPath = (next: string) => `/admin/login/?next=${encodeURIComponent(next)}`;

export default function EserviceShell({ children }: { children: ReactNode }) {
  const pathname = withSlash(usePathname() ?? HOME);
  const router = useRouter();
  const [auth, setAuth] = useState<AuthState>(adminConfigured ? { status: "loading" } : { status: "unconfigured" });
  const [menuOpen, setMenuOpen] = useState(false);
  /** Menus the person has closed; everything starts open */
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const toggle = useCallback((key: string) => setClosed((c) => ({ ...c, [key]: !c[key] })), []);
  /** Job applications with status "new", shown on the menu */
  const [newApplications, setNewApplications] = useState(0);
  /** New employees whose social security deadline is near or past */
  const [urgentOnboarding, setUrgentOnboarding] = useState(0);
  /** Government filings that are late or due within a week */
  const [urgentFilings, setUrgentFilings] = useState(0);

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

  const countsApplications = auth.status === "ready" && auth.hr;
  useEffect(() => {
    if (!countsApplications) return;
    let alive = true;
    const run = async () => {
      const [{ count, error }, urgent] = await Promise.all([getSupabase().from("job_applications").select("id", { count: "exact", head: true }).eq("status", "new"), countUrgentOnboarding()]);
      if (!alive) return;
      setNewApplications(error ? 0 : (count ?? 0));
      setUrgentOnboarding(urgent);
    };
    run();
    const timer = window.setInterval(() => document.visibilityState === "visible" && run(), BADGE_REFRESH_MS);
    window.addEventListener(BADGE_EVENT, run);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener(BADGE_EVENT, run);
    };
    // pathname: count again whenever the person moves to another page
  }, [countsApplications, pathname]);

  // Several tables are read for this one, and deadlines change by the day: every ten minutes will do
  useEffect(() => {
    if (!countsApplications) return;
    let alive = true;
    const run = () => countUrgentFilings().then((n) => alive && setUrgentFilings(n));
    run();
    const timer = window.setInterval(() => document.visibilityState === "visible" && run(), 10 * BADGE_REFRESH_MS);
    window.addEventListener(BADGE_EVENT, run);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener(BADGE_EVENT, run);
    };
  }, [countsApplications]);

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

  // What the top bar's search can jump to: the menu this account sees, plus the sections of the dashboard
  const entries: SearchEntry[] = [
    ...ALL_ITEMS.filter(visible).map((n) => ({ href: n.href, label: n.label, keywords: n.keywords ?? "" })),
    ...(auth.employee ? [{ href: "/eservice/profile/", label: "ข้อมูลส่วนตัว", keywords: "โปรไฟล์ profile เงินเดือน payroll เอกสาร" }] : []),
  ];

  return (
    <EserviceContext.Provider value={session}>
      <ToastProvider>
        <div className="min-h-screen bg-[#F3F5FA] font-sarabun text-[#172033] lg:flex">
          {menuOpen && <button type="button" aria-label="ปิดเมนู" className="fixed inset-0 z-40 cursor-default bg-[#0A1228]/45 lg:hidden" onClick={() => setMenuOpen(false)} />}

          <aside
            className={`fixed inset-y-0 left-0 z-50 flex w-[272px] max-w-[85vw] flex-col bg-gradient-to-b from-[#1F3A82] via-[#17295E] via-55% to-[#13224F] text-[#DCE3F5] transition-[transform,visibility] duration-300 ease-out motion-reduce:transition-none lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-[256px] lg:shrink-0 lg:translate-x-0 ${
              menuOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full max-lg:invisible"
            }`}
          >
            <div className="flex shrink-0 items-center gap-3 px-[18px] pb-3 pt-5">
              <Image src="/img/csg-emblem.png" alt="" width={36} height={36} className="h-9 w-9 rounded-[10px] bg-white object-contain p-[3px]" />
              <div className="min-w-0 flex-1">
                <p className="font-kanit text-[15px] font-semibold leading-tight text-white">Charoensin Group</p>
                <p className="text-[12px] text-[#A9B6DA]">บริการพนักงาน · E-Service</p>
              </div>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="ปิดเมนู" className="rounded-lg p-2 text-white/70 hover:bg-white/10 lg:hidden">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            <nav aria-label="เมนู E-Service" className="admin-nav-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-2">
              {GROUPS.map((group, i) => {
                const items = group.items.filter(visible);
                if (items.length === 0) return null;
                const GroupIcon = group.collapsible;
                const inside = items.some((item) => item.href === matched?.href);
                const folded = closed[group.title] ?? (FOLDED.includes(group.title) && !inside);
                const subOpen = !folded;
                const listId = `nav-group-${i}`;
                return (
                  <div key={group.title} className={i > 0 ? "mt-3" : "mt-1"}>
                    {GroupIcon ? (
                      <button
                        type="button"
                        onClick={() => setClosed((c) => ({ ...c, [group.title]: !folded }))}
                        aria-expanded={subOpen}
                        aria-controls={listId}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left font-kanit text-[15px] transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-[#C8A96A] ${inside ? "font-medium text-white" : "text-[#DCE3F5]"}`}
                      >
                        <span className={`grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px] ${inside && !subOpen ? "bg-[#C8A96A] text-[#17295E]" : "bg-white/[0.08]"}`}>
                          <GroupIcon className="h-4 w-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1 whitespace-nowrap">{group.title}</span>
                        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${subOpen ? "" : "-rotate-90"}`} aria-hidden />
                      </button>
                    ) : group.hideTitle ? null : (
                      <p className="px-2 pb-1 text-[12px] text-[#8D9CC7]">{group.title}</p>
                    )}
                    {group.tree ? (
                      <SubList id={listId} hidden={!subOpen} tree={group.tree} current={matched?.href} closed={closed} toggle={toggle} onNavigate={() => setMenuOpen(false)} />
                    ) : (
                    <ul id={listId} hidden={Boolean(GroupIcon) && !subOpen} className={GroupIcon ? "ml-[23px] mt-0.5 space-y-0.5 border-l border-white/15 pl-3" : "space-y-0.5"}>
                      {items.map(({ href, label, icon: Icon, soon }) => {
                        const active = matched?.href === href;
                        return (
                          <li key={href}>
                            <Link
                              href={href}
                              onClick={() => setMenuOpen(false)}
                              aria-current={active ? "page" : undefined}
                              className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 font-kanit text-[15px] transition-colors focus-visible:outline-2 focus-visible:outline-[#C8A96A] ${
                                active ? (GroupIcon ? "bg-[#6258AE] font-medium text-white" : "bg-white/[0.13] font-medium text-white") : "text-[#DCE3F5] hover:bg-white/[0.07] hover:text-white"
                              }`}
                            >
                              {!GroupIcon && (
                                <span className={`grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px] ${active ? "bg-[#C8A96A] text-[#17295E]" : "bg-white/[0.08]"}`}>
                                  <Icon className="h-4 w-4" aria-hidden />
                                </span>
                              )}
                              <span className={`min-w-0 flex-1 whitespace-nowrap ${GroupIcon ? "py-0.5" : ""} `}>{label}</span>
                              {href === APPLICATIONS && newApplications > 0 && (
                                <span aria-label={`ใบสมัครใหม่ ${newApplications} รายการ`} className="min-w-[22px] shrink-0 rounded-full bg-[#C8A96A] px-1.5 text-center font-sarabun text-[12px] font-bold leading-[20px] text-[#17295E]">
                                  {newApplications > 99 ? "99+" : newApplications}
                                </span>
                              )}
                              {href === ONBOARDING && urgentOnboarding > 0 && (
                                <span aria-label={`ใกล้หรือเลยกำหนดประกันสังคม ${urgentOnboarding} คน`} className="min-w-[22px] shrink-0 rounded-full bg-[#D64545] px-1.5 text-center font-sarabun text-[12px] font-bold leading-[20px] text-white">
                                  {urgentOnboarding > 99 ? "99+" : urgentOnboarding}
                                </span>
                              )}
                              {href === FILINGS && urgentFilings > 0 && (
                                <span aria-label={`แบบที่ใกล้หรือเลยกำหนด ${urgentFilings} รายการ`} className="min-w-[22px] shrink-0 rounded-full bg-[#D64545] px-1.5 text-center font-sarabun text-[12px] font-bold leading-[20px] text-white">
                                  {urgentFilings > 99 ? "99+" : urgentFilings}
                                </span>
                              )}
                              {soon && <span className="shrink-0 whitespace-nowrap rounded-full bg-[#C8A96A]/20 px-[7px] text-[11px] leading-[18px] text-[#E7D3A6]">เร็วๆ นี้</span>}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                    )}
                  </div>
                );
              })}
            </nav>

            <div className="shrink-0 border-t border-white/10 px-3 py-2">
              <ProfileCard href={auth.employee ? "/eservice/profile/" : null} current={pathname === "/eservice/profile/"} onClick={() => setMenuOpen(false)}>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[#C8A96A] font-kanit text-sm font-semibold text-[#17295E]" aria-hidden>
                  {who.trim().charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-medium text-white" title={auth.email}>
                    {who}
                  </p>
                  {subtitle && <p className="truncate text-[12px] text-[#A9B6DA]">{subtitle}</p>}
                </div>
              </ProfileCard>
              {auth.role && auth.role !== "hr" && (
                <Link href="/admin/" className={FOOT}>
                  <ArrowLeftRight className="h-4 w-4" aria-hidden />
                  ไประบบหลังบ้าน
                </Link>
              )}
              <div className="flex items-center justify-between gap-1">
                <a href="/" target="_blank" rel="noopener" className={FOOT}>
                  <ExternalLink className="h-4 w-4" aria-hidden />
                  หน้าเว็บไซต์
                </a>
                <button type="button" onClick={signOut} className={`${FOOT} !text-[#F2A7A7] hover:!text-[#FFD5CF]`}>
                  <LogOut className="h-4 w-4" aria-hidden />
                  ออกจากระบบ
                </button>
              </div>
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            <TopBar session={session} entries={entries} pathname={pathname} menuOpen={menuOpen} onMenu={() => setMenuOpen(true)} onSignOut={signOut} />
            <main className="px-4 py-5 sm:px-8 sm:py-6">
            <div className="mx-auto w-full max-w-[1280px]">
              {blocked ? (
                <div className="flex min-h-[60vh] items-center justify-center">
                  <Notice title="บัญชีนี้ไม่มีสิทธิ์เข้าหน้านี้">
                    หน้า “{matched?.label}” เปิดได้เฉพาะผู้ที่เกี่ยวข้อง
                    <div className="mt-5 flex justify-center">
                      <Link href={HOME} className={btnPrimary}>
                        กลับหน้า Dashboard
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
        </div>
      </ToastProvider>
    </EserviceContext.Provider>
  );
}

/** The rows under "บริการ", with its own sub-menu one level down */
function SubList({ id, hidden, tree, current, closed, toggle, onNavigate }: { id: string; hidden?: boolean; tree: SubItem[]; current?: string; closed: Record<string, boolean>; toggle: (key: string) => void; onNavigate: () => void }) {
  const row = "flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left font-kanit text-[15px]";
  const hover = "transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-[#C8A96A]";
  return (
    <ul id={id} hidden={hidden} className="ml-[23px] mt-0.5 space-y-0.5 border-l border-white/15 pl-3">
      {tree.map((item) => {
        const open = !closed[item.label];
        const subId = `nav-sub-${item.label}`.replace(/\s+/g, "-");
        const active = Boolean(item.href) && item.href === current;
        return (
          <li key={item.label}>
            {item.href ? (
              <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={`${row} ${hover} ${active ? "bg-[#6258AE] font-medium text-white" : "text-[#DCE3F5]"}`}>
                {item.label}
              </Link>
            ) : item.children ? (
              <>
                <button type="button" onClick={() => toggle(item.label)} aria-expanded={open} aria-controls={subId} className={`${row} ${hover} text-[#DCE3F5]`}>
                  <span className="min-w-0 flex-1">{item.label}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? "" : "-rotate-90"}`} aria-hidden />
                </button>
                <SubList id={subId} hidden={!open} tree={item.children} current={current} closed={closed} toggle={toggle} onNavigate={onNavigate} />
              </>
            ) : (
              <span className={`${row} flex-wrap justify-between gap-y-0 text-[#AEBADC]`}>
                <span>{item.label}</span>
                <span className="whitespace-nowrap rounded-full bg-[#C8A96A]/20 px-[7px] font-sarabun text-[11px] leading-[18px] text-[#E7D3A6]">เร็วๆ นี้</span>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The name at the foot of the menu; a link to the profile for people who have one */
function ProfileCard({ href, current, onClick, children }: { href: string | null; current: boolean; onClick: () => void; children: ReactNode }) {
  const base = "mb-1 flex items-center gap-2.5 rounded-xl p-2";
  if (!href) return <div className={`${base} bg-white/[0.07]`}>{children}</div>;
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={current ? "page" : undefined}
      title="ดูข้อมูลส่วนตัว"
      className={`${base} transition-colors hover:bg-white/[0.14] focus-visible:outline-2 focus-visible:outline-[#C8A96A] ${current ? "bg-white/[0.13] ring-1 ring-inset ring-[#C8A96A]/60" : "bg-white/[0.07]"}`}
    >
      {children}
    </Link>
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
