"use client";

import { useCallback, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Clock, Plus } from "lucide-react";
import { ErrorNote, useLoad } from "@/components/admin/ui";
import { isoDay, longDate } from "@/lib/eservice/calendar";
import { bangkokToday } from "@/lib/eservice/types";
import { BTN_ACCENT, BTN_OUTLINE } from "./fields";
import { Panel, TiltCard } from "./overlay";

/* The month view shared by room and car booking, and the pager of their lists.
   Layout and colours follow the design: turquoise day names and booking chips,
   purple buttons. */

const WEEKDAYS = [["อา", "อาทิตย์"], ["จ", "จันทร์"], ["อ", "อังคาร"], ["พ", "พุธ"], ["พฤ", "พฤหัสบดี"], ["ศ", "ศุกร์"], ["ส", "เสาร์"]];
const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1).toLocaleDateString("th-TH", { month: "long" }));

/** The time in Bangkok, "HH:MM" */
export const clockNow = () => new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
export const lastOfMonth = (y: number, m: number) => isoDay(y, m, new Date(y, m + 1, 0).getDate());
/** Default range of the lists: this month to the end of the next one, so what is booked ahead shows */
export function listRange(today: string): [string, string] {
  const month = Number(today.slice(5, 7));
  return [`${today.slice(0, 7)}-01`, lastOfMonth(Number(today.slice(0, 4)) + (month === 12 ? 1 : 0), month % 12)];
}

/** One booking as the calendar draws it */
export interface MonthEntry {
  id: string;
  /** First and last day it covers, "YYYY-MM-DD" */
  from: string;
  to: string;
  /** Top line of the chip: start time on the left, `tag` on the right */
  time: string;
  tag: string;
  title: string;
  /** Second line of a row in the day panel and the phone list */
  detail: string;
  open: () => void;
}

export function BookingMonth({ load, version, noun, onList, action, onBook }: {
  /** null = the tables are not there yet */
  load: (from: string, to: string) => Promise<MonthEntry[] | null>;
  /** Changes after booking or cancelling */
  version: number;
  /** "ห้อง" or "รถ" */
  noun: string;
  onList: () => void;
  action: ReactNode;
  onBook: ((date: string) => void) | null;
}) {
  const today = bangkokToday();
  const thisYear = Number(today.slice(0, 4));
  const years = [thisYear - 1, thisYear, thisYear + 1];
  const [shown, setShown] = useState(() => ({ y: thisYear, m: Number(today.slice(5, 7)) - 1, turn: "" }));
  const [day, setDay] = useState<string | null>(null);
  const { y, m } = shown;
  const { data, error, reload } = useLoad(
    useCallback(async () => ({ key: `${y}-${m}`, rows: (await load(isoDay(y, m, 1), lastOfMonth(y, m))) ?? [], version }), [load, y, m, version]),
  );
  const entries = data?.key === `${y}-${m}` ? data.rows : [];
  const of = (date: string) => entries.filter((e) => e.from <= date && date <= e.to);

  const offset = new Date(y, m, 1).getDay();
  const days = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
    const date = isoDay(y, m, i + 1);
    return { n: i + 1, date, list: of(date), weekend: (offset + i) % 7 === 0 || (offset + i) % 7 === 6 };
  });
  const index = (y - years[0]) * 12 + m;
  const go = (next: number) => {
    const i = Math.min(Math.max(next, 0), years.length * 12 - 1);
    if (i !== index) setShown({ y: years[0] + Math.floor(i / 12), m: i % 12, turn: i > index ? "es-turn-next" : "es-turn-prev" });
  };
  const closeDay = useCallback(() => setDay(null), []);
  const plain = "cursor-pointer rounded-lg bg-transparent py-1 font-kanit text-[17px] font-medium hover:bg-[#F3F5FA] focus-visible:outline-2 focus-visible:outline-[#C8A96A]";
  const arrow = "grid h-9 w-9 place-items-center rounded-full border border-[#D5DBEA] bg-white hover:bg-[#F1F3F8] focus-visible:outline-2 focus-visible:outline-[#C8A96A] disabled:opacity-35";

  return (
    <>
      {error && <div className="mb-3"><ErrorNote message={error} onRetry={reload} /></div>}
      <p aria-live="polite" className="sr-only">{`${MONTHS[m]} ${y + 543}`}</p>
      <TiltCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <button type="button" className={arrow} aria-label="เดือนก่อน" disabled={index === 0} onClick={() => go(index - 1)}>
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <select aria-label="เดือน" className={plain} value={m} onChange={(e) => go((y - years[0]) * 12 + Number(e.target.value))}>
              {MONTHS.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
            <select aria-label="ปี พ.ศ." className={plain} value={y} onChange={(e) => go((Number(e.target.value) - years[0]) * 12 + m)}>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year + 543}
                </option>
              ))}
            </select>
            <button type="button" className={arrow} aria-label="เดือนถัดไป" disabled={index === years.length * 12 - 1} onClick={() => go(index + 1)}>
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BTN_OUTLINE} onClick={onList}>
              รายการจอง
            </button>
            {action}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1 px-1 md:gap-2 md:px-2.5" aria-hidden>
          {WEEKDAYS.map(([short, full]) => (
            <span key={short} className="rounded-xl bg-gradient-to-b from-[#62E6D7] to-[#35CFC0] py-1.5 text-center font-kanit text-[13px] font-medium text-[#0B2F4A] shadow-[0_6px_12px_-7px_rgba(20,140,128,0.8),inset_0_1px_0_rgba(255,255,255,0.55)] md:text-[15px]">
              <span className="md:hidden">{short}</span>
              <span className="hidden md:inline">{full}</span>
            </span>
          ))}
        </div>
        <div className="mt-2 rounded-2xl bg-[#F3F4F8] p-1 md:p-2.5">
          <div key={`${y}-${m}`} className={`grid grid-cols-7 gap-1 md:gap-2 ${shown.turn}`}>
            {Array.from({ length: offset }, (_, i) => (
              <span key={`blank-${i}`} />
            ))}
            {days.map(({ n, date, list, weekend }) => (
              <div key={date} className={`es-cell relative h-12 min-w-0 rounded-xl p-1 shadow-[0_1px_2px_rgba(23,41,94,0.08)] hover:shadow-[0_14px_24px_-12px_rgba(23,41,94,0.45)] md:h-[108px] md:p-1.5 ${date === today ? "bg-[#DFF7F4] ring-2 ring-[#2BBFB0]" : "bg-white"}`}>
                <button type="button" onClick={() => setDay(date)} aria-current={date === today ? "date" : undefined} aria-label={`${longDate(date)} การจอง ${list.length} รายการ`} className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-[#C8A96A]" />
                <span aria-hidden className={`pointer-events-none relative block text-center text-[14px] md:text-left md:text-[16px] ${date === today ? "font-semibold text-[#0B6F66]" : weekend ? "text-[#8A93A8]" : ""}`}>{n}</span>
                <span aria-hidden className="pointer-events-none relative mt-0.5 flex justify-center gap-[3px] md:hidden">
                  {list.slice(0, 4).map((e) => (
                    <span key={e.id} className="h-[6px] w-[6px] rounded-full bg-[#1FA99B]" />
                  ))}
                </span>
                <span className="relative mt-0.5 hidden min-w-0 space-y-0.5 md:block">
                  {list.slice(0, list.length > 2 ? 1 : 2).map((e) => (
                    <button key={e.id} type="button" onClick={e.open} title={`${e.detail} · ${e.title}`} className="block w-full rounded-md bg-[#43DCCD] px-1.5 py-0.5 text-left text-[11px] leading-[15px] text-[#08263F] hover:bg-[#2FCBBC] focus-visible:outline-2 focus-visible:outline-[#17295E]">
                      <span className="flex items-center justify-between gap-1">
                        <span className="flex shrink-0 items-center gap-0.5">
                          <Clock className="h-2.5 w-2.5" aria-hidden /> {e.from === date ? e.time : "ต่อเนื่อง"}
                        </span>
                        <span className="min-w-0 truncate">{e.tag}</span>
                      </span>
                      <span className="block truncate font-semibold">{e.title}</span>
                    </button>
                  ))}
                  {list.length > 2 && <span aria-hidden className="pointer-events-none block text-[11px] text-[#5F6A80]">+{list.length - 1} รายการ</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
      </TiltCard>

      {/* Phones: the grid shows dots only, so the bookings are listed underneath */}
      <section aria-label="การจองของเดือนนี้" className="mt-4 space-y-2 md:hidden">
        {entries.length === 0 && <p className="text-[14px] text-[#5F6A80]">เดือนนี้ยังไม่มีการจอง</p>}
        {entries.map((e) => (
          <Row key={e.id} entry={e} onOpen={e.open} />
        ))}
      </section>

      {day && (
        <Panel title={longDate(day)} onClose={closeDay}>
          {of(day).length === 0 ? <p className="text-[#5F6A80]">ยังไม่มีการจอง</p> : (
            <div className="space-y-2">
              {of(day).map((e) => (
                <Row key={e.id} entry={e} onOpen={() => { setDay(null); e.open(); }} />
              ))}
            </div>
          )}
          {onBook && day >= today && day <= addDays(today, 180) && (
            <button type="button" className={`${BTN_ACCENT} mt-5 w-full`} onClick={() => { setDay(null); onBook(day); }}>
              <Plus className="h-4 w-4" aria-hidden /> จอง{noun}ในวันนี้
            </button>
          )}
        </Panel>
      )}
    </>
  );
}

function Row({ entry, onOpen }: { entry: MonthEntry; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="block w-full rounded-xl border-l-4 border-[#2BBFB0] bg-white px-3 py-2 text-left shadow-sm hover:bg-[#F3FCFB]">
      <span className="block text-[13px] text-[#5F6A80]">{entry.detail}</span>
      <span className="block break-words font-kanit text-[15px]">{entry.title}</span>
    </button>
  );
}

/** 1 … 4 5 6 … 12 */
function pageNumbers(current: number, total: number): (number | "…")[] {
  const keep = [...new Set([1, current - 1, current, current + 1, total])].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  return keep.flatMap((n, i) => (i > 0 && n - keep[i - 1] > 1 ? (["…", n] as (number | "…")[]) : [n]));
}

export function Pager({ current, pages, onPage }: { current: number; pages: number; onPage: (page: number) => void }) {
  const step = "grid h-9 min-w-9 place-items-center rounded-lg px-2 text-[14px] hover:bg-[#F1F3F8] focus-visible:outline-2 focus-visible:outline-[#C8A96A] disabled:opacity-35";
  if (pages < 2) return null;
  return (
    <nav aria-label="หน้าของรายการ" className="mt-4 flex flex-wrap items-center justify-center gap-1">
      <button type="button" className={step} aria-label="หน้าก่อน" disabled={current === 1} onClick={() => onPage(current - 1)}><ChevronLeft className="h-4 w-4" aria-hidden /></button>
      {pageNumbers(current, pages).map((n, i) =>
        n === "…" ? <span key={`gap-${i}`} className="px-1">…</span> : (
          <button key={n} type="button" aria-current={n === current ? "page" : undefined} className={`${step} ${n === current ? "bg-[#E7E5F6] font-semibold" : ""}`} onClick={() => onPage(n)}>{n}</button>
        ),
      )}
      <button type="button" className={step} aria-label="หน้าถัดไป" disabled={current === pages} onClick={() => onPage(current + 1)}><ChevronRight className="h-4 w-4" aria-hidden /></button>
    </nav>
  );
}
