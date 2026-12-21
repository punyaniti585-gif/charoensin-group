"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Paperclip, X } from "lucide-react";
import { Badge, Card, EmptyState, ErrorNote, Field, PageHeader, Spinner, btnDanger, btnGhost, btnPrimary, inputCls, tableCls, useLoad, useToast } from "@/components/admin/ui";
import { attachmentUrl, decideLeave, eserviceErrorText, fetchPendingRequests } from "@/lib/eservice/api";
import { formatDate, formatDays, type LeaveRequest } from "@/lib/eservice/types";
import { useEservice } from "./EserviceShell";

/* /eservice/leave/approvals — approve or reject pending requests (eservice_decide_leave).
   A manager sees the requests sent to them; HR sees every pending request. */

function DecisionDialog({ request, approve, onClose, onDone }: { request: LeaveRequest; approve: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    noteRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const confirm = async () => {
    setBusy(true);
    try {
      await decideLeave(request.id, approve, note.trim());
      toast(true, `${approve ? "อนุมัติ" : "ไม่อนุมัติ"}คำขอ ${request.request_no} แล้ว`);
      onDone();
    } catch (e) {
      toast(false, eserviceErrorText(e));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/50 px-4" role="dialog" aria-modal="true" aria-labelledby="decision-title">
      <div className="w-full max-w-md rounded-2xl border border-[#C8A96A]/35 bg-white p-6 shadow-xl">
        <h2 id="decision-title" className="font-kanit text-lg font-semibold">
          {approve ? "อนุมัติคำขอลานี้?" : "ไม่อนุมัติคำขอลานี้?"}
        </h2>
        <p className="mt-2 text-[15px] text-[#0F172A]/70">
          {request.employee?.full_name_th ?? "พนักงาน"} · {request.leave_type?.name_th ?? "ลา"} {formatDays(request.total_days)} วัน ({formatDate(request.start_date)}
          {request.end_date !== request.start_date && ` – ${formatDate(request.end_date)}`})
        </p>
        <div className="mt-4">
          <Field label={approve ? "หมายเหตุ (ถ้ามี)" : "เหตุผลที่ไม่อนุมัติ (ถ้ามี)"} hint="ผู้ยื่นคำขอจะเห็นข้อความนี้">
            <textarea ref={noteRef} className={inputCls} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose} disabled={busy}>
            ปิด
          </button>
          <button type="button" className={approve ? btnPrimary : btnDanger} onClick={confirm} disabled={busy}>
            {busy ? "กำลังบันทึก…" : approve ? "ยืนยันอนุมัติ" : "ยืนยันไม่อนุมัติ"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LeaveApprovals() {
  const { hr, employee } = useEservice();
  const toast = useToast();
  const employeeId = employee?.id ?? null;
  const { data, error, loading, reload } = useLoad(useCallback(() => fetchPendingRequests(hr, employeeId), [hr, employeeId]));
  const [deciding, setDeciding] = useState<{ request: LeaveRequest; approve: boolean } | null>(null);
  const closeDialog = useCallback(() => setDeciding(null), []);

  const openAttachment = async (path: string) => {
    try {
      window.open(await attachmentUrl(path), "_blank", "noopener");
    } catch (e) {
      toast(false, eserviceErrorText(e));
    }
  };

  return (
    <>
      <PageHeader title="อนุมัติคำขอลา" description={hr ? "คำขอลาที่รออนุมัติทั้งหมด" : "คำขอลาของผู้ใต้บังคับบัญชาที่รอคุณอนุมัติ"} />
      <Card>
        {loading ? (
          <Spinner />
        ) : error ? (
          <div className="p-5">
            <ErrorNote message={error} onRetry={reload} />
          </div>
        ) : !data || data.length === 0 ? (
          <EmptyState title="ไม่มีคำขอที่รออนุมัติ" hint="คำขอใหม่จะแสดงที่นี่" />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>ผู้ขอ</th>
                  <th className={tableCls.th}>ประเภท</th>
                  <th className={tableCls.th}>ช่วงวันที่</th>
                  <th className={`${tableCls.th} text-right`}>จำนวนวัน</th>
                  <th className={tableCls.th}>เหตุผล</th>
                  <th className={tableCls.th}>
                    <span className="sr-only">ดำเนินการ</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.id}>
                    <td className={tableCls.td}>
                      <span className="font-kanit">{r.employee?.full_name_th ?? "–"}</span>
                      <p className="text-[13px] text-[#0F172A]/55">
                        {r.employee?.employee_code} · {r.request_no}
                      </p>
                    </td>
                    <td className={tableCls.td}>
                      {r.leave_type?.name_th ?? "–"}
                      {r.exceeds_limit_flag && (
                        <p className="mt-1">
                          <Badge tone="gold">
                            <AlertTriangle className="mr-1 h-3.5 w-3.5" aria-hidden /> เกินเกณฑ์วันลา
                          </Badge>
                        </p>
                      )}
                    </td>
                    <td className={`${tableCls.td} whitespace-nowrap`}>
                      {formatDate(r.start_date)}
                      {r.end_date !== r.start_date && ` – ${formatDate(r.end_date)}`}
                    </td>
                    <td className={`${tableCls.td} text-right`}>{formatDays(r.total_days)}</td>
                    <td className={`${tableCls.td} max-w-[260px]`}>
                      <span className="whitespace-pre-wrap break-words">{r.reason || "–"}</span>
                      {r.attachment_path && (
                        <button type="button" onClick={() => openAttachment(r.attachment_path as string)} className="mt-1 flex items-center gap-1 text-[13px] text-[#17295e] underline decoration-[#C8A96A] underline-offset-4">
                          <Paperclip className="h-3.5 w-3.5" aria-hidden /> เปิดเอกสารประกอบ
                        </button>
                      )}
                    </td>
                    <td className={tableCls.td}>
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" className={`${btnPrimary} px-3 py-1 text-sm`} onClick={() => setDeciding({ request: r, approve: true })}>
                          <Check className="h-4 w-4" aria-hidden /> อนุมัติ
                        </button>
                        <button type="button" className={`${btnDanger} px-3 py-1 text-sm`} onClick={() => setDeciding({ request: r, approve: false })}>
                          <X className="h-4 w-4" aria-hidden /> ไม่อนุมัติ
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {deciding && (
        <DecisionDialog
          request={deciding.request}
          approve={deciding.approve}
          onClose={closeDialog}
          onDone={() => {
            setDeciding(null);
            reload();
          }}
        />
      )}
    </>
  );
}
