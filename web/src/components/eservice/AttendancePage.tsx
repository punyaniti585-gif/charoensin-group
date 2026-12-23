"use client";

import { useCallback, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge, EmptyState, ErrorNote, Spinner, useLoad } from "@/components/admin/ui";
import type { Tone } from "@/lib/admin/types";
import { DAY_STATUS_LABEL, SHIFT_MINUTES, buildRows, fetchAttendanceBetween, fetchLateAfter, fetchLeaveBetween, formatMinutes, monthBefore, monthStart, totals, type DayRow, type DayStatus } from "@/lib/eservice/attendance";
import { bangkokToday, formatDate, formatTime } from "@/lib/eservice/types";
import { useEservice } from "./EserviceShell";
import { CARD, DateField } from "./fields";

/* /eservice/attendance — the signed-in employee's own days (lib/eservice/attendance.ts) */

const PAGE_SIZE = 10;
const STATUS_TONE: Record<DayStatus, Tone> = { normal: "green", late: "gold", leave: "blue", absent: "red" };
const selectCls = "w-full rounded-xl border border-[#D5DBEA] bg-white px-3 py-2 text-[15px] outline-none focus:ring-2 focus:ring-[#2B4AA8]/30";

/** The four cards: the current month up to today, compared with the same days of the month before */
async function loadMonth(employeeId: string, today: string) {
  const from = monthStart(today);
  const prevTo = monthBefore(today);
  const prevFrom = monthStart(prevTo);
  const [logs, leaves, lateAfter] = await Promise.all([fetchAttendanceBetween(employeeId, prevFrom, today), fetchLeaveBetween(employeeId, from, today), fetchLateAfter()]);
  return {
    now: totals(buildRows(logs.filter((l) => l.work_date >= from), [], from, today, lateAfter)),
    before: totals(buildRows(logs.filter((l) => l.work_date <= prevTo), [], prevFrom, prevTo, lateAfter)),
    hadBefore: logs.some((l) => l.work_date <= prevTo),
    leaveCount: leaves.filter((l) => l.status === "approved").length,
    leaveWaiting: leaves.filter((l) => l.status === "pending").length,
  };
}

async function loadRows(employeeId: string, from: string, to: string) {
  if (!from || !to || from > to) return [];
  const [logs, leaves, lateAfter] = await Promise.all([fetchAttendanceBetween(employeeId, from, to), fetchLeaveBetween(employeeId, from, to), fetchLateAfter()]);
  return buildRows(logs, leaves, from, to, lateAfter);
}

const change = (diff: number) => (diff === 0 ? "เท่ากับช่วงเดียวกันของเดือนก่อน" : `${diff > 0 ? "+" : "−"} ${formatMinutes(diff)} จากช่วงเดียวกันของเดือนก่อน`);

export default function AttendancePage() {
  const { employee } = useEservice();
  const employeeId = employee?.id ?? "";
  const today = bangkokToday();
  const [from, setFrom] = useState(monthStart(today));
  const [to, setTo] = useState(today);
  const [record, setRecord] = useState<"all" | "complete" | "incomplete">("all");
  const [place, setPlace] = useState<"all" | "onsite" | "wfh">("all");
  const [status, setStatus] = useState<"all" | DayStatus>("all");
  const [page, setPage] = useState(1);

  const month = useLoad(useCallback(() => loadMonth(employeeId, today), [employeeId, today]));
  const list = useLoad(useCallback(() => loadRows(employeeId, from, to), [employeeId, from, to]));

  const rows = (list.data ?? []).filter(
    (r) =>
      (record === "all" || (record === "complete" ? r.worked !== null : r.checkIn !== null && r.checkOut === null)) &&
      (place === "all" || r.place === place) &&
      (status === "all" || r.status === status),
  );
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  /** Any filter change starts again at page 1 */
  const filter = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };

  const m = month.data;
  const cards = [
    { label: "ชั่วโมงทำงานสะสม", value: m ? formatMinutes(m.now.worked) : "–", note: m?.hadBefore ? change(m.now.worked - m.before.worked) : "นับจากเวลาเข้า–ออกจริง" },
    { label: "เกินเวลากะเดือนนี้", value: m ? formatMinutes(m.now.over) : "–", note: "ยังไม่ใช่ OT ที่อนุมัติ" },
    { label: "เดือนนี้ลาไปแล้ว", value: m ? `${m.leaveCount} ครั้ง` : "–", note: m?.leaveWaiting ? `รออนุมัติอีก ${m.leaveWaiting} ครั้ง` : "นับคำขอที่อนุมัติแล้ว" },
    { label: "มาสาย", value: m ? `${m.now.late} ครั้ง` : "–", note: "เดือนนี้" },
  ];

  return (
    <>
      <header className="mb-5">
        <h1 className="font-kanit text-2xl font-semibold text-[#17295E] sm:text-[28px]">Attendance</h1>
        <p className="text-[15px] text-[#172033]/60">เดือน{new Date(`${today}T00:00:00`).toLocaleDateString("th-TH", { month: "long", year: "numeric" })}</p>
      </header>

      {month.error && <ErrorNote message={month.error} onRetry={month.reload} />}
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className={`${CARD} !p-4 sm:!p-5`}>
            <dt className="font-kanit text-[15px] font-medium">{c.label}</dt>
            <dd className="mt-2 font-kanit text-xl tabular-nums text-[#17295E] sm:text-2xl">{c.value}</dd>
            <dd className="mt-1 text-[12.5px] leading-snug text-[#172033]/55">{c.note}</dd>
          </div>
        ))}
      </dl>

      <section aria-label="ประวัติการเข้างาน" className={`${CARD} mt-4`}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-[1fr_1fr_1fr_1fr_1fr]">
          <DateField id="from" label="ตั้งแต่วันที่" value={from} max={to} onChange={filter(setFrom)} />
          <DateField id="to" label="ถึงวันที่" value={to} min={from} onChange={filter(setTo)} />
          <select aria-label="ประเภทรายการ" className={selectCls} value={record} onChange={(e) => filter(setRecord)(e.target.value as typeof record)}>
            <option value="all">ทุกรายการ</option>
            <option value="complete">ลงเวลาครบ</option>
            <option value="incomplete">ลงเวลาไม่ครบ</option>
          </select>
          <select aria-label="สถานที่ทำงาน" className={selectCls} value={place} onChange={(e) => filter(setPlace)(e.target.value as typeof place)}>
            <option value="all">ทุกสถานที่</option>
            <option value="onsite">Onsite</option>
            <option value="wfh">WFH</option>
          </select>
          <select aria-label="สถานะ" className={`${selectCls} max-lg:col-span-2`} value={status} onChange={(e) => filter(setStatus)(e.target.value as typeof status)}>
            <option value="all">ทุกสถานะ</option>
            {(Object.keys(DAY_STATUS_LABEL) as DayStatus[]).map((s) => (
              <option key={s} value={s}>
                {DAY_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>

        {list.loading ? (
          <Spinner />
        ) : list.error ? (
          <div className="pt-4">
            <ErrorNote message={list.error} onRetry={list.reload} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title="ไม่มีรายการ" hint="ลองเปลี่ยนช่วงวันที่หรือตัวกรอง" />
        ) : (
          <>
            <div className="mt-4 overflow-x-auto rounded-xl" tabIndex={0} role="region" aria-label="ตารางเวลาเข้างาน เลื่อนดูแนวนอนได้">
              <table className="w-full min-w-[760px] border-collapse text-[14.5px]">
                <thead className="bg-[#17295E] text-white">
                  <tr>
                    {["วันที่", "เวลาเข้างาน", "เวลาออกงาน", "Work Schedule", "Logged Time", "ส่วนต่างเวลา", "สถานะ"].map((h) => (
                      <th key={h} scope="col" className="whitespace-nowrap px-3 py-2.5 text-left font-kanit font-normal">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <Row key={r.date} row={r} />
                  ))}
                </tbody>
              </table>
            </div>
            <nav aria-label="หน้าของตาราง" className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
              <PageButton label="หน้าก่อน" disabled={current === 1} onClick={() => setPage(current - 1)}>
                <ChevronLeft className="h-4 w-4" aria-hidden />
              </PageButton>
              {pageList(current, pages).map((p, i) =>
                p === null ? (
                  <span key={`gap-${i}`} className="px-1 text-[#172033]/45">
                    …
                  </span>
                ) : (
                  <PageButton key={p} label={`หน้า ${p}`} active={p === current} onClick={() => setPage(p)}>
                    {p}
                  </PageButton>
                ),
              )}
              <PageButton label="หน้าถัดไป" disabled={current === pages} onClick={() => setPage(current + 1)}>
                <ChevronRight className="h-4 w-4" aria-hidden />
              </PageButton>
            </nav>
          </>
        )}
      </section>
    </>
  );
}

/** 1 … 4 5 6 … 12 (null = a gap) */
function pageList(current: number, pages: number): (number | null)[] {
  const keep = [...new Set([1, current - 1, current, current + 1, pages])].filter((p) => p >= 1 && p <= pages);
  return keep.flatMap((p, i) => (i > 0 && p - keep[i - 1] > 1 ? [null, p] : [p]));
}

function PageButton({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={active ? "page" : undefined}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-9 min-w-9 place-items-center rounded-lg px-2 text-[14px] focus-visible:outline-2 focus-visible:outline-[#C8A96A] disabled:opacity-35 ${active ? "bg-[#17295E] text-white" : "hover:bg-[#EEF1F8]"}`}
    >
      {children}
    </button>
  );
}

function Row({ row }: { row: DayRow }) {
  const cell = "whitespace-nowrap border-b border-[#E8ECF4] px-3 py-3 tabular-nums";
  const diff = row.worked === null ? null : row.worked - SHIFT_MINUTES;
  return (
    <tr>
      <td className={cell}>{formatDate(row.date)}</td>
      <td className={cell}>{row.checkIn ? formatTime(row.checkIn) : "–"}</td>
      <td className={cell}>{row.checkOut ? formatTime(row.checkOut) : "–"}</td>
      <td className={cell}>{row.checkIn ? formatMinutes(SHIFT_MINUTES) : "–"}</td>
      <td className={cell}>{row.worked === null ? "–" : formatMinutes(row.worked)}</td>
      <td className={`${cell} ${diff !== null && diff < 0 ? "text-[#A3271B]" : ""}`}>{diff === null ? "–" : `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${formatMinutes(diff)}`}</td>
      <td className={cell}>
        <Badge tone={STATUS_TONE[row.status]}>{DAY_STATUS_LABEL[row.status]}</Badge>
        {row.place === "wfh" && <span className="ml-1.5 text-[13px] text-[#172033]/55">WFH</span>}
        {row.halfLeave && <span className="ml-1.5 text-[13px] text-[#172033]/55">ลาครึ่งวัน</span>}
      </td>
    </tr>
  );
}
