/* ==========================================================================
   Card-scanner files: read CSV / XLSX, match columns, turn scan lines into one
   entry per person and day. Everything runs in the browser; the database
   (eservice_import_attendance, migration 024) checks every entry again.
   The real file of the company's scanner has not been seen yet, so nothing
   here assumes its column names.
   ========================================================================== */

export interface Table {
  headers: string[];
  /** Data lines, as text */
  rows: string[][];
}

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ENTRIES = 5000;

/* ---------------- Reading ---------------- */

/** UTF-8, or Windows-874 (what Thai Windows programs often write) */
function decode(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-874").decode(buffer);
  }
}

export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.slice(0, clean.indexOf("\n") + 1 || clean.length);
  const delimiter = [",", ";", "\t"].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === delimiter) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) rows.push([...row, cell]);
  return rows;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** A cell of a spreadsheet as text. Its dates come as UTC, without a time zone. */
function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    const time = `${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}`;
    // A time on its own is stored as a day in 1899
    if (value.getUTCFullYear() < 1901) return time;
    return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())} ${time}`;
  }
  // A time on its own that was not formatted as one: a fraction of a day
  if (typeof value === "number" && value > 0 && value < 1) {
    const seconds = Math.round(value * 86_400);
    return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
  }
  return String(value);
}

function toTable(lines: string[][]): Table {
  const filled = lines.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
  if (filled.length < 2) throw new Error("ไฟล์ไม่มีข้อมูล — ต้องมีแถวหัวตารางและข้อมูลอย่างน้อย 1 แถว");
  const [head, ...rows] = filled;
  return { headers: head.map((h, i) => h || `คอลัมน์ ${i + 1}`), rows };
}

export async function readScanFile(file: File): Promise<Table> {
  if (file.size > MAX_FILE_BYTES) throw new Error("ไฟล์ใหญ่เกิน 5 MB");
  if (/\.csv$/i.test(file.name)) return toTable(parseCsv(decode(await file.arrayBuffer())));
  if (/\.xlsx$/i.test(file.name)) {
    // Loaded only when a spreadsheet is picked
    const { readSheet } = await import("read-excel-file/browser");
    let sheet: unknown[][];
    try {
      sheet = (await readSheet(file)) as unknown[][];
    } catch {
      throw new Error("อ่านไฟล์ Excel ไม่ได้ — ตรวจว่าเป็นไฟล์ .xlsx ที่เปิดได้ปกติ");
    }
    return toTable(sheet.map((r) => r.map(cellText)));
  }
  throw new Error("รองรับเฉพาะไฟล์ .csv และ .xlsx");
}

/* ---------------- Column mapping ---------------- */

export type DateOrder = "dmy-be" | "dmy-ce" | "ymd";

/** Column positions; -1 = not chosen */
export interface Mapping {
  code: number;
  mode: "split" | "combined";
  date: number;
  time: number;
  stamp: number;
  type: number;
  order: DateOrder;
}

export function guessMapping({ headers, rows }: Table): Mapping {
  const find = (pattern: RegExp) => headers.findIndex((h) => pattern.test(h));
  const code = find(/scan.?(code|id)|employee.?code|emp.?(id|code|no)|user.?id|ac.?no|รหัส/i);
  const stamp = find(/time.?stamp|date.?time|วันเวลา/i);
  const date = find(/^(scan.?)?date$|วันที่/i);
  const time = find(/^(scan.?)?time$|^เวลา/i);
  const type = find(/^type$|in.?out|status|state|ประเภท|เข้า.?ออก/i);
  const mode = stamp >= 0 && (date < 0 || time < 0) ? "combined" : "split";
  const sample = rows[0]?.[mode === "combined" ? stamp : date] ?? "";
  const order: DateOrder = /^\d{4}-/.test(sample) ? "ymd" : /[/\-.]2[45]\d\d/.test(sample) ? "dmy-be" : "dmy-ce";
  return { code, mode, date, time, stamp, type, order };
}

export const mappingReady = (m: Mapping) => m.code >= 0 && (m.mode === "combined" ? m.stamp >= 0 : m.date >= 0 && m.time >= 0);

/* ---------------- Values ---------------- */

/** "YYYY-MM-DD", or null when it is not a real date */
export function parseDate(value: string, order: DateOrder): string | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  const slash = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(value);
  const ymd = /^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/.exec(value);
  let y: number, m: number, d: number;
  if (iso) [, y, m, d] = iso.map(Number);
  else if (order === "ymd" && ymd) [, y, m, d] = ymd.map(Number);
  else if (order !== "ymd" && slash) [, d, m, y] = slash.map(Number);
  else return null;
  if (y > 2400) y -= 543;
  const real = new Date(Date.UTC(y, m - 1, d));
  return real.getUTCFullYear() === y && real.getUTCMonth() === m - 1 && real.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
}

/** "HH:MM", or null */
export function parseTime(value: string): string | null {
  const match = /^(\d{1,2})[:.](\d{2})(?:[:.]\d{2}(?:\.\d+)?)?\s*([ap])?\.?(?:m\.?)?$/i.exec(value.trim());
  if (!match) return null;
  let h = Number(match[1]);
  const m = Number(match[2]);
  const half = match[3]?.toLowerCase();
  if (half) h = (h % 12) + (half === "p" ? 12 : 0);
  return h < 24 && m < 60 ? `${pad(h)}:${pad(m)}` : null;
}

const scanType = (value: string): "in" | "out" | null =>
  /^(in|i|0|เข้า|เข้างาน|check.?in|c\/in)$/i.test(value) ? "in" : /^(out|o|1|ออก|ออกงาน|check.?out|c\/out)$/i.test(value) ? "out" : null;

/* ---------------- One entry per person and day ---------------- */

export interface Entry {
  key: string;
  code: string;
  /** "YYYY-MM-DD"; null = the line could not be read */
  date: string | null;
  /** What the file says, for lines that could not be read */
  raw: string;
  in: string | null;
  out: string | null;
  /** Line number in the file (the header is line 1) of the first scan */
  line: number;
  notes: string[];
}

export function buildEntries(table: Table, m: Mapping): Entry[] {
  const days = new Map<string, { entry: Entry; scans: { time: string; type: "in" | "out" | null }[] }>();
  const broken: Entry[] = [];
  table.rows.forEach((row, i) => {
    const code = (row[m.code] ?? "").trim();
    let dateText = row[m.date] ?? "";
    let timeText = row[m.time] ?? "";
    if (m.mode === "combined") {
      const [first, ...rest] = (row[m.stamp] ?? "").split(/[ T]+/);
      dateText = first ?? "";
      timeText = rest.join(" ");
    } else {
      // A spreadsheet date cell carries "00:00:00" behind it, a time cell may carry a day in front
      dateText = dateText.replace(/[ T]00:00:00$/, "");
      timeText = timeText.replace(/^\d{4}-\d{2}-\d{2} /, "");
    }
    const date = parseDate(dateText.trim(), m.order);
    const time = parseTime(timeText);
    if (!code || !date || !time) {
      broken.push({ key: `line-${i}`, code, date: null, raw: `${dateText} ${timeText}`.trim(), in: null, out: null, line: i + 2, notes: [!code ? "ไม่มีรหัส" : !date ? "รูปแบบวันที่ผิด" : "รูปแบบเวลาผิด"] });
      return;
    }
    const key = `${code}|${date}`;
    const day = days.get(key) ?? { entry: { key, code, date, raw: "", in: null, out: null, line: i + 2, notes: [] }, scans: [] };
    const type = m.type >= 0 ? scanType((row[m.type] ?? "").trim()) : null;
    if (day.scans.some((s) => s.time === time && s.type === type)) {
      if (!day.entry.notes.includes("มีรายการสแกนซ้ำ (นับครั้งเดียว)")) day.entry.notes.push("มีรายการสแกนซ้ำ (นับครั้งเดียว)");
    } else day.scans.push({ time, type });
    days.set(key, day);
  });

  const good = [...days.values()].map(({ entry, scans }) => {
    scans.sort((a, b) => a.time.localeCompare(b.time));
    if (scans.some((s) => s.type)) {
      entry.in = scans.find((s) => s.type === "in")?.time ?? null;
      entry.out = scans.findLast((s) => s.type === "out")?.time ?? null;
      if (!entry.in) entry.notes.push("มีแต่เวลาออก");
      if (scans.some((s) => !s.type)) entry.notes.push("บางรายการไม่รู้ประเภท จึงไม่ถูกใช้");
    } else {
      entry.in = scans[0].time;
      entry.out = scans.length > 1 ? scans[scans.length - 1].time : null;
    }
    if (entry.in && !entry.out) entry.notes.push("สแกนครั้งเดียว ถือเป็นเวลาเข้า");
    return entry;
  });
  return [...broken, ...good];
}

/** What is sent to the database. An unreadable line goes too, so the history counts it. */
export const toPayload = (entries: Entry[]) =>
  entries.map((e) => (e.date ? { employee_code: e.code, date: e.date, in: e.in ?? "", out: e.out ?? "" } : { employee_code: e.code.slice(0, 30), date: `อ่านไม่ได้: ${e.raw}`.slice(0, 40), in: "", out: "" }));
