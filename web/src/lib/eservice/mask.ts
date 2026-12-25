import type { CsvCell } from "@/lib/admin/csv";
import { leaveDays, type PersonMonth } from "./hr";

/* ==========================================================================
   E-Service — the HR monthly report as a file without names (PDPA).
   --------------------------------------------------------------------------
     summary   one line per department, nothing about a single person
     masked    one line per person: a random code instead of code and name,
               and all leave in one figure (sick leave is health data)
     full      code, name and leave per type, as on the page
   In summary and masked, departments with fewer than MIN_GROUP people are put
   together, the same limit as the Dashboard board. The random codes are made
   new for each file and kept nowhere, so two files cannot be matched by code.
   A masked file is still personal data: a colleague may recognise the figures.
   ========================================================================== */

export type ExportKind = "summary" | "masked" | "full";

export const MIN_GROUP = 5;
const SMALL_GROUPS = "แผนกขนาดเล็ก (รวม)";

export interface ExportFile {
  headers: string[];
  rows: CsvCell[][];
  /** People the file covers */
  people: number;
}

/** Department id → the name to print. Null when there are too few people for any file without names. */
function safeDepartments(people: PersonMonth[]): Map<string, string> | null {
  if (people.length < MIN_GROUP) return null;
  const groups = new Map<string, { name: string; size: number }>();
  for (const p of people) groups.set(p.departmentId, { name: p.department, size: (groups.get(p.departmentId)?.size ?? 0) + 1 });
  const bySize = [...groups].sort(([, a], [, b]) => a.size - b.size);
  const names = new Map(bySize.map(([id, g]) => [id, g.name]));
  let merged = 0;
  for (const [id, g] of bySize) {
    // Stop once everyone left is in a big enough group, and the merged one is too (or empty)
    if (g.size >= MIN_GROUP && (merged === 0 || merged >= MIN_GROUP)) break;
    names.set(id, SMALL_GROUPS);
    merged += g.size;
  }
  return names;
}

/** Random order (Fisher–Yates), so the code says nothing about the place in the staff list */
function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  const random = crypto.getRandomValues(new Uint32Array(out.length));
  for (let i = out.length - 1; i > 0; i--) {
    const j = random[i] % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const total = (list: PersonMonth[], pick: (p: PersonMonth) => number) => list.reduce((sum, p) => sum + pick(p), 0);

export function summaryFile(people: PersonMonth[]): ExportFile | null {
  const names = safeDepartments(people);
  if (!names) return null;
  const groups = [...new Set(names.values())].sort((a, b) => Number(a === SMALL_GROUPS) - Number(b === SMALL_GROUPS) || a.localeCompare(b, "th"));
  return {
    headers: ["แผนก", "จำนวนคน", "มาทำงาน (วัน)", "มาสาย (ครั้ง)", "ลารวม (วัน)", "ยังไม่ลงเวลา/ขาด (วัน)"],
    rows: groups.map((name) => {
      const list = people.filter((p) => names.get(p.departmentId) === name);
      return [name, list.length, total(list, (p) => p.present), total(list, (p) => p.late), total(list, leaveDays), total(list, (p) => p.missing)];
    }),
    people: people.length,
  };
}

export function maskedFile(people: PersonMonth[]): ExportFile | null {
  const names = safeDepartments(people);
  if (!names) return null;
  return {
    headers: ["รหัสแทนชื่อ", "แผนก", "มาทำงาน (วัน)", "มาสาย (ครั้ง)", "ลารวม (วัน)", "ยังไม่ลงเวลา/ขาด (วัน)"],
    rows: shuffled(people).map((p, i) => [`P${String(i + 1).padStart(3, "0")}`, names.get(p.departmentId), p.present, p.late, leaveDays(p), p.missing]),
    people: people.length,
  };
}

export function fullFile(people: PersonMonth[]): ExportFile {
  return {
    headers: ["รหัสพนักงาน", "ชื่อ-สกุล", "แผนก", "มาทำงาน (วัน)", "มาสาย (ครั้ง)", "ลาป่วย (วัน)", "ลากิจ (วัน)", "พักร้อน (วัน)", "ลาอื่นๆ (วัน)", "ยังไม่ลงเวลา/ขาด (วัน)"],
    rows: people.map((p) => [p.code, p.name, p.department, p.present, p.late, p.sick, p.personal, p.annual, p.other, p.missing]),
    people: people.length,
  };
}
