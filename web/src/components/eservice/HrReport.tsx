"use client";

import { useCallback, useState } from "react";
import { Download, Search } from "lucide-react";
import { ErrorNote, Spinner, useLoad, useToast } from "@/components/admin/ui";
import { downloadCsv } from "@/lib/admin/csv";
import { eserviceErrorText } from "@/lib/eservice/api";
import { fetchMonthReport, leaveDays, logHrExport, type PersonMonth } from "@/lib/eservice/hr";
import { bangkokToday, formatDate, formatDays } from "@/lib/eservice/types";
import { lastOfMonth, Pager } from "./BookingMonth";
import { BTN_ACCENT, CARD, PILL } from "./fields";

/* The HR part of the Dashboard: month and department filter, four figures,
   absences / leave / lateness per department (drawn with CSS), and one line
   per person. Shown to HR and admin only; row level security decides the rows. */

const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1).toLocaleDateString("th-TH", { month: "long" }));
const PAGE_SIZE = 10;
const SERIES = [
  { key: "missing", label: "ขาด/ยังไม่ลงเวลา (วัน)", color: "#D64545" },
  { key: "leave", label: "ลา (วัน)", color: "#35CFC0" },
  { key: "late", label: "มาสาย (ครั้ง)", color: "#E0A21B" },
] as const;

const total = (list: PersonMonth[], pick: (p: PersonMonth) => number) => list.reduce((sum, p) => sum + pick(p), 0);

export default function HrReport() {
  const toast = useToast();
  const today = bangkokToday();
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const [month, setMonth] = useState(Number(today.slice(5, 7)) - 1);
  const [department, setDepartment] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const key = `${year}-${String(month + 1).padStart(2, "0")}`;
  const { data, error, reload } = useLoad(
    useCallback(async () => ({ key: `${year}-${month}`, report: await fetchMonthReport(`${year}-${String(month + 1).padStart(2, "0")}-01`, lastOfMonth(year, month), bangkokToday()) }), [year, month]),
  );
  const report = data?.key === `${year}-${month}` ? data.report : null;

  const people = (report?.people ?? []).filter((p) => department === "all" || p.departmentId === department);
  const present = total(people, (p) => p.present);
  const late = total(people, (p) => p.late);
  const showOther = people.some((p) => p.other > 0);

  const groups = [...new Map(people.map((p) => [p.departmentId, p.department]))].map(([id, name]) => {
    const list = people.filter((p) => p.departmentId === id);
    return { id, name, missing: total(list, (p) => p.missing), leave: total(list, leaveDays), late: total(list, (p) => p.late) };
  });
  const highest = Math.max(1, ...groups.flatMap((g) => [g.missing, g.leave, g.late]));

  const text = query.trim().toLowerCase();
  const rows = people.filter((p) => !text || `${p.code} ${p.name}`.toLowerCase().includes(text));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);

  const exportCsv = async () => {
    setExporting(true);
    try {
      await logHrExport(key, people.length);
      downloadCsv(
        `hr-attendance-${key}`,
        ["รหัสพนักงาน", "ชื่อ-สกุล", "แผนก", "มาทำงาน (วัน)", "มาสาย (ครั้ง)", "ลาป่วย (วัน)", "ลากิจ (วัน)", "พักร้อน (วัน)", "ลาอื่นๆ (วัน)", "ยังไม่ลงเวลา/ขาด (วัน)"],
        people.map((p) => [p.code, p.name, p.department, p.present, p.late, p.sick, p.personal, p.annual, p.other, p.missing]),
      );
    } catch (err) {
      toast(false, eserviceErrorText(err));
    } finally {
      setExporting(false);
    }
  };

  const cards = [
    { label: "พนักงานทั้งหมด (Active)", value: String(people.length), unit: "คน", color: "#17295E" },
    { label: "มาทำงานตรงเวลา", value: present ? `${(((present - late) / present) * 100).toFixed(1)}%` : "–", unit: `${present - late} จาก ${present} ครั้งที่ลงเวลา`, color: "#35CFC0" },
    { label: "มาสายรวม", value: String(late), unit: "ครั้ง", color: "#E0A21B" },
    { label: "วันลารวม", value: formatDays(total(people, leaveDays)), unit: "วัน (อนุมัติแล้ว)", color: "#6258AE" },
  ];
  const head = ["รหัสพนักงาน", "ชื่อ-สกุล", "แผนก", "มาทำงาน (วัน)", "มาสาย (ครั้ง)", "ลาป่วย", "ลากิจ", "พักร้อน", ...(showOther ? ["ลาอื่นๆ"] : []), "ยังไม่ลงเวลา/ขาด"];

  return (
    <section aria-labelledby="hr-title" className="mt-7">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="hr-title" className="font-kanit text-xl font-semibold text-[#17295E]">
          รายงานฝ่ายบุคคล
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="เดือนของรายงาน" className={`${PILL} !w-auto`} value={month} onChange={(e) => { setMonth(Number(e.target.value)); setPage(1); }}>
            {MONTHS.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
          <select aria-label="ปี พ.ศ. ของรายงาน" className={`${PILL} !w-auto`} value={year} onChange={(e) => { setYear(Number(e.target.value)); setPage(1); }}>
            {[thisYear - 1, thisYear].map((y) => (
              <option key={y} value={y}>
                {y + 543}
              </option>
            ))}
          </select>
          <select aria-label="แผนก" className={`${PILL} !w-auto max-w-full`} value={department} onChange={(e) => { setDepartment(e.target.value); setPage(1); }}>
            <option value="all">ทุกแผนก</option>
            {(report?.departments ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.name_th}
              </option>
            ))}
          </select>
          <button type="button" className={BTN_ACCENT} disabled={!report || people.length === 0 || exporting} onClick={exportCsv}>
            <Download className="h-4 w-4" aria-hidden /> Export CSV
          </button>
        </div>
      </div>

      {error ? <ErrorNote message={error} onRetry={reload} /> : !report ? <Spinner /> : (
        <div className="space-y-4">
          <p className="text-[13px] text-[#5F6A80]">
            {report.countedTo ? `ยังไม่ลงเวลา/ขาด นับถึง ${formatDate(report.countedTo)}` : "เดือนนี้ยังไม่มีวันที่นับได้"} · วันทำงานจันทร์–ศุกร์ ไม่รวมวันหยุด · นับเฉพาะพนักงานที่ยัง Active
          </p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {cards.map((c) => (
              <div key={c.label} className={`${CARD} border-t-4 !p-4`} style={{ borderTopColor: c.color }}>
                <p className="text-[14px]">{c.label}</p>
                <p className="font-kanit text-[30px] font-semibold leading-tight text-[#17295E]">{c.value}</p>
                <p className="text-[12.5px] text-[#5F6A80]">{c.unit}</p>
              </div>
            ))}
          </div>

          <div className={CARD}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-kanit text-[17px] font-semibold">ขาด / ลา / มาสาย รายแผนก</h3>
              <p className="flex flex-wrap gap-x-4 text-[13px] text-[#5F6A80]">
                {SERIES.map((s) => (
                  <span key={s.key} className="inline-flex items-center gap-1.5">
                    <span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
                    {s.label}
                  </span>
                ))}
              </p>
            </div>
            {groups.length === 0 ? <p className="py-8 text-center text-[#5F6A80]">ไม่มีข้อมูล</p> : (
              <div className="mt-4 overflow-x-auto">
                <ul className="flex min-w-fit gap-3">
                  {groups.map((g) => (
                    <li key={g.id} className="min-w-[96px] flex-1">
                      <div className="flex h-[180px] items-end justify-center gap-1.5 border-b border-[#D5DBEA]" role="img" aria-label={`${g.name}: ${SERIES.map((s) => `${s.label} ${formatDays(g[s.key])}`).join(", ")}`}>
                        {SERIES.map((s) => (
                          <span key={s.key} className="flex h-full w-6 flex-col items-center justify-end">
                            <span className="text-[12px] tabular-nums">{formatDays(g[s.key])}</span>
                            <span className="w-full rounded-t-md" style={{ background: s.color, height: `${(g[s.key] / highest) * 86}%` }} />
                          </span>
                        ))}
                      </div>
                      <p className="mt-1.5 break-words text-center text-[12.5px]">{g.name}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className={CARD}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-kanit text-[17px] font-semibold">สรุปรายบุคคลประจำเดือน</h3>
              <label className="relative w-full sm:w-[240px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8F98AB]" aria-hidden />
                <input aria-label="ค้นหารหัสหรือชื่อ" className={`${PILL} !pl-9`} placeholder="ค้นหารหัสหรือชื่อ" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
              </label>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-[14px]">
                <thead>
                  <tr className="bg-[#6258AE] text-white">
                    {head.map((h, i) => (
                      <th key={h} scope="col" className={`whitespace-nowrap px-3 py-2.5 font-kanit font-medium first:rounded-l-lg last:rounded-r-lg ${i > 2 ? "text-center" : ""}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((p) => (
                    <tr key={p.id} className="border-b border-[#EEF0F6]">
                      <td className="whitespace-nowrap px-3 py-2.5">{p.code}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{p.name}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">{p.department}</td>
                      <td className="px-3 py-2.5 text-center">{p.present}</td>
                      <td className="px-3 py-2.5 text-center">{p.late ? <span className="rounded-full bg-[#FBF1CF] px-2.5 text-[#6B4E05]">{p.late}</span> : 0}</td>
                      <td className="px-3 py-2.5 text-center">{formatDays(p.sick)}</td>
                      <td className="px-3 py-2.5 text-center">{formatDays(p.personal)}</td>
                      <td className="px-3 py-2.5 text-center">{formatDays(p.annual)}</td>
                      {showOther && <td className="px-3 py-2.5 text-center">{formatDays(p.other)}</td>}
                      <td className="px-3 py-2.5 text-center">{p.missing ? <span className="rounded-full bg-[#FCEBEB] px-2.5 text-[#8A1F1F]">{p.missing}</span> : 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length === 0 && <p className="py-8 text-center text-[#5F6A80]">ไม่พบพนักงาน</p>}
            <Pager current={current} pages={pages} onPage={setPage} />
          </div>
        </div>
      )}
    </section>
  );
}
