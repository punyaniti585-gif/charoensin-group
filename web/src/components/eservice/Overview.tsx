"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Briefcase, CalendarDays, Clock, Fingerprint, ListChecks, Loader2, LogOut, Send, Shield, Thermometer, TreePalm, type LucideIcon } from "lucide-react";
import { EmptyState, ErrorNote, useLoad, useToast } from "@/components/admin/ui";
import { checkIn, checkOut, eserviceErrorText, fetchAttendance, fetchLeaveTypes, fetchMyBalances, fetchRecentAttendance, fetchTrafficLight } from "@/lib/eservice/api";
import { TRAFFIC_LABEL, bangkokToday, formatDays, formatTime, remainingDays, type TrafficRow, type TrafficStatus } from "@/lib/eservice/types";
import CalendarCard from "./CalendarCard";
import { useEservice } from "./EserviceShell";
import HrReport from "./HrReport";

/* /eservice — today's attendance, own leave balance, traffic light per department.
   Look: "Soft Indigo" (design 3 of the previews): the attendance card is the
   focal point, leave balances as tiles with an icon, departments as stacked bars. */

const CARD = "rounded-[18px] bg-white p-5 shadow-[0_1px_2px_rgba(23,41,94,0.06),0_8px_24px_-16px_rgba(23,41,94,0.18)] sm:p-[22px]";

/** Traffic colours, shared by the status chip, the legend and the bars */
const TRAFFIC = { green: "#1F9D63", yellow: "#E0A21B", red: "#D64545", none: "#B7BECC" } as const;
const STATUS_DOT: Record<TrafficStatus, string> = { present: "#34C77B", wfh: TRAFFIC.yellow, late: TRAFFIC.yellow, leave: TRAFFIC.yellow, absent: TRAFFIC.red };

const clockText = (d: Date) => d.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });

/** The current time, refreshed every 15 seconds */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function CardHead({ id, title, sub, action }: { id: string; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div>
        <h2 id={id} className="font-kanit text-[17px] font-semibold">
          {title}
        </h2>
        {sub && <p className="text-[13.5px] text-[#5F6A80]">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

function Loading() {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-[15px] opacity-70" role="status">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      กำลังโหลด…
    </div>
  );
}

/* ---------------- Attendance (hero) ---------------- */

function Attendance({ employeeId, onSaved }: { employeeId: string; onSaved: () => void }) {
  const toast = useToast();
  const now = useNow();
  const today = bangkokToday();
  const { data, error, loading, reload } = useLoad(useCallback(() => fetchAttendance(employeeId, today), [employeeId, today]));
  const [wfh, setWfh] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await action();
      toast(true, done);
      reload();
      onSaved();
    } catch (e) {
      toast(false, eserviceErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  const status = data ? TRAFFIC_LABEL[data.traffic_status] : "ยังไม่ลงเวลา";
  const dot = data ? STATUS_DOT[data.traffic_status] : TRAFFIC.none;

  return (
    <section aria-labelledby="att-title" className="relative overflow-hidden rounded-[18px] bg-gradient-to-br from-[#17295E] to-[#2B4AA8] p-5 text-white shadow-[0_12px_32px_-18px_rgba(23,41,94,0.7)] sm:p-[26px]">
      {/* Decorative ring, top right */}
      <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border-[36px] border-white/[0.06]" />

      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <h2 id="att-title" className="font-kanit text-[17px] font-semibold">
          ลงเวลาวันนี้
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.12] px-3 py-1 text-[13.5px]">
          <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: dot }} />
          {status}
        </span>
      </div>

      <p className="relative mt-3.5 font-kanit text-[42px] font-medium leading-none tabular-nums sm:text-[52px]" aria-label={`เวลาปัจจุบัน ${clockText(now)} น.`}>
        {clockText(now)}
      </p>
      <p className="relative mt-1.5 text-[13.5px] text-[#C4CFEE]">เวลาปัจจุบัน (เวลาประเทศไทย)</p>

      {loading ? (
        <Loading />
      ) : error ? (
        <div className="relative mt-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : (
        <>
          <dl className="relative mb-5 mt-3.5 flex flex-wrap gap-x-6 gap-y-2">
            <div>
              <dt className="text-[13px] text-[#AFC0EA]">เข้างาน</dt>
              <dd className="font-kanit text-xl font-medium tabular-nums">{data?.check_in_at ? formatTime(data.check_in_at) : "--:--"}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-[#AFC0EA]">ออกงาน</dt>
              <dd className="font-kanit text-xl font-medium tabular-nums">{data?.check_out_at ? formatTime(data.check_out_at) : "--:--"}</dd>
            </div>
          </dl>

          <div className="relative flex flex-wrap items-center gap-3">
            {!data?.check_in_at ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => checkIn(wfh), "ลงเวลาเข้างานแล้ว")}
                  className="inline-flex items-center justify-center gap-2.5 rounded-[14px] bg-[#34C77B] px-6 py-[13px] font-kanit text-base font-semibold text-[#0B2E1C] shadow-[0_10px_24px_-10px_rgba(52,199,123,0.8)] transition-transform hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A96A] active:scale-[0.98] disabled:opacity-60 motion-reduce:transition-none max-sm:w-full"
                >
                  {busy ? <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden /> : <Fingerprint className="h-[18px] w-[18px]" aria-hidden />}
                  ลงเวลาเข้างาน
                </button>
                <WorkPlace wfh={wfh} onChange={setWfh} disabled={busy} />
              </>
            ) : !data.check_out_at ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => run(checkOut, "ลงเวลาออกงานแล้ว")}
                className="inline-flex items-center justify-center gap-2.5 rounded-[14px] bg-[#C8A96A] px-6 py-[13px] font-kanit text-base font-semibold text-[#2A1E05] shadow-[0_10px_24px_-10px_rgba(200,169,106,0.8)] transition-transform hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-[0.98] disabled:opacity-60 motion-reduce:transition-none max-sm:w-full"
              >
                {busy ? <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden /> : <LogOut className="h-[18px] w-[18px]" aria-hidden />}
                ลงเวลาออกงาน
              </button>
            ) : (
              <span className="rounded-full bg-white/[0.12] px-3 py-1 text-[13.5px]">ลงเวลาครบแล้วสำหรับวันนี้</span>
            )}
          </div>
          <p className="relative mt-4 text-[12.5px] text-[#AFC0EA]">เวลาที่บันทึกเป็นเวลาของระบบ ไม่ใช่เวลาของเครื่องที่ใช้</p>
        </>
      )}
    </section>
  );
}

/** "ที่ออฟฟิศ | WFH" segmented switch, coloured for the navy card */
function WorkPlace({ wfh, onChange, disabled }: { wfh: boolean; onChange: (wfh: boolean) => void; disabled: boolean }) {
  const options = [
    { value: false, label: "ที่ออฟฟิศ" },
    { value: true, label: "WFH" },
  ];
  return (
    <div role="group" aria-label="สถานที่ทำงานวันนี้" className="inline-flex rounded-xl bg-white/[0.12] p-1 ring-1 ring-white/15">
      {options.map((o) => {
        const on = wfh === o.value;
        return (
          <button
            key={o.label}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={`rounded-lg px-4 py-1.5 text-[14.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C8A96A] disabled:cursor-not-allowed motion-reduce:transition-none ${
              on ? "bg-white font-semibold text-[#17295E] shadow-sm" : "text-[#DCE3F5] hover:bg-white/10 hover:text-white"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Leave balances ---------------- */

const LEAVE_LOOK: Record<string, { icon: LucideIcon; tint: string; tone: string }> = {
  SICK: { icon: Thermometer, tint: "#FDECEC", tone: "#C24141" },
  PERSONAL: { icon: Briefcase, tint: "#FFF5DF", tone: "#A9770E" },
  ANNUAL: { icon: TreePalm, tint: "#E7F0FF", tone: "#2B4AA8" },
};
const LEAVE_DEFAULT = { icon: CalendarDays, tint: "#EEF1F7", tone: "#17295E" };

function Balances({ employeeId }: { employeeId: string }) {
  const year = Number(bangkokToday().slice(0, 4));
  const loader = useCallback(async () => {
    const [types, balances] = await Promise.all([fetchLeaveTypes(), fetchMyBalances(employeeId, year)]);
    return types.map((type) => {
      const b = balances.find((row) => row.leave_type_id === type.id);
      // No row yet = nothing requested this year: the type's default applies on the first request
      return { type, entitled: b ? b.entitled_days + b.carried_over_days : type.default_days_per_year, used: b?.used_days ?? 0, pending: b?.pending_days ?? 0, left: b ? remainingDays(b) : type.default_days_per_year };
    });
  }, [employeeId, year]);
  const { data, error, loading, reload } = useLoad(loader);

  return (
    <section aria-labelledby="bal-title" className={CARD}>
      <CardHead
        id="bal-title"
        title="วันลาคงเหลือ"
        sub={`ปี ${year + 543}`}
        action={
          <Link href="/eservice/leave/" className="group inline-flex items-center gap-1 text-[14px] font-medium text-[#2B4AA8] hover:underline focus-visible:outline-2 focus-visible:outline-[#C8A96A]">
            ยื่นคำขอลา
            <ArrowRight className="h-[15px] w-[15px] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
          </Link>
        }
      />
      {loading ? (
        <Loading />
      ) : error ? (
        <div className="mt-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyState title="ยังไม่มีประเภทการลา" hint="ฝ่ายบุคคลยังไม่ได้ตั้งค่าประเภทการลา" />
      ) : (
        <ul className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-2.5">
          {data.map(({ type, entitled, used, pending, left }) => {
            const look = LEAVE_LOOK[type.code] ?? LEAVE_DEFAULT;
            const Icon = look.icon;
            return (
              <li key={type.id} className="flex items-center gap-3.5 rounded-[14px] bg-[#F6F8FC] p-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: look.tint, color: look.tone }}>
                  <Icon className="h-[19px] w-[19px]" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-[14.5px] font-medium">{type.name_th}</p>
                  <p className="text-[12.5px] text-[#8F98AB]">
                    ใช้ไป {formatDays(used)} · รอ {formatDays(pending)}
                  </p>
                </div>
                <p className="ml-auto whitespace-nowrap font-kanit text-[26px] font-semibold text-[#17295E]" aria-label={`คงเหลือ ${formatDays(left)} จาก ${formatDays(entitled)} วัน`}>
                  {formatDays(left)} <span className="font-sarabun text-[13px] font-normal text-[#5F6A80]">/ {formatDays(entitled)}</span>
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ---------------- Traffic light per department ---------------- */

const LEGEND = [
  { key: "green", color: TRAFFIC.green, label: "มาทำงาน" },
  { key: "yellow", color: TRAFFIC.yellow, label: "สาย / WFH / ลา" },
  { key: "red", color: TRAFFIC.red, label: "ขาดงาน" },
  { key: "not_reported", color: TRAFFIC.none, label: "ยังไม่ลงเวลา" },
] as const;

function DepartmentRow({ row }: { row: TrafficRow }) {
  const name = (
    <div className="min-w-0">
      <p className="truncate font-semibold">{row.department_name_th}</p>
      <p className="text-[12.5px] text-[#8F98AB]">{row.department_code}</p>
    </div>
  );
  const total = <p className="whitespace-nowrap text-right font-kanit text-[15px] font-medium tabular-nums text-[#5F6A80]">{row.headcount} คน</p>;

  if (row.suppressed) {
    return (
      <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-2 rounded-[14px] border border-[#E3E7F0] px-3.5 py-3 md:grid-cols-[180px_56px_minmax(0,1fr)]">
        {name}
        {total}
        <p className="col-span-full flex items-center gap-1.5 text-[13px] text-[#8F98AB] md:col-span-1">
          <Shield className="h-[15px] w-[15px] shrink-0" aria-hidden />
          ไม่แสดงรายสถานะ (แผนกขนาดเล็ก · คุ้มครองข้อมูลส่วนบุคคล)
        </p>
      </li>
    );
  }

  const parts = LEGEND.map((l) => ({ ...l, value: row[l.key] ?? 0 }));
  const label = parts.map((p) => `${p.label} ${p.value}`).join(", ");
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-2 rounded-[14px] border border-[#E3E7F0] px-3.5 py-3 md:grid-cols-[180px_56px_minmax(0,1fr)] 2xl:grid-cols-[200px_56px_minmax(0,1fr)_200px]">
      {name}
      {total}
      <div className="col-span-full flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-[#EEF1F7] md:col-span-1" role="img" aria-label={label}>
        {parts.map((p) =>
          p.value > 0 ? (
            <span
              key={p.key}
              className="h-full"
              style={{ background: p.color, width: `${(p.value / Math.max(row.headcount, 1)) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      <p className="col-span-full flex flex-wrap gap-3 text-[14px] tabular-nums md:col-start-3 2xl:col-span-1 2xl:col-start-auto 2xl:justify-end" aria-hidden>
        {parts.map((p) => (
          <span key={p.key} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
            {p.value}
          </span>
        ))}
      </p>
    </li>
  );
}

function TrafficLight() {
  const { data, error, loading, reload } = useLoad(useCallback(() => fetchTrafficLight(), []));

  return (
    <section aria-labelledby="tl-title" className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div>
          <h2 id="tl-title" className="font-kanit text-[17px] font-semibold">
            สถานะการมาทำงานรายแผนก
          </h2>
          <p className="text-[13.5px] text-[#5F6A80]">วันนี้ · นับจำนวนคน ไม่แสดงชื่อ</p>
        </div>
        <p className="flex flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-[#5F6A80]">
          {LEGEND.map((l) => (
            <span key={l.key} className="inline-flex items-center gap-1.5">
              <span aria-hidden className="h-[9px] w-[9px] rounded-full" style={{ background: l.color }} />
              {l.label}
            </span>
          ))}
        </p>
      </div>
      {loading ? (
        <Loading />
      ) : error ? (
        <div className="mt-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyState title="ยังไม่มีข้อมูลแผนก" hint="จะแสดงเมื่อมีพนักงานที่ระบุแผนกแล้ว" />
      ) : (
        <ul className="mt-4 grid gap-2">
          {data.map((row) => (
            <DepartmentRow key={row.department_id} row={row} />
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------- Shortcuts ---------------- */

const SHORTCUTS: { href: string; label: string; hint: string; icon: LucideIcon }[] = [
  { href: "/eservice/leave/", label: "ยื่นคำขอลา", hint: "แนบไฟล์ได้", icon: Send },
  { href: "/eservice/leave/", label: "ติดตามคำขอ", hint: "สถานะคำขอลา", icon: ListChecks },
  { href: "#attendance-log", label: "การเข้างาน", hint: "ประวัติล่าสุด", icon: Clock },
  { href: "/eservice/calendar/", label: "ปฏิทิน", hint: "วันหยุดและกิจกรรม", icon: CalendarDays },
];

function Shortcuts() {
  return (
    <nav aria-label="ทางลัด" className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {SHORTCUTS.map(({ href, label, hint, icon: Icon }) => (
        <Link
          key={label}
          href={href}
          className="flex items-center gap-2.5 rounded-2xl border border-[#E3E7F0] bg-white p-3 transition-transform hover:-translate-y-0.5 hover:border-[#C8A96A] focus-visible:outline-2 focus-visible:outline-[#C8A96A] motion-reduce:transition-none"
        >
          <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] bg-[#EAF0FF] text-[#2B4AA8]">
            <Icon className="h-[18px] w-[18px]" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block font-kanit text-[15px] font-medium leading-snug">{label}</span>
            <span className="hidden text-[12.5px] text-[#8F98AB] sm:block">{hint}</span>
          </span>
        </Link>
      ))}
    </nav>
  );
}

/* ---------------- Own attendance history ---------------- */

const shortDay = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short" });

function History({ employeeId }: { employeeId: string }) {
  const { data, error, loading, reload } = useLoad(useCallback(() => fetchRecentAttendance(employeeId, 5), [employeeId]));

  return (
    <section id="attendance-log" aria-labelledby="log-title" className={`${CARD} scroll-mt-20`}>
      <h2 id="log-title" className="font-kanit text-[17px] font-semibold">
        การเข้างานล่าสุด
      </h2>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <div className="mt-3">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : !data || data.length === 0 ? (
        <p className="mt-2 text-[14.5px] text-[#8F98AB]">ยังไม่มีประวัติการลงเวลา</p>
      ) : (
        <ul className="mt-2">
          {data.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-[#E3E7F0] py-2 text-[14.5px]">
              <span className="min-w-[88px]">{shortDay(row.work_date)}</span>
              <span className="tabular-nums">
                {row.check_in_at ? formatTime(row.check_in_at) : "--:--"} – {row.check_out_at ? formatTime(row.check_out_at) : "--:--"}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[13px] text-[#5F6A80]">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: STATUS_DOT[row.traffic_status] }} />
                {row.traffic_status === "wfh" ? "WFH" : TRAFFIC_LABEL[row.traffic_status]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------------- Page ---------------- */

export default function Overview() {
  const { employee, hr } = useEservice();
  // Bumped after a check-in or check-out so the history list is read again
  const [saved, setSaved] = useState(0);
  return (
    <>
      <h1 className="sr-only">Dashboard</h1>
      <div className="grid grid-cols-1 items-start gap-[18px] xl:grid-cols-[minmax(0,1fr)_320px] xl:grid-rows-[auto_1fr]">
        <div className="grid min-w-0 gap-[18px]">
          {employee ? (
            <>
              <Shortcuts />
              <Attendance employeeId={employee.id} onSaved={() => setSaved((n) => n + 1)} />
              <Balances employeeId={employee.id} />
            </>
          ) : (
            <div className={`${CARD} flex gap-3 text-[15px] text-[#5F6A80]`}>
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#2B4AA8]" aria-hidden />
              บัญชีนี้เข้าใช้งานในฐานะฝ่ายบุคคล จึงไม่มีการลงเวลาและวันลาของตัวเอง ดูรายงานฝ่ายบุคคลด้านล่าง หรือใช้เมนูในกลุ่ม “จัดการการลา”
            </div>
          )}
        </div>
        <div className="grid min-w-0 items-start gap-[18px] md:grid-cols-2 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:grid-cols-1">
          <CalendarCard employeeId={employee?.id ?? null} className={CARD} />
          {employee && <History key={saved} employeeId={employee.id} />}
        </div>
        <div className="min-w-0 xl:col-start-1">
          <TrafficLight />
        </div>
      </div>
      {hr && <HrReport />}
    </>
  );
}
