"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { LogIn, LogOut, ShieldCheck } from "lucide-react";
import { Badge, Card, EmptyState, ErrorNote, PageHeader, Spinner, btnGhost, btnPrimary, tableCls, useLoad, useToast } from "@/components/admin/ui";
import { checkIn, checkOut, eserviceErrorText, fetchAttendance, fetchLeaveTypes, fetchMyBalances, fetchTrafficLight } from "@/lib/eservice/api";
import { TRAFFIC_LABEL, TRAFFIC_TONE, bangkokToday, formatDate, formatDays, formatTime, remainingDays } from "@/lib/eservice/types";
import { useEservice } from "./EserviceShell";

/* /eservice — today's attendance, own leave balance, traffic light per department */

function Attendance({ employeeId }: { employeeId: string }) {
  const toast = useToast();
  const today = bangkokToday();
  const { data, error, loading, reload } = useLoad(useCallback(() => fetchAttendance(employeeId, today), [employeeId, today]));
  const [wfh, setWfh] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await action();
      toast(true, done);
      reload();
    } catch (e) {
      toast(false, eserviceErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-kanit text-lg font-semibold">ลงเวลาวันนี้</h2>
        <span className="text-sm text-[#0F172A]/60">{formatDate(today)}</span>
      </div>

      {loading ? (
        <Spinner />
      ) : error ? (
        <div className="mt-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <dl className="grid grid-cols-2 gap-3 text-[15px] sm:grid-cols-3">
            <div>
              <dt className="text-sm text-[#0F172A]/55">เข้างาน</dt>
              <dd className="font-kanit text-xl">{data?.check_in_at ? formatTime(data.check_in_at) : "–"}</dd>
            </div>
            <div>
              <dt className="text-sm text-[#0F172A]/55">ออกงาน</dt>
              <dd className="font-kanit text-xl">{data?.check_out_at ? formatTime(data.check_out_at) : "–"}</dd>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <dt className="text-sm text-[#0F172A]/55">สถานะ</dt>
              <dd className="mt-1">{data ? <Badge tone={TRAFFIC_TONE[data.traffic_status]}>{TRAFFIC_LABEL[data.traffic_status]}</Badge> : <Badge tone="gray">ยังไม่ลงเวลา</Badge>}</dd>
            </div>
          </dl>

          {!data?.check_in_at ? (
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className={btnPrimary} disabled={busy} onClick={() => run(() => checkIn(wfh), "ลงเวลาเข้างานแล้ว")}>
                <LogIn className="h-4 w-4" aria-hidden /> ลงเวลาเข้างาน
              </button>
              <label className="flex cursor-pointer items-center gap-2 text-[15px]">
                <input type="checkbox" checked={wfh} onChange={(e) => setWfh(e.target.checked)} className="h-4 w-4 accent-[#17295e]" />
                วันนี้ทำงานจากที่บ้าน (WFH)
              </label>
            </div>
          ) : !data.check_out_at ? (
            <button type="button" className={btnGhost} disabled={busy} onClick={() => run(checkOut, "ลงเวลาออกงานแล้ว")}>
              <LogOut className="h-4 w-4" aria-hidden /> ลงเวลาออกงาน
            </button>
          ) : (
            <p className="text-[15px] text-[#0F172A]/60">ลงเวลาครบแล้วสำหรับวันนี้</p>
          )}
          <p className="text-[13px] text-[#0F172A]/50">เวลาที่บันทึกเป็นเวลาของระบบ ไม่ใช่เวลาของเครื่องที่ใช้</p>
        </div>
      )}
    </Card>
  );
}

function Balances({ employeeId }: { employeeId: string }) {
  const year = Number(bangkokToday().slice(0, 4));
  const loader = useCallback(async () => {
    const [types, balances] = await Promise.all([fetchLeaveTypes(), fetchMyBalances(employeeId, year)]);
    return types.map((type) => {
      const b = balances.find((row) => row.leave_type_id === type.id);
      // No row yet = nothing requested this year: the type's default applies on the first request
      return { type, entitled: b ? b.entitled_days + b.carried_over_days : type.default_days_per_year, used: b?.used_days ?? 0, pending: b?.pending_days ?? 0, left: b ? remainingDays(b) : type.default_days_per_year };
    });
  }, [employeeId, year]);
  const { data, error, loading, reload } = useLoad(loader);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-kanit text-lg font-semibold">วันลาคงเหลือ ปี {year + 543}</h2>
        <Link href="/eservice/leave/" className="text-[15px] text-[#17295e] underline decoration-[#C8A96A] underline-offset-4">
          ยื่นคำขอลา
        </Link>
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <div className="mt-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyState title="ยังไม่มีประเภทการลา" hint="ฝ่ายบุคคลยังไม่ได้ตั้งค่าประเภทการลา" />
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {data.map(({ type, entitled, used, pending, left }) => (
            <li key={type.id} className="rounded-xl border border-[#C8A96A]/30 bg-[#FCFBF9] p-4">
              <p className="font-kanit text-[15px] text-[#0F172A]/70">{type.name_th}</p>
              <p className="mt-1 font-kanit text-3xl font-semibold text-[#17295e]">
                {formatDays(left)} <span className="text-base font-normal text-[#0F172A]/60">วัน</span>
              </p>
              <p className="mt-1 text-[13px] text-[#0F172A]/60">
                สิทธิ์ {formatDays(entitled)} · ใช้ไป {formatDays(used)} · รออนุมัติ {formatDays(pending)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const Dot = ({ color, label }: { color: string; label: string }) => (
  <span className="inline-flex items-center gap-1.5">
    <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
    {label}
  </span>
);

function TrafficLight() {
  const { data, error, loading, reload } = useLoad(useCallback(() => fetchTrafficLight(), []));
  const count = (n: number | null) => (n === null ? "–" : n);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
        <h2 className="font-kanit text-lg font-semibold">สถานะการมาทำงานรายแผนก (วันนี้)</h2>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[#0F172A]/70">
          <Dot color="#2E8B57" label="มาทำงาน" />
          <Dot color="#D4A017" label="สาย / WFH / ลา" />
          <Dot color="#C0392B" label="ขาดงาน" />
          <Dot color="#9CA3AF" label="ยังไม่ลงเวลา" />
        </p>
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <div className="p-5">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyState title="ยังไม่มีข้อมูลแผนก" hint="จะแสดงเมื่อมีพนักงานที่ระบุแผนกแล้ว" />
      ) : (
        <div className={`${tableCls.wrap} mt-4`}>
          <table className={tableCls.table}>
            <thead>
              <tr>
                <th className={tableCls.th}>แผนก</th>
                <th className={`${tableCls.th} text-right`}>จำนวนคน</th>
                <th className={`${tableCls.th} text-right`}>มาทำงาน</th>
                <th className={`${tableCls.th} text-right`}>สาย / WFH / ลา</th>
                <th className={`${tableCls.th} text-right`}>ขาดงาน</th>
                <th className={`${tableCls.th} text-right`}>ยังไม่ลงเวลา</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.department_id}>
                  <td className={tableCls.td}>
                    <span className="font-kanit">{row.department_name_th}</span> <span className="text-[13px] text-[#0F172A]/50">{row.department_code}</span>
                  </td>
                  <td className={`${tableCls.td} text-right`}>{row.headcount}</td>
                  {row.suppressed ? (
                    <td className={`${tableCls.td} text-right text-[13px] text-[#0F172A]/55`} colSpan={4}>
                      <ShieldCheck className="mr-1 inline h-4 w-4 text-[#C8A96A]" aria-hidden />
                      ไม่แสดงรายสถานะ เพื่อคุ้มครองข้อมูลส่วนบุคคล (แผนกขนาดเล็ก)
                    </td>
                  ) : (
                    <>
                      <td className={`${tableCls.td} text-right text-[#1F6B3A]`}>{count(row.green)}</td>
                      <td className={`${tableCls.td} text-right text-[#7A5C0E]`}>{count(row.yellow)}</td>
                      <td className={`${tableCls.td} text-right text-[#A3271B]`}>{count(row.red)}</td>
                      <td className={`${tableCls.td} text-right text-[#55524A]`}>{count(row.not_reported)}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function Overview() {
  const { employee } = useEservice();
  return (
    <>
      <PageHeader title="ภาพรวม" description={employee ? `สวัสดี ${employee.full_name_th}` : "บัญชีฝ่ายบุคคล — ไม่มีข้อมูลพนักงานที่ผูกกับบัญชีนี้"} />
      <div className="space-y-5">
        {employee ? (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <Attendance employeeId={employee.id} />
            <Balances employeeId={employee.id} />
          </div>
        ) : (
          <Card className="p-5 text-[15px] text-[#0F172A]/70">
            บัญชีนี้เข้าใช้งานในฐานะฝ่ายบุคคล จึงไม่มีการลงเวลาและวันลาของตัวเอง ใช้เมนู “อนุมัติคำขอลา” และ “ทะเบียนวันลา” ได้ตามปกติ
          </Card>
        )}
        <TrafficLight />
      </div>
    </>
  );
}
