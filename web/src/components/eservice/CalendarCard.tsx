"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLoad } from "@/components/admin/ui";
import { EVENTS, holidayName } from "@/data/eservice-calendar";
import { fetchMyRequests } from "@/lib/eservice/api";
import { bangkokToday, type LeaveRequest } from "@/lib/eservice/types";

/* Month calendar: public holidays (red), company activities (purple) and the
   person's own leave, pending or approved (gold). */

const COLOR = { holiday: "#D64545", event: "#8B5FC7", leave: "#C8A96A" } as const;
const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const monthTitle = (y: number, m: number) => new Date(y, m, 1).toLocaleDateString("th-TH", { month: "long", year: "numeric" });
const longDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" });

function itemsOn(date: string, leaves: LeaveRequest[]) {
  const items: { color: string; text: string }[] = [];
  const holiday = holidayName(date);
  if (holiday) items.push({ color: COLOR.holiday, text: holiday });
  if (EVENTS[date]) items.push({ color: COLOR.event, text: EVENTS[date] });
  for (const r of leaves) {
    if ((r.status === "pending" || r.status === "approved") && r.start_date <= date && date <= r.end_date) {
      items.push({ color: COLOR.leave, text: `${r.leave_type?.name_th ?? "ลา"} (${r.status === "approved" ? "อนุมัติแล้ว" : "รออนุมัติ"})` });
    }
  }
  return items;
}

export default function CalendarCard({ employeeId, className }: { employeeId: string | null; className: string }) {
  const today = bangkokToday();
  const [view, setView] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [selected, setSelected] = useState(today);
  const { data, error } = useLoad(useCallback(() => (employeeId ? fetchMyRequests(employeeId) : Promise.resolve([])), [employeeId]));
  const leaves = data ?? [];

  const move = (by: number) => {
    const next = new Date(view.y, view.m + by, 1);
    setView({ y: next.getFullYear(), m: next.getMonth() });
  };
  const offset = new Date(view.y, view.m, 1).getDay();
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const chosen = itemsOn(selected, leaves);
  const nav = "grid h-8 w-8 place-items-center rounded-lg hover:bg-[#F3F5FA] focus-visible:outline-2 focus-visible:outline-[#C8A96A]";

  return (
    <section id="calendar" aria-label="ปฏิทิน" className={`${className} scroll-mt-20`}>
      <div className="flex items-center justify-between">
        <h2 aria-live="polite" className="font-kanit text-[17px] font-semibold">
          {monthTitle(view.y, view.m)}
        </h2>
        <div className="flex">
          <button type="button" className={nav} onClick={() => move(-1)} aria-label="เดือนก่อน">
            <ChevronLeft className="h-[18px] w-[18px]" aria-hidden />
          </button>
          <button type="button" className={nav} onClick={() => move(1)} aria-label="เดือนถัดไป">
            <ChevronRight className="h-[18px] w-[18px]" aria-hidden />
          </button>
        </div>
      </div>

      <div className="mx-auto mt-2.5 grid max-w-[360px] grid-cols-7 gap-y-0.5 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} className="pb-1 text-[13px] text-[#8F98AB]">
            {d}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const day = i + 1;
          const date = iso(view.y, view.m, day);
          const items = itemsOn(date, leaves);
          const weekend = (offset + i) % 7 === 0 || (offset + i) % 7 === 6;
          return (
            <button
              key={date}
              type="button"
              onClick={() => setSelected(date)}
              aria-pressed={date === selected}
              aria-current={date === today ? "date" : undefined}
              aria-label={[longDate(date), ...items.map((x) => x.text)].join(" ")}
              className={`flex h-10 flex-col items-center rounded-[10px] pt-0.5 focus-visible:outline-2 focus-visible:outline-[#C8A96A] ${date === selected ? "bg-[#EAF0FF]" : "hover:bg-[#F3F5FA]"}`}
            >
              <span className={`grid h-7 w-7 place-items-center rounded-full text-[15px] ${date === today ? "bg-[#2B4AA8] text-white" : weekend ? "text-[#8F98AB]" : ""}`}>{day}</span>
              <span aria-hidden className="mt-0.5 flex h-[5px] gap-[3px]">
                {items.map((x, j) => (
                  <span key={j} className="h-[5px] w-[5px] rounded-full" style={{ background: x.color }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 border-t border-[#E3E7F0] pt-2.5 text-[13px] text-[#5F6A80]">
        {[
          [COLOR.holiday, "วันสำคัญ"],
          [COLOR.event, "กิจกรรม"],
          ...(employeeId ? [[COLOR.leave, "วันลาของฉัน"]] : []),
        ].map(([color, label]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-[9px] w-[9px] rounded-full" style={{ background: color }} />
            {label}
          </span>
        ))}
      </p>

      <div aria-live="polite" className="mt-2.5 rounded-xl bg-[#F6F8FC] px-3 py-2.5 text-[14.5px]">
        <p className="font-semibold">{longDate(selected)}</p>
        {chosen.length === 0 ? (
          <p className="text-[#8F98AB]">ไม่มีรายการ</p>
        ) : (
          chosen.map((x, i) => (
            <p key={i} className="flex items-start gap-2">
              <span aria-hidden className="mt-2 h-[9px] w-[9px] shrink-0 rounded-full" style={{ background: x.color }} />
              {x.text}
            </p>
          ))
        )}
        {error && <p className="text-[#A3271B]">โหลดวันลาของคุณไม่สำเร็จ</p>}
        {employeeId && (
          <Link href="/eservice/leave/" className="mt-1 inline-block text-[#2B4AA8] hover:underline">
            ยื่นคำขอลา →
          </Link>
        )}
      </div>
    </section>
  );
}
