"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Send, X } from "lucide-react";
import { ErrorNote, useLoad } from "@/components/admin/ui";
import { holidaysComplete } from "@/data/eservice-calendar";
import { fetchLeaveBetween, workingDays } from "@/lib/eservice/attendance";
import { KIND_LABEL, isoDay, itemsOn, longDate, type DayItem, type DayItemKind } from "@/lib/eservice/calendar";
import { bangkokToday, type LeaveRequest } from "@/lib/eservice/types";
import { useEservice } from "./EserviceShell";
import { CARD, DateField } from "./fields";

/* /eservice/calendar — month view of holidays, important days, company events and
   the signed-in person's own leave. Events have no table yet: HR sees the form
   behind "+", but it cannot save. */

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1).toLocaleDateString("th-TH", { month: "long" }));
const FIRST_YEAR = 2025;
const YEARS = [2025, 2026, 2027, 2028];

const BADGE: Record<DayItemKind, string> = {
  holiday: "border-[#F3C1C1] bg-[#FCEBEB] text-[#8A1F1F]",
  important: "border-[#E24B4A] bg-white text-[#8A1F1F]",
  event: "border-[#CECBF6] bg-[#EEEDFE] text-[#3C3489]",
  leave: "border-[#E3C27A] bg-[#FBE9BB] text-[#4F3705]",
};
const DOT: Record<DayItemKind, string> = { holiday: "bg-[#D64545]", important: "border border-[#D64545] bg-white", event: "bg-[#8B5FC7]", leave: "bg-[#D9A62E]" };
const badge = (item: DayItem) => `${BADGE[item.kind]} ${item.waiting ? "border-dashed !border-[#A67C1A]" : ""}`;

const control = "rounded-xl border border-[#D5DBEA] bg-white px-3 py-2 text-[15px] outline-none focus:ring-2 focus:ring-[#2B4AA8]/30";
const square = "grid h-10 w-10 place-items-center rounded-xl border border-[#D5DBEA] bg-white hover:bg-[#EEF1F8] focus-visible:outline-2 focus-visible:outline-[#C8A96A] disabled:opacity-35";

export default function CalendarPage() {
  const { employee, hr } = useEservice();
  const employeeId = employee?.id ?? "";
  const today = bangkokToday();
  const [view, setView] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1, turn: "" }));
  const [selected, setSelected] = useState(today);
  const [open, setOpen] = useState<"day" | "add" | null>(null);

  const { y, m } = view;
  const count = new Date(y, m + 1, 0).getDate();
  const offset = new Date(y, m, 1).getDay();
  const { data, error, reload } = useLoad(
    useCallback(() => (employeeId ? fetchLeaveBetween(employeeId, isoDay(y, m, 1), isoDay(y, m, new Date(y, m + 1, 0).getDate())) : Promise.resolve<LeaveRequest[]>([])), [employeeId, y, m]),
  );
  const leaves = data ?? [];
  const days = Array.from({ length: count }, (_, i) => {
    const date = isoDay(y, m, i + 1);
    return { day: i + 1, date, items: itemsOn(date, leaves), weekend: (offset + i) % 7 === 0 || (offset + i) % 7 === 6 };
  });

  /** Months since January of the first year offered, held inside the list */
  const index = (y - FIRST_YEAR) * 12 + m;
  const go = (next: number) => {
    const i = Math.min(Math.max(next, 0), YEARS.length * 12 - 1);
    if (i !== index) setView({ y: FIRST_YEAR + Math.floor(i / 12), m: i % 12, turn: i > index ? "es-turn-next" : "es-turn-prev" });
  };
  const show = (date: string) => {
    setSelected(date);
    setOpen("day");
  };
  const close = useCallback(() => setOpen(null), []);

  const legend = (["holiday", "important", "event", ...(employee ? ["leave"] : [])] as DayItemKind[]).map((kind) => (
    <span key={kind} className="inline-flex items-center gap-1.5">
      <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${DOT[kind]}`} />
      {KIND_LABEL[kind]}
    </span>
  ));
  const busy = days.filter((d) => d.items.length > 0);

  return (
    <>
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-kanit text-2xl font-semibold text-[#17295E] sm:text-[28px]">ปฏิทิน</h1>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="เดือน" className={control} value={m} onChange={(e) => go((y - FIRST_YEAR) * 12 + Number(e.target.value))}>
            {MONTHS.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
          <select aria-label="ปี พ.ศ." className={control} value={y} onChange={(e) => go((Number(e.target.value) - FIRST_YEAR) * 12 + m)}>
            {YEARS.map((year) => (
              <option key={year} value={year}>
                {year + 543}
              </option>
            ))}
          </select>
          <button type="button" className={square} aria-label="เดือนก่อน" disabled={index === 0} onClick={() => go(index - 1)}>
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
          <button type="button" className={square} aria-label="เดือนถัดไป" disabled={index === YEARS.length * 12 - 1} onClick={() => go(index + 1)}>
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>
          {hr && (
            <button type="button" className="grid h-10 w-10 place-items-center rounded-xl bg-[#17295E] text-white hover:bg-[#1F3A82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A96A]" aria-label="เพิ่มกิจกรรม" onClick={() => setOpen("add")}>
              <Plus className="h-5 w-5" aria-hidden />
            </button>
          )}
        </div>
      </header>

      {error && <div className="mb-3"><ErrorNote message={`โหลดวันลาของคุณไม่สำเร็จ — ${error}`} onRetry={reload} /></div>}
      {!holidaysComplete(y) && <p className="mb-3 text-[14px] text-[#7A5C0E]">ปีนี้แสดงเฉพาะวันหยุดที่วันที่ตายตัว ยังไม่มีวันพระใหญ่และวันชดเชย</p>}
      <p aria-live="polite" className="sr-only">{`${MONTHS[m]} ${y + 543}`}</p>

      <TiltCard>
        <div className="grid grid-cols-7 gap-1 text-center text-[13px] text-[#8F98AB] md:gap-2">
          {WEEKDAYS.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div key={`${y}-${m}`} className={`mt-2 grid grid-cols-7 gap-1 md:gap-2 ${view.turn}`}>
          {Array.from({ length: offset }, (_, i) => (
            <span key={`blank-${i}`} />
          ))}
          {days.map(({ day, date, items, weekend }) => (
            <button
              key={date}
              type="button"
              onClick={() => show(date)}
              aria-current={date === today ? "date" : undefined}
              aria-label={[longDate(date), ...items.map((x) => x.text)].join(" · ")}
              className={`es-cell flex h-12 min-w-0 flex-col items-center rounded-xl border bg-gradient-to-br from-white p-1 text-left hover:shadow-[0_12px_22px_-12px_rgba(23,41,94,0.45)] focus-visible:outline-2 focus-visible:outline-[#C8A96A] md:h-[104px] md:items-stretch md:p-1.5 ${weekend ? "to-[#F1F3F9]" : "to-[#FAFBFE]"} ${date === selected ? "border-[#C8A96A] ring-2 ring-[#C8A96A]/50" : "border-[#E3E7F0]"}`}
            >
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[14px] ${date === today ? "bg-[#17295E] font-semibold text-white" : weekend ? "text-[#8F98AB]" : ""}`}>{day}</span>
              <span aria-hidden className="mt-0.5 flex gap-[3px] md:hidden">
                {items.slice(0, 4).map((x, i) => (
                  <span key={i} className={`h-[6px] w-[6px] rounded-full ${DOT[x.kind]}`} />
                ))}
              </span>
              <span aria-hidden className="mt-1 hidden min-w-0 space-y-0.5 md:block">
                {items.slice(0, items.length > 3 ? 2 : 3).map((x, i) => (
                  <span key={i} className={`block truncate rounded-md border px-1.5 text-[11.5px] leading-[18px] ${badge(x)}`}>
                    {x.text}
                  </span>
                ))}
                {items.length > 3 && <span className="block text-[11.5px] text-[#5F6A80]">+{items.length - 2} รายการ</span>}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-[#E3E7F0] pt-3 text-[13px] text-[#5F6A80]">{legend}</p>
      </TiltCard>

      {/* Phones: the grid shows dots only, so the days with something are listed underneath */}
      <section aria-label="รายการของเดือนนี้" className="mt-4 space-y-2 md:hidden">
        {busy.length === 0 && <p className="text-[14px] text-[#8F98AB]">เดือนนี้ไม่มีรายการ</p>}
        {busy.map((d) => (
          <button key={d.date} type="button" onClick={() => show(d.date)} className={`${CARD} !p-3.5 block w-full text-left`}>
            <span className="block font-kanit text-[15px] font-medium">{longDate(d.date)}</span>
            <span className="mt-1.5 flex flex-wrap gap-1.5">
              {d.items.map((x, i) => (
                <span key={i} className={`rounded-md border px-2 text-[13px] leading-[22px] ${badge(x)}`}>
                  {x.text}
                </span>
              ))}
            </span>
          </button>
        ))}
      </section>

      {open === "day" && <DayPanel date={selected} items={itemsOn(selected, leaves)} canRequest={Boolean(employee)} onClose={close} />}
      {open === "add" && hr && <AddPanel date={selected} onClose={close} />}
    </>
  );
}

/** The calendar card leans a little towards the pointer, with a soft light under it (mouse only) */
function TiltCard({ children }: { children: ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const move = (e: PointerEvent) => {
    const el = card.current;
    if (!el || e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(1400px) rotateX(${(-y * 2.4).toFixed(2)}deg) rotateY(${(x * 2.4).toFixed(2)}deg)`;
    if (light.current) {
      light.current.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
      light.current.style.opacity = "1";
    }
  };
  const leave = () => {
    if (card.current) card.current.style.transform = "";
    if (light.current) light.current.style.opacity = "0";
  };
  return (
    <div ref={card} onPointerMove={move} onPointerLeave={leave} className={`es-tilt relative overflow-hidden !p-3 sm:!p-5 ${CARD}`}>
      <div ref={light} aria-hidden className="pointer-events-none absolute left-0 top-0 z-10 -ml-40 -mt-40 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(120,150,255,0.10),transparent_65%)] opacity-0 transition-opacity duration-300" />
      <div className="relative">{children}</div>
    </div>
  );
}

/** A panel from the right (from below on phones). Esc and the backdrop close it; focus stays inside. */
function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const focusable = () => [...(box.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input, select, textarea") ?? [])];
    focusable()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab") return;
      const list = focusable();
      const edge = e.shiftKey ? list[0] : list[list.length - 1];
      if (document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? list[list.length - 1] : list[0])?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-stretch sm:justify-end">
      <div className="admin-fade absolute inset-0 bg-[#0A1228]/45" onClick={onClose} />
      <section ref={box} role="dialog" aria-modal="true" aria-label={title} className="es-panel es-panel-side relative max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:max-h-none sm:w-[380px] sm:rounded-l-2xl sm:rounded-tr-none">
        <div className="flex items-start gap-3">
          <h2 className="min-w-0 flex-1 font-kanit text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="ปิด" className="rounded-lg p-1.5 hover:bg-[#EEF1F8]">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="mt-3">{children}</div>
      </section>
    </div>
  );
}

function DayPanel({ date, items, canRequest, onClose }: { date: string; items: DayItem[]; canRequest: boolean; onClose: () => void }) {
  const working = workingDays(date, date).length === 1;
  return (
    <Panel title={longDate(date)} onClose={onClose}>
      {items.length === 0 ? (
        <p className="text-[#8F98AB]">ไม่มีรายการ</p>
      ) : (
        <ul className="space-y-2">
          {items.map((x, i) => (
            <li key={i} className={`rounded-xl border px-3 py-2 ${badge(x)}`}>
              <span className="block text-[12px] opacity-75">{KIND_LABEL[x.kind]}</span>
              {x.text}
            </li>
          ))}
        </ul>
      )}
      {canRequest &&
        (working ? (
          <Link href={`/eservice/leave/?date=${date}`} className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-[#17295E] px-4 py-2.5 font-kanit text-white hover:bg-[#1F3A82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A96A]">
            <Send className="h-4 w-4" aria-hidden /> ยื่นใบลาในวันนี้
          </Link>
        ) : (
          <p className="mt-5 text-[13px] text-[#5F6A80]">เป็นวันหยุด ไม่ต้องยื่นใบลา</p>
        ))}
    </Panel>
  );
}

function AddPanel({ date, onClose }: { date: string; onClose: () => void }) {
  const [start, setStart] = useState(date);
  const [end, setEnd] = useState(date);
  const field = `${control} w-full`;
  return (
    <Panel title="เพิ่มกิจกรรม" onClose={onClose}>
      <p className="rounded-xl bg-[#FBF1CF] px-3 py-2 text-[14px] text-[#7A5C0E]">ยังบันทึกไม่ได้ — ระบบยังไม่มีตารางกิจกรรมในฐานข้อมูล แบบฟอร์มนี้เตรียมไว้ก่อน</p>
      <form onSubmit={(e) => e.preventDefault()} className="mt-3 space-y-3 text-[15px]">
        <label className="block">
          ชื่อกิจกรรม
          <input className={`mt-1 ${field}`} maxLength={120} />
        </label>
        <label className="block">
          ประเภท
          <select className={`mt-1 ${field}`}>
            <option>สวัสดิการ</option>
            <option>อบรม</option>
            <option>ประชุม</option>
            <option>ออนไลน์</option>
            <option>อื่น ๆ</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <DateField id="event-start" label="วันเริ่ม" value={start} onChange={(v) => { setStart(v); if (end < v) setEnd(v); }} />
          <DateField id="event-end" label="วันสิ้นสุด" value={end} min={start} onChange={setEnd} />
        </div>
        <label className="block">
          เวลา
          <input type="time" className={`mt-1 ${field}`} />
        </label>
        <label className="block">
          สถานที่ หรือลิงก์
          <input className={`mt-1 ${field}`} maxLength={200} />
        </label>
        <label className="block">
          รายละเอียด
          <textarea className={`mt-1 ${field}`} rows={3} maxLength={2000} />
        </label>
        <button type="submit" disabled className="w-full rounded-xl bg-[#17295E] px-4 py-2.5 font-kanit text-white opacity-45">
          บันทึก (ยังใช้ไม่ได้)
        </button>
      </form>
    </Panel>
  );
}
