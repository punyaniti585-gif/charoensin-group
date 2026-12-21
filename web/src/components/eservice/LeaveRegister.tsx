"use client";

import { useCallback, useState } from "react";
import { Badge, Card, EmptyState, ErrorNote, PageHeader, Spinner, Tabs, inputCls, tableCls, useLoad } from "@/components/admin/ui";
import { fetchAllBalances, fetchRegister } from "@/lib/eservice/api";
import { LEAVE_STATUS_LABEL, LEAVE_STATUS_TONE, bangkokToday, formatDate, formatDays, remainingDays, type LeaveStatus } from "@/lib/eservice/types";

/* /eservice/leave/register — HR only, read-only in phase 1: every request of
   a year, and every balance. Corrections are made in Supabase for now. */

type View = "requests" | "balances";
const STATUSES: (LeaveStatus | "all")[] = ["all", "pending", "approved", "rejected", "cancelled"];

function Requests({ year, status }: { year: number; status: LeaveStatus | "all" }) {
  const { data, error, loading, reload } = useLoad(useCallback(() => fetchRegister(year, status), [year, status]));
  if (loading) return <Spinner />;
  if (error) return <div className="p-5"><ErrorNote message={error} onRetry={reload} /></div>;
  if (!data || data.length === 0) return <EmptyState title="ไม่มีคำขอลาตามเงื่อนไขนี้" />;
  return (
    <div className={tableCls.wrap}>
      <table className={tableCls.table}>
        <thead>
          <tr>
            <th className={tableCls.th}>เลขที่</th>
            <th className={tableCls.th}>พนักงาน</th>
            <th className={tableCls.th}>ประเภท</th>
            <th className={tableCls.th}>ช่วงวันที่</th>
            <th className={`${tableCls.th} text-right`}>จำนวนวัน</th>
            <th className={tableCls.th}>สถานะ</th>
          </tr>
        </thead>
        <tbody>
          {data.map((r) => (
            <tr key={r.id}>
              <td className={`${tableCls.td} whitespace-nowrap`}>{r.request_no}</td>
              <td className={tableCls.td}>
                <span className="font-kanit">{r.employee?.full_name_th ?? "–"}</span>
                <span className="ml-2 text-[13px] text-[#0F172A]/55">{r.employee?.employee_code}</span>
              </td>
              <td className={tableCls.td}>{r.leave_type?.name_th ?? "–"}</td>
              <td className={`${tableCls.td} whitespace-nowrap`}>
                {formatDate(r.start_date)}
                {r.end_date !== r.start_date && ` – ${formatDate(r.end_date)}`}
              </td>
              <td className={`${tableCls.td} text-right`}>{formatDays(r.total_days)}</td>
              <td className={tableCls.td}>
                <Badge tone={LEAVE_STATUS_TONE[r.status]}>{LEAVE_STATUS_LABEL[r.status]}</Badge>
                {r.exceeds_limit_flag && <span className="ml-2 text-[13px] text-[#7A5C0E]">เกินเกณฑ์</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Balances({ year }: { year: number }) {
  const loader = useCallback(async () => {
    const rows = await fetchAllBalances(year);
    return rows.sort((a, b) => (a.employee?.employee_code ?? "").localeCompare(b.employee?.employee_code ?? "") || (a.leave_type?.code ?? "").localeCompare(b.leave_type?.code ?? ""));
  }, [year]);
  const { data, error, loading, reload } = useLoad(loader);
  if (loading) return <Spinner />;
  if (error) return <div className="p-5"><ErrorNote message={error} onRetry={reload} /></div>;
  if (!data || data.length === 0) return <EmptyState title="ยังไม่มียอดวันลาของปีนี้" hint="ยอดจะถูกสร้างเมื่อพนักงานยื่นคำขอลาครั้งแรกของปี" />;
  return (
    <div className={tableCls.wrap}>
      <table className={tableCls.table}>
        <thead>
          <tr>
            <th className={tableCls.th}>พนักงาน</th>
            <th className={tableCls.th}>ประเภท</th>
            <th className={`${tableCls.th} text-right`}>สิทธิ์</th>
            <th className={`${tableCls.th} text-right`}>ยกยอด</th>
            <th className={`${tableCls.th} text-right`}>ใช้ไป</th>
            <th className={`${tableCls.th} text-right`}>รออนุมัติ</th>
            <th className={`${tableCls.th} text-right`}>คงเหลือ</th>
          </tr>
        </thead>
        <tbody>
          {data.map((b) => (
            <tr key={b.id}>
              <td className={tableCls.td}>
                <span className="font-kanit">{b.employee?.full_name_th ?? "–"}</span>
                <span className="ml-2 text-[13px] text-[#0F172A]/55">{b.employee?.employee_code}</span>
              </td>
              <td className={tableCls.td}>{b.leave_type?.name_th ?? "–"}</td>
              <td className={`${tableCls.td} text-right`}>{formatDays(b.entitled_days)}</td>
              <td className={`${tableCls.td} text-right`}>{formatDays(b.carried_over_days)}</td>
              <td className={`${tableCls.td} text-right`}>{formatDays(b.used_days)}</td>
              <td className={`${tableCls.td} text-right`}>{formatDays(b.pending_days)}</td>
              <td className={`${tableCls.td} text-right font-semibold ${remainingDays(b) < 0 ? "text-[#A3271B]" : ""}`}>{formatDays(remainingDays(b))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function LeaveRegister() {
  const thisYear = Number(bangkokToday().slice(0, 4));
  const [view, setView] = useState<View>("requests");
  const [year, setYear] = useState(thisYear);
  const [status, setStatus] = useState<LeaveStatus | "all">("all");

  return (
    <>
      <PageHeader title="ทะเบียนวันลา" description="คำขอลาและยอดวันลาของพนักงานทั้งหมด (ดูอย่างเดียว)" />
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3 px-5 pt-5">
          <Tabs<View>
            tabs={[
              { value: "requests", label: "คำขอลา" },
              { value: "balances", label: "ยอดวันลา" },
            ]}
            value={view}
            onChange={setView}
          />
          <div className="flex flex-wrap gap-2">
            <label className="text-sm">
              <span className="sr-only">ปี</span>
              <select className={`${inputCls} w-auto`} value={year} onChange={(e) => setYear(Number(e.target.value))}>
                {[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map((y) => (
                  <option key={y} value={y}>
                    ปี {y + 543}
                  </option>
                ))}
              </select>
            </label>
            {view === "requests" && (
              <label className="text-sm">
                <span className="sr-only">สถานะ</span>
                <select className={`${inputCls} w-auto`} value={status} onChange={(e) => setStatus(e.target.value as LeaveStatus | "all")}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s === "all" ? "ทุกสถานะ" : LEAVE_STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>
        <div className="mt-4">{view === "requests" ? <Requests year={year} status={status} /> : <Balances year={year} />}</div>
      </Card>
    </>
  );
}
