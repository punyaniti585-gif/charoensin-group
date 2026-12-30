import type { StaffMember } from "./staff";

/* Who a code in a scanner file stands for. The same rules as
   eservice_import_attendance() of migration 031, which has the last word. */

export type MatchBy = "scan" | "code";
export const MATCH_LABEL: Record<MatchBy, string> = { scan: "รหัสสแกนนิ้ว", code: "รหัสพนักงาน" };

/** Either the one person, or why there is none */
export type Match = { person: StaffMember; problem?: undefined } | { person?: undefined; problem: string };

const names = (list: StaffMember[]) => list.slice(0, 3).map((s) => `${s.full_name_th} (${s.employee_code})`).join(", ") + (list.length > 3 ? ` และอีก ${list.length - 3} คน` : "");
const noZeros = (code: string) => code.replace(/^0+(?=.)/, "");

/** `companyId` "" = every company */
export function scanMatcher(staff: StaffMember[], by: MatchBy, companyId: string): (code: string) => Match {
  const codeOf = (s: StaffMember) => ((by === "scan" && s.scan_code) || s.employee_code).toUpperCase();
  const inCompany = (s: StaffMember) => !companyId || s.company_id === companyId;
  const byCode = new Map<string, StaffMember[]>();
  const byShort = new Map<string, StaffMember[]>();
  const add = (map: Map<string, StaffMember[]>, key: string, s: StaffMember) => map.set(key, [...(map.get(key) ?? []), s]);
  for (const s of staff) {
    add(byCode, codeOf(s), s);
    if (s.is_active && inCompany(s)) add(byShort, noZeros(codeOf(s)), s);
  }
  return (raw) => {
    const code = raw.toUpperCase();
    const all = byCode.get(code) ?? [];
    const found = all.filter((s) => s.is_active && inCompany(s));
    if (found.length === 1) return { person: found[0] };
    if (found.length > 1) return { problem: `รหัสนี้ตรงกับหลายคน: ${names(found)}` };
    if (all.some((s) => !s.is_active && inCompany(s))) return { problem: "พนักงานถูกปิดสถานะ" };
    if (all.some((s) => s.is_active)) return { problem: "รหัสนี้เป็นของพนักงานบริษัทอื่น หรือยังไม่ได้ระบุบริษัท" };
    // Excel drops the zeros in front: say so, but leave the choice to HR
    const near = byShort.get(noZeros(code)) ?? [];
    return { problem: `ไม่พบ${MATCH_LABEL[by]}นี้ในระบบ${near.length ? ` อาจเป็น ${codeOf(near[0])} (เลข 0 ข้างหน้าไม่ตรงกัน)` : ""}` };
  };
}
