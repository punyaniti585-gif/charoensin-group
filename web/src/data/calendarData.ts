/**
 * Desk calendar on /news — data layer.
 *
 * Range: January 2569 – December 2570 (2026–2027). Three kinds of day marks:
 *   holiday    วันหยุดราชการ (+ "substitute" วันหยุดชดเชย, generated below)
 *   buddhist   วันพระ (ขึ้น/แรม 8 ค่ำ, ขึ้น 15 ค่ำ, แรม 14/15 ค่ำ)
 *   important  วันสำคัญที่ไม่ใช่วันหยุด
 * plus announcements (ประกาศ / บันทึกของเดือน), which will come from Supabase
 * later — see src/lib/calendar-feed.ts.
 *
 * TODO(verify): every date below must be checked against the official
 * Cabinet (ครม.) holiday announcement and the Thai Royal calendar before
 * launch:
 *   - วันพระ are COMPUTED from astronomical moon phases (Bangkok time). The
 *     traditional Thai lunar calendar can differ by one day.
 *   - Buddhist holidays (มาฆะ/วิสาขะ/อาสาฬหะ/เข้าพรรษา/ออกพรรษา/ลอยกระทง)
 *     are entered from the full-moon dates; 2569 has an extra lunar month.
 *   - Substitute days follow the usual rule (a weekend holiday moves to the
 *     next working day); special holidays the Cabinet adds during the year
 *     are not known yet — add them to EXTRA_HOLIDAYS.
 */

export type DayKind = "holiday" | "substitute" | "buddhist" | "important";

export interface CalendarEvent {
  /** YYYY-MM-DD */
  date: string;
  kind: DayKind;
  /** Thai title — translated through the phrase table (src/i18n/phrases-calendar.ts) */
  /** substitute days: the holiday it replaces */
  of?: string;
  title: string;
}

export interface Announcement {
  id: string;
  /** Day the notice refers to (YYYY-MM-DD) */
  date: string;
  title: string;
  body?: string;
  /** Optional page with the full story (internal path or URL) */
  link?: string;
  /** When it was published (ISO) — newer than NEW_WINDOW_DAYS shows a "ใหม่" badge */
  createdAt: string;
  /** Sample content — remove once real announcements come from the back office */
  sample?: boolean;
}

export const CALENDAR_START = { y: 2026, m: 1 };
export const CALENDAR_END = { y: 2027, m: 12 };
/** Opens here when today falls outside the range */
export const CALENDAR_DEFAULT = { y: 2026, m: 12 };
export const NEW_WINDOW_DAYS = 7;

/** Simulated "new announcement" for testing the live badge — turn off before launch */
export const CALENDAR_SIMULATE_LIVE = false;

const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/* ---------------- Public holidays ---------------- */

const FIXED_HOLIDAYS: [string, string][] = [
  ["01-01", "วันขึ้นปีใหม่"],
  ["04-06", "วันจักรี"],
  ["04-13", "วันสงกรานต์"],
  ["04-14", "วันสงกรานต์"],
  ["04-15", "วันสงกรานต์"],
  ["05-01", "วันแรงงานแห่งชาติ"],
  ["05-04", "วันฉัตรมงคล"],
  ["06-03", "วันเฉลิมพระชนมพรรษาสมเด็จพระราชินี"],
  ["07-28", "วันเฉลิมพระชนมพรรษาพระบาทสมเด็จพระเจ้าอยู่หัว"],
  ["08-12", "วันแม่แห่งชาติ"],
  ["10-13", "วันนวมินทรมหาราช"],
  ["10-23", "วันปิยมหาราช"],
  ["12-05", "วันพ่อแห่งชาติ"],
  ["12-10", "วันรัฐธรรมนูญ"],
  ["12-31", "วันสิ้นปี"],
];

/** Lunar holidays (full-moon based) — TODO(verify) */
const LUNAR_HOLIDAYS: [string, string][] = [
  ["2026-03-03", "วันมาฆบูชา"],
  ["2026-05-31", "วันวิสาขบูชา"],
  ["2026-07-29", "วันอาสาฬหบูชา"],
  ["2026-07-30", "วันเข้าพรรษา"],
  ["2027-02-20", "วันมาฆบูชา"],
  ["2027-05-20", "วันวิสาขบูชา"],
  ["2027-07-18", "วันอาสาฬหบูชา"],
  ["2027-07-19", "วันเข้าพรรษา"],
];

/** Special holidays announced by the Cabinet during the year */
const EXTRA_HOLIDAYS: [string, string][] = [];

const IMPORTANT_DAYS: [string, string][] = [
  ["2026-01-10", "วันเด็กแห่งชาติ"],
  ["2026-01-16", "วันครู"],
  ["2026-02-17", "วันตรุษจีน"],
  ["2026-04-22", "วันคุ้มครองโลก"],
  ["2026-06-05", "วันสิ่งแวดล้อมโลก"],
  ["2026-10-26", "วันออกพรรษา"],
  ["2026-11-24", "วันลอยกระทง"],
  ["2027-01-09", "วันเด็กแห่งชาติ"],
  ["2027-01-16", "วันครู"],
  ["2027-02-06", "วันตรุษจีน"],
  ["2027-04-22", "วันคุ้มครองโลก"],
  ["2027-06-05", "วันสิ่งแวดล้อมโลก"],
  ["2027-10-15", "วันออกพรรษา"],
  ["2027-11-14", "วันลอยกระทง"],
];

function buildHolidays(): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  for (let y = CALENDAR_START.y; y <= CALENDAR_END.y; y++) {
    for (const [md, title] of FIXED_HOLIDAYS) out.push({ date: `${y}-${md}`, kind: "holiday", title });
  }
  for (const [date, title] of [...LUNAR_HOLIDAYS, ...EXTRA_HOLIDAYS]) out.push({ date, kind: "holiday", title });
  out.sort((a, b) => a.date.localeCompare(b.date));

  // Substitute days: a holiday on Sat/Sun moves to the next day that is neither weekend nor holiday
  const taken = new Set(out.map((e) => e.date));
  const subs: CalendarEvent[] = [];
  for (const e of out) {
    const d = new Date(`${e.date}T00:00:00Z`);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) continue;
    const c = new Date(d);
    do c.setUTCDate(c.getUTCDate() + 1);
    while (c.getUTCDay() === 0 || c.getUTCDay() === 6 || taken.has(c.toISOString().slice(0, 10)));
    const date = c.toISOString().slice(0, 10);
    taken.add(date);
    subs.push({ date, kind: "substitute", title: "วันหยุดชดเชย", of: e.title });
  }
  return [...out, ...subs];
}

/* ---------------- วันพระ from moon phases (Meeus, ch. 49) ---------------- */

const rad = (d: number) => (d * Math.PI) / 180;

/** JDE of the lunar phase k (k integer = new moon, +.25 first quarter, +.5 full, +.75 last quarter) */
function phaseJDE(k: number): number {
  const T = k / 1236.85;
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T;
  const E = 1 - 0.002516 * T;
  const M = rad(2.5534 + 29.1053567 * k);
  const Mp = rad(201.5643 + 385.81693528 * k);
  const F = rad(160.7108 + 390.67050284 * k);
  const frac = Math.round((k - Math.floor(k)) * 4) / 4;
  if (frac === 0 || frac === 0.5) {
    const full = frac === 0.5;
    jde +=
      (full ? -0.40614 : -0.4072) * Math.sin(Mp) +
      (full ? 0.17302 : 0.17241) * E * Math.sin(M) +
      (full ? 0.01614 : 0.01608) * Math.sin(2 * Mp) +
      (full ? 0.01043 : 0.01039) * Math.sin(2 * F) +
      (full ? 0.00734 : 0.00739) * E * Math.sin(Mp - M) -
      (full ? 0.00515 : 0.00514) * E * Math.sin(Mp + M) +
      (full ? 0.00209 : 0.00208) * E * E * Math.sin(2 * M);
  } else {
    jde +=
      -0.62801 * Math.sin(Mp) +
      0.17172 * E * Math.sin(M) -
      0.01183 * E * Math.sin(Mp + M) +
      0.00862 * Math.sin(2 * Mp) +
      0.00804 * Math.sin(2 * F) +
      0.00454 * E * Math.sin(Mp - M) +
      0.00204 * E * E * Math.sin(2 * M);
    const W = 0.00306 - 0.00038 * E * Math.cos(M) + 0.00026 * Math.cos(Mp);
    jde += frac === 0.25 ? W : -W;
  }
  return jde;
}

/** Bangkok (UTC+7) calendar date of a Julian day */
function bangkokDate(jd: number): string {
  return new Date((jd - 2440587.5) * 86400000 + 7 * 3600000).toISOString().slice(0, 10);
}

const PHASE_TITLE: Record<number, string> = {
  0: "วันพระ (แรม 15 ค่ำ)",
  0.25: "วันพระ (ขึ้น 8 ค่ำ)",
  0.5: "วันพระ (ขึ้น 15 ค่ำ)",
  0.75: "วันพระ (แรม 8 ค่ำ)",
};

function buildHolyDays(): CalendarEvent[] {
  const from = iso(CALENDAR_START.y, CALENDAR_START.m, 1);
  const to = iso(CALENDAR_END.y, CALENDAR_END.m, 31);
  const k0 = Math.floor((CALENDAR_START.y - 2000) * 12.3685) - 2;
  const out: CalendarEvent[] = [];
  for (let k = k0; k < k0 + 12.3685 * (CALENDAR_END.y - CALENDAR_START.y + 1) + 4; k += 0.25) {
    const date = bangkokDate(phaseJDE(k));
    if (date < from || date > to) continue;
    out.push({ date, kind: "buddhist", title: PHASE_TITLE[Math.round((k - Math.floor(k)) * 4) / 4] });
  }
  return out;
}

const ALL_EVENTS: CalendarEvent[] = [
  ...buildHolidays(),
  ...buildHolyDays(),
  ...IMPORTANT_DAYS.map(([date, title]) => ({ date, kind: "important" as const, title })),
].sort((a, b) => a.date.localeCompare(b.date));

/** Day marks for one month (m = 1–12) */
export function getMonthEvents(y: number, m: number): CalendarEvent[] {
  const prefix = `${y}-${pad(m)}-`;
  return ALL_EVENTS.filter((e) => e.date.startsWith(prefix));
}

/* ---------------- Announcements (sample until the back office is live) ---------------- */

export const SAMPLE_ANNOUNCEMENTS: Announcement[] = [
  {
    id: "a-2612-1",
    date: "2026-12-18",
    title: "ตัวอย่างประกาศ: กิจกรรมส่งท้ายปีของพนักงาน",
    body: "ข้อความตัวอย่างสำหรับทดสอบระบบประกาศ — แทนที่ด้วยประกาศจริงจากหลังบ้าน",
    link: "/news/?cat=activities",
    createdAt: "2026-12-01T09:00:00+07:00",
    sample: true,
  },
  {
    id: "a-2612-2",
    date: "2026-12-29",
    title: "ตัวอย่างประกาศ: กำหนดการวันหยุดช่วงปีใหม่ 2570",
    body: "ข้อความตัวอย่างสำหรับทดสอบระบบประกาศ — แทนที่ด้วยประกาศจริงจากหลังบ้าน",
    createdAt: "2026-11-25T09:00:00+07:00",
    sample: true,
  },
  {
    id: "a-2701-1",
    date: "2027-01-04",
    title: "ตัวอย่างประกาศ: เปิดทำการวันแรกของปี 2570",
    body: "ข้อความตัวอย่างสำหรับทดสอบระบบประกาศ — แทนที่ด้วยประกาศจริงจากหลังบ้าน",
    createdAt: "2026-11-20T09:00:00+07:00",
    sample: true,
  },
];

export const monthKey = (y: number, m: number) => `${y}-${pad(m)}`;

/** Month arithmetic clamped to the calendar range */
export function addMonths(y: number, m: number, d: number) {
  const i = y * 12 + (m - 1) + d;
  return { y: Math.floor(i / 12), m: (i % 12) + 1 };
}
export function inRange(y: number, m: number) {
  const i = y * 12 + m;
  return i >= CALENDAR_START.y * 12 + CALENDAR_START.m && i <= CALENDAR_END.y * 12 + CALENDAR_END.m;
}

export const isNew = (a: Announcement, now = Date.now()) =>
  now - new Date(a.createdAt).getTime() < NEW_WINDOW_DAYS * 86400000;
