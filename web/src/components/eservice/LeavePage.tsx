"use client";

import { useCallback, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Badge, Card, ConfirmDialog, EmptyState, ErrorNote, PageHeader, Spinner, btnDanger, tableCls, useLoad, useToast } from "@/components/admin/ui";
import { cancelLeave, eserviceErrorText, fetchLeaveTypes, fetchMyBalancesAllYears, fetchMyRequests } from "@/lib/eservice/api";
import { LEAVE_STATUS_LABEL, LEAVE_STATUS_TONE, formatDate, formatDays, type LeaveBalance, type LeaveRequest } from "@/lib/eservice/types";
import { useEservice } from "./EserviceShell";
import LeaveForm from "./LeaveForm";

/* /eservice/leave — request leave (LeaveForm) and follow own requests (eservice_cancel_leave) */

export default function LeavePage() {
  const { employee } = useEservice();
  const toast = useToast();
  const employeeId = employee?.id ?? "";
  const types = useLoad(useCallback(() => fetchLeaveTypes(), []));
  const requests = useLoad(useCallback(() => (employeeId ? fetchMyRequests(employeeId) : Promise.resolve<LeaveRequest[]>([])), [employeeId]));
  const balances = useLoad(useCallback(() => (employeeId ? fetchMyBalancesAllYears(employeeId) : Promise.resolve<LeaveBalance[]>([])), [employeeId]));
  const refresh = () => {
    requests.reload();
    balances.reload();
  };
  const [cancelling, setCancelling] = useState<LeaveRequest | null>(null);
  const [busy, setBusy] = useState(false);

  const confirmCancel = async () => {
    if (!cancelling) return;
    setBusy(true);
    try {
      await cancelLeave(cancelling.id);
      toast(true, `ยกเลิกคำขอ ${cancelling.request_no} แล้ว`);
      setCancelling(null);
      refresh();
    } catch (e) {
      toast(false, eserviceErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="ยื่นใบลา" description="ยื่นคำขอลา และติดตามสถานะคำขอของตัวเอง" />
      <div className="space-y-5">
        {types.loading ? (
          <Card>
            <Spinner />
          </Card>
        ) : types.error ? (
          <ErrorNote message={types.error} onRetry={types.reload} />
        ) : !types.data || types.data.length === 0 ? (
          <Card>
            <EmptyState title="ยังไม่มีประเภทการลา" hint="ฝ่ายบุคคลยังไม่ได้ตั้งค่าประเภทการลา" />
          </Card>
        ) : (
          <LeaveForm employeeId={employeeId} types={types.data} balances={balances.data} balancesFailed={balances.error !== null} onDone={refresh} />
        )}

        <Card>
          <h2 className="px-5 pt-5 font-kanit text-lg font-semibold">คำขอลาของฉัน</h2>
          {requests.loading ? (
            <Spinner />
          ) : requests.error ? (
            <div className="p-5">
              <ErrorNote message={requests.error} onRetry={requests.reload} />
            </div>
          ) : !requests.data || requests.data.length === 0 ? (
            <EmptyState title="ยังไม่มีคำขอลา" hint="คำขอที่ส่งแล้วจะแสดงที่นี่" />
          ) : (
            <div className={`${tableCls.wrap} mt-3`}>
              <table className={tableCls.table}>
                <thead>
                  <tr>
                    <th className={tableCls.th}>เลขที่</th>
                    <th className={tableCls.th}>ประเภท</th>
                    <th className={tableCls.th}>ช่วงวันที่</th>
                    <th className={`${tableCls.th} text-right`}>จำนวนวัน</th>
                    <th className={tableCls.th}>สถานะ</th>
                    <th className={tableCls.th}>
                      <span className="sr-only">ดำเนินการ</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {requests.data.map((r) => (
                    <tr key={r.id}>
                      <td className={`${tableCls.td} whitespace-nowrap`}>{r.request_no}</td>
                      <td className={tableCls.td}>{r.leave_type?.name_th ?? "–"}</td>
                      <td className={`${tableCls.td} whitespace-nowrap`}>
                        {formatDate(r.start_date)}
                        {r.end_date !== r.start_date && ` – ${formatDate(r.end_date)}`}
                      </td>
                      <td className={`${tableCls.td} text-right`}>{formatDays(r.total_days)}</td>
                      <td className={tableCls.td}>
                        <Badge tone={LEAVE_STATUS_TONE[r.status]}>{LEAVE_STATUS_LABEL[r.status]}</Badge>
                        {r.exceeds_limit_flag && (
                          <span className="ml-2 inline-flex items-center gap-1 text-[13px] text-[#7A5C0E]">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> เกินเกณฑ์
                          </span>
                        )}
                        {r.approver_note && <p className="mt-1 text-[13px] text-[#0F172A]/60">หมายเหตุ: {r.approver_note}</p>}
                      </td>
                      <td className={`${tableCls.td} text-right`}>
                        {r.status === "pending" && (
                          <button type="button" className={`${btnDanger} px-3 py-1 text-sm`} onClick={() => setCancelling(r)}>
                            ยกเลิก
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {cancelling && (
        <ConfirmDialog title="ยกเลิกคำขอลานี้?" confirmLabel="ยืนยันยกเลิก" busy={busy} onConfirm={confirmCancel} onCancel={() => setCancelling(null)}>
          คำขอเลขที่ {cancelling.request_no} ({cancelling.leave_type?.name_th ?? "ลา"} {formatDays(cancelling.total_days)} วัน) จะถูกยกเลิก และวันลาที่รออนุมัติจะคืนกลับ
        </ConfirmDialog>
      )}
    </>
  );
}
