"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, LogOut, Menu, Search, UserRound } from "lucide-react";
import { getSupabase } from "@/lib/admin/supabase";
import { fetchMyRequests, fetchPendingRequests } from "@/lib/eservice/api";
import { LEAVE_STATUS_LABEL, formatDate, type LeaveStatus } from "@/lib/eservice/types";
import type { EserviceSession } from "./EserviceShell";

/* The bar above every /eservice page: greeting, menu search, notifications
   (the person's own leave requests + what is waiting for their decision) and
   the profile card. Everything shown is read through row level security. */

export interface SearchEntry {
  href: string;
  label: string;
  keywords?: string;
}

interface Props {
  session: EserviceSession;
  entries: SearchEntry[];
  /** Changes on navigation, so notifications are read again */
  pathname: string;
  onMenu: () => void;
  menuOpen: boolean;
  onSignOut: () => void;
}

type PopName = "search" | "bell" | "profile" | null;

const STATUS_DOT: Record<LeaveStatus, string> = { pending: "#E0A21B", approved: "#1F9D63", rejected: "#D64545", cancelled: "#B7BECC" };
const ROUND = "relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#E3E7F0] bg-white text-[#17295E] hover:bg-[#F3F5FA] focus-visible:outline-2 focus-visible:outline-[#C8A96A]";
const POP = "z-30 rounded-2xl border border-[#E3E7F0] bg-white p-2 shadow-[0_18px_40px_-18px_rgba(23,41,94,0.35)] max-md:fixed max-md:inset-x-3 max-md:top-[64px] md:absolute md:right-0 md:top-12 md:w-80";
const ROW = "flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left text-[15px] hover:bg-[#F3F5FA] focus-visible:outline-2 focus-visible:outline-[#C8A96A]";

interface Note {
  key: string;
  href: string;
  title: string;
  detail: string;
  color: string;
}

function useNotifications(session: EserviceSession, pathname: string) {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [failed, setFailed] = useState(false);
  const employeeId = session.employee?.id ?? null;
  const approver = session.hr || session.manager;
  const hr = session.hr;

  const load = useCallback(async () => {
    try {
      const [mine, pending] = await Promise.all([
        employeeId ? fetchMyRequests(employeeId) : Promise.resolve([]),
        approver ? fetchPendingRequests(hr, employeeId) : Promise.resolve([]),
      ]);
      const list: Note[] = [];
      if (pending.length > 0) {
        list.push({
          key: `approve:${pending.map((r) => r.id).join(",")}`,
          href: "/eservice/leave/approvals/",
          title: `มีคำขอลารอคุณอนุมัติ ${pending.length} รายการ`,
          detail: "กดเพื่อไปหน้าอนุมัติ",
          color: "#2B4AA8",
        });
      }
      for (const r of mine.slice(0, 5)) {
        list.push({
          key: `${r.id}:${r.status}`,
          href: "/eservice/leave/",
          title: `${r.leave_type?.name_th ?? "คำขอลา"} ${formatDate(r.start_date)} — ${LEAVE_STATUS_LABEL[r.status]}`,
          detail: r.request_no,
          color: STATUS_DOT[r.status],
        });
      }
      setNotes(list);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [employeeId, approver, hr]);

  useEffect(() => {
    const id = window.setTimeout(load, 0);
    return () => window.clearTimeout(id);
  }, [load, pathname]);

  return { notes, failed, load };
}

const readSeen = (key: string): string[] => {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
};

export default function TopBar({ session, entries, pathname, onMenu, menuOpen, onSignOut }: Props) {
  const router = useRouter();
  const [pop, setPop] = useState<PopName>(null);
  const [query, setQuery] = useState("");
  const [mobileSearch, setMobileSearch] = useState(false);
  const root = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const { notes, failed, load } = useNotifications(session, pathname);

  const seenKey = `csg-eservice-seen:${session.userId}`;
  const [seen, setSeen] = useState<string[]>(() => readSeen(seenKey));
  const unread = (notes ?? []).some((n) => !seen.includes(n.key));

  const close = () => {
    setPop(null);
    setQuery("");
    setMobileSearch(false);
  };

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) close();
    };
    const escape = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", escape);
    };
  }, []);

  const toggleBell = () => {
    if (pop === "bell") return close();
    setPop("bell");
    load();
    if (notes) {
      const keys = notes.map((n) => n.key);
      setSeen(keys);
      try {
        window.localStorage.setItem(seenKey, JSON.stringify(keys));
      } catch {
        /* private window: the dot just comes back next time */
      }
    }
  };

  const q = query.trim().toLowerCase();
  const results = q ? entries.filter((e) => `${e.label} ${e.keywords ?? ""}`.toLowerCase().includes(q)) : [];

  const who = session.employee?.full_name_th ?? session.email;
  const today = new Date().toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Bangkok" });

  return (
    <header ref={root} className="sticky top-0 z-30 flex items-center gap-2 border-b border-[#E3E7F0] bg-white px-3 py-2.5 sm:gap-3.5 sm:px-8">
      <button type="button" onClick={onMenu} aria-label="เปิดเมนู" aria-expanded={menuOpen} className={`${ROUND} lg:hidden`}>
        <Menu className="h-5 w-5" aria-hidden />
      </button>
      <div className="mr-auto min-w-0">
        <p className="truncate font-kanit text-[17px] font-semibold text-[#17295E] sm:text-xl">
          สวัสดี <span className="sm:hidden">{who.split(/[ @]/)[0]}</span>
          <span className="hidden sm:inline">{who}</span>
        </p>
        <p className="hidden truncate text-[13.5px] text-[#5F6A80] sm:block" suppressHydrationWarning>
          {today}
        </p>
      </div>

      <form
        role="search"
        className={`md:relative md:block md:w-[min(320px,30vw)] ${mobileSearch ? "fixed inset-x-3 top-[64px] z-30" : "hidden"}`}
        onSubmit={(e) => {
          e.preventDefault();
          if (results[0]) {
            router.push(results[0].href);
            close();
          }
        }}
      >
        <Search className="pointer-events-none absolute left-3.5 top-3 h-[18px] w-[18px] text-[#8F98AB]" aria-hidden />
        <input
          ref={searchInput}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPop("search");
          }}
          placeholder="ค้นหาเมนู เช่น ลาป่วย, ปฏิทิน"
          aria-label="ค้นหาเมนู"
          className="w-full rounded-full border border-[#E3E7F0] bg-[#F3F5FA] py-2 pl-10 pr-4 text-[15px] focus:bg-white focus:outline-2 focus:outline-[#C8A96A] max-md:shadow-lg"
        />
        {pop === "search" && q && (
          <ul className="absolute inset-x-0 top-12 z-30 rounded-2xl border border-[#E3E7F0] bg-white p-2 shadow-[0_18px_40px_-18px_rgba(23,41,94,0.35)]">
            {results.length === 0 ? (
              <li className="px-2.5 py-2 text-[15px] text-[#8F98AB]">ไม่พบเมนูที่ตรงกัน</li>
            ) : (
              results.map((r) => (
                <li key={r.href + r.label}>
                  <Link href={r.href} onClick={close} className={ROW}>
                    {r.label}
                  </Link>
                </li>
              ))
            )}
          </ul>
        )}
      </form>
      <button
        type="button"
        aria-label="ค้นหา"
        aria-expanded={mobileSearch}
        className={`${ROUND} md:hidden`}
        onClick={() => {
          setPop(null);
          setMobileSearch((v) => !v);
          window.setTimeout(() => searchInput.current?.focus(), 0);
        }}
      >
        <Search className="h-[18px] w-[18px]" aria-hidden />
      </button>

      <div className="relative">
        <button type="button" onClick={toggleBell} aria-label={unread ? "การแจ้งเตือน (มีรายการใหม่)" : "การแจ้งเตือน"} aria-expanded={pop === "bell"} className={ROUND}>
          <Bell className="h-[18px] w-[18px]" aria-hidden />
          {unread && <span aria-hidden className="absolute right-2 top-2 h-[9px] w-[9px] rounded-full border-2 border-white bg-[#D64545]" />}
        </button>
        {pop === "bell" && (
          <div className={POP}>
            <p className="px-2.5 py-1.5 font-kanit text-[15px] font-semibold">การแจ้งเตือน</p>
            {failed ? (
              <p className="px-2.5 py-2 text-[14px] text-[#A3271B]">โหลดการแจ้งเตือนไม่สำเร็จ</p>
            ) : notes === null ? (
              <p className="px-2.5 py-2 text-[14px] text-[#8F98AB]">กำลังโหลด…</p>
            ) : notes.length === 0 ? (
              <p className="px-2.5 py-2 text-[14px] text-[#8F98AB]">ยังไม่มีการแจ้งเตือน</p>
            ) : (
              notes.map((n) => (
                <Link key={n.key} href={n.href} onClick={close} className={ROW}>
                  <span aria-hidden className="mt-2 h-[9px] w-[9px] shrink-0 rounded-full" style={{ background: n.color }} />
                  <span className="min-w-0">
                    {n.title}
                    <span className="block text-[13px] text-[#8F98AB]">{n.detail}</span>
                  </span>
                </Link>
              ))
            )}
          </div>
        )}
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => (pop === "profile" ? close() : setPop("profile"))}
          aria-label="ข้อมูลส่วนตัว"
          aria-expanded={pop === "profile"}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-[#C8A96A] bg-[#17295E] font-kanit text-[15px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A96A]"
        >
          {who.trim().charAt(0).toUpperCase()}
        </button>
        {pop === "profile" && (
          <div className={POP}>
            <Profile session={session} />
            {session.employee && (
              <Link href="/eservice/profile/" onClick={close} className={`${ROW} text-[#2B4AA8]`}>
                <UserRound className="mt-0.5 h-4 w-4" aria-hidden /> ดูข้อมูลส่วนตัว
              </Link>
            )}
            <button type="button" onClick={onSignOut} className={`${ROW} text-[#A3271B]`}>
              <LogOut className="mt-0.5 h-4 w-4" aria-hidden /> ออกจากระบบ
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

/** The person's own record. Department and manager appear only when the database lets this account read them. */
function Profile({ session }: { session: EserviceSession }) {
  const { employee, email } = session;
  const [more, setMore] = useState<{ department?: string; manager?: string }>({});

  useEffect(() => {
    if (!employee) return;
    let alive = true;
    const supabase = getSupabase();
    (async () => {
      const [dep, mgr] = await Promise.all([
        employee.department_id ? supabase.from("departments").select("*").eq("id", employee.department_id).maybeSingle() : null,
        employee.manager_id ? supabase.from("employees").select("full_name_th").eq("id", employee.manager_id).maybeSingle() : null,
      ]);
      if (!alive) return;
      const department = dep?.data as { name_th?: string } | null | undefined;
      const manager = mgr?.data as { full_name_th?: string } | null | undefined;
      setMore({ department: department?.name_th, manager: manager?.full_name_th });
    })();
    return () => {
      alive = false;
    };
  }, [employee]);

  const rows: [string, ReactNode][] = [
    ["รหัส", employee?.employee_code],
    ["ตำแหน่ง", employee?.position],
    ["แผนก", more.department],
    ["หัวหน้า", more.manager],
    ["เริ่มงาน", employee?.hire_date ? formatDate(employee.hire_date) : null],
    ["อีเมล", email],
  ];

  return (
    <div className="px-2.5 py-1.5">
      <p className="font-kanit text-[15px] font-semibold">{employee?.full_name_th ?? "บัญชีฝ่ายบุคคล"}</p>
      <dl className="mb-1.5 mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3.5 gap-y-1 text-[14.5px]">
        {rows
          .filter(([, value]) => Boolean(value))
          .map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-[#8F98AB]">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
      </dl>
    </div>
  );
}
