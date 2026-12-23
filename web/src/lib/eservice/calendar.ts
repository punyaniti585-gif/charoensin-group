import { EVENTS, holidayName, importantName } from "@/data/eservice-calendar";
import type { LeaveRequest } from "./types";

/* What one day of the E-Service calendar carries — shared by the dashboard card
   and /eservice/calendar, so the two cannot disagree. */

export type DayItemKind = "holiday" | "important" | "event" | "leave";

export interface DayItem {
  kind: DayItemKind;
  text: string;
  /** Leave still waiting for a decision */
  waiting?: boolean;
}

export const KIND_LABEL: Record<DayItemKind, string> = { holiday: "วันหยุด", important: "วันสำคัญ (วันทำงาน)", event: "กิจกรรม", leave: "วันลาของฉัน" };

/** `leaves` must be the person's own requests */
export function itemsOn(date: string, leaves: LeaveRequest[]): DayItem[] {
  const items: DayItem[] = [];
  const holiday = holidayName(date);
  if (holiday) items.push({ kind: "holiday", text: holiday });
  const important = importantName(date);
  if (important) items.push({ kind: "important", text: important });
  if (EVENTS[date]) items.push({ kind: "event", text: EVENTS[date] });
  for (const r of leaves) {
    if ((r.status === "pending" || r.status === "approved") && r.start_date <= date && date <= r.end_date) {
      items.push({ kind: "leave", text: `${r.leave_type?.name_th ?? "ลา"} (${r.status === "approved" ? "อนุมัติแล้ว" : "รออนุมัติ"})`, waiting: r.status === "pending" });
    }
  }
  return items;
}

export const isoDay = (year: number, month0: number, day: number) => `${year}-${String(month0 + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
export const longDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
