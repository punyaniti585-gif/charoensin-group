import { CALENDAR_END, CALENDAR_START, getMonthEvents, type CalendarEvent } from "@/data/calendarData";

/* ==========================================================================
   Dates shown on the E-Service calendar, and the days leave is not counted on.
   --------------------------------------------------------------------------
   For the years the public calendar covers (data/calendarData.ts) holidays come
   from there: fixed dates, the Buddhist holidays and days in lieu. Outside
   those years only the fixed dates below are known.
   HR: check this against the company's own holiday announcement. A day the
   company adds goes into EXTRA_HOLIDAYS.
   IMPORTANT days are marked on the calendar but are normal working days.
   EVENTS is for company activities until they have a table:
   add { "YYYY-MM-DD": "name" }.
   ========================================================================== */

const FIXED: [string, string][] = [
  ["01-01", "วันขึ้นปีใหม่"],
  ["04-06", "วันจักรี"],
  ["04-13", "วันสงกรานต์"],
  ["04-14", "วันสงกรานต์"],
  ["04-15", "วันสงกรานต์"],
  ["05-01", "วันแรงงานแห่งชาติ"],
  ["05-04", "วันฉัตรมงคล"],
  ["06-03", "วันเฉลิมพระชนมพรรษาสมเด็จพระนางเจ้าฯ พระบรมราชินี"],
  ["07-28", "วันเฉลิมพระชนมพรรษาพระบาทสมเด็จพระเจ้าอยู่หัว"],
  ["08-12", "วันแม่แห่งชาติ"],
  ["10-13", "วันนวมินทรมหาราช"],
  ["10-23", "วันปิยมหาราช"],
  ["12-05", "วันพ่อแห่งชาติ"],
  ["12-10", "วันรัฐธรรมนูญ"],
  ["12-31", "วันสิ้นปี"],
];

/** One-off company holidays, by full date */
const EXTRA_HOLIDAYS: Record<string, string> = {};

export const EVENTS: Record<string, string> = {};

/** True when the Buddhist holidays and days in lieu of that year are known */
export const holidaysComplete = (year: number) => year >= CALENDAR_START.y && year <= CALENDAR_END.y;

const months = new Map<string, CalendarEvent[]>();
function publicDay(date: string): CalendarEvent[] {
  const key = date.slice(0, 7);
  let list = months.get(key);
  if (!list) months.set(key, (list = getMonthEvents(Number(date.slice(0, 4)), Number(date.slice(5, 7)))));
  return list.filter((e) => e.date === date);
}

export function holidayName(date: string): string | null {
  if (EXTRA_HOLIDAYS[date]) return EXTRA_HOLIDAYS[date];
  if (!holidaysComplete(Number(date.slice(0, 4)))) return FIXED.find(([md]) => md === date.slice(5))?.[1] ?? null;
  const found = publicDay(date).find((e) => e.kind === "holiday" || e.kind === "substitute");
  if (!found) return null;
  return found.kind === "substitute" && found.of ? `${found.title} (${found.of})` : found.title;
}

/** A marked day that is still a working day */
export function importantName(date: string): string | null {
  if (date.slice(5) === "12-25") return "วันคริสต์มาส";
  return publicDay(date).find((e) => e.kind === "important")?.title ?? null;
}
