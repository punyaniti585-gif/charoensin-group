/* ==========================================================================
   Dates shown on the E-Service calendar.
   --------------------------------------------------------------------------
   There is no table for these yet, so they live here. HR: check this list
   against the company's own holiday announcement.
   HOLIDAYS holds public holidays with a fixed date (plus 7 Dec 2026, the day
   in lieu of 5 Dec). Buddhist holidays, which move every year, and other
   days in lieu are NOT listed — add them once announced.
   EVENTS is for company activities: add { "YYYY-MM-DD": "name" }.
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

/** One-off days, by full date */
const EXTRA_HOLIDAYS: Record<string, string> = {
  "2026-12-07": "วันหยุดชดเชยวันพ่อแห่งชาติ",
};

export const EVENTS: Record<string, string> = {};

export function holidayName(date: string): string | null {
  return EXTRA_HOLIDAYS[date] ?? FIXED.find(([md]) => md === date.slice(5))?.[1] ?? null;
}
