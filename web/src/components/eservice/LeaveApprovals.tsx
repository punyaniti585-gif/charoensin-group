"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Paperclip, Users, X } from "lucide-react";
import { Badge, Card, EmptyState, ErrorNote, Field, PageHeader, Spinner, btnDanger, btnGhost, btnPrimary, inputCls, tableCls, useLoad, useToast } from "@/components/admin/ui";
import { attachmentUrl, decideLeave, eserviceErrorText, fetchLeaveContext, fetchPendingRequests } from "@/lib/eservice/api";
import { formatDate, formatDays, type LeaveContext, type LeaveRequest } from "@/lib/eservice/types";
import { useEservice } from "./EserviceShell";

/* /eservice/leave/approvals — approve or reject pending requests (eservice_decide_leave).
   A manager sees the requests sent to them; HR sees every pending request.
   Balance and team clashes come from eservice_leave_context() (025). They inform
   the person deciding; nothing here approves or blocks by itself. */

const span = (start: string, end: string) => (start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`);

function BalanceText({ context }: { context: LeaveContext }) {
  const { days_before: before, days_after: after, other_pending_days: waiting } = context;
  if (!context.has_balance || before === null || after === null) return <p className="text-[13px] text-[#0F172A]/55">ไม่พบยอดวันลา</p>;
  return (
    <div className="text-[13px] text-[#0F172A]/70">
      <p className="whitespace-nowrap">
        คงเหลือ {formatDays(before)} → <strong className={after < 0 ? "text-[#A3271B]" : "text-[#17295E]"}>{formatDays(after)}</strong> วัน
      </p>
      {(waiting ?? 0) > 0 && <p>หักคำขออื่นที่รอ {formatDays(waiting ?? 0)} วันแล้ว</p>}
    </div>
  );
}

/** Why the request carries a warning, in words */
function warnings(context: LeaveContext): string[] {
  const found: string[] = [];
  if (context.days_after !== null && context.days_after < 0) found.push(`เกินสิทธิ์ของประเภทนี้ ${formatDays(-context.days_after)} วัน`);
  if (context.sick_personal_days !== null && context.sick_personal_days > context.sick_personal_alert)
    found.push(`ลาป่วยรวมลากิจปีนี้ ${formatDays(context.sick_personal_days)} วัน เกินเกณฑ์ ${formatDays(context.sick_personal_alert)} วัน`);
  return found;
}

function ContextBox({ context }: { context: LeaveContext }) {
  const reasons = warnings(context);
  return (
    <div className="mt-4 space-y-3 rounded-xl border border-[#D5DBEA] bg-[#F5F7FC] px-4 py-3">
      <BalanceText context={context} />
      {reasons.map((text) => (
        <p key={text} className="flex items-start gap-1.5 text-[14px] text-[#7A5C0E]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {text}
        </p>
      ))}
      {context.clash_people === 0 ? (
        <p className="text-[14px] text-[#0F172A]/70">ไม่มีคนในทีมลาช่วงเดียวกัน</p>
      ) : (
        <div>
          <p className="flex items-start gap-1.5 text-[14px] font-medium text-[#7A5C0E]">
            <Users className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> ช่วงนี้มีคนในทีมลา {context.clash_people} คน (ทีมมี {context.team_size} คน รวมผู้ขอ)
          </p>
          <ul className="mt-1.5 max-h-40 space-y-1 overflow-y-auto text-[14px]">
            {context.clashes.map((c, i) => (
              <li key={i}>
                {c.name} · {span(c.start, c.end)}
                {c.half && " (ครึ่งวัน)"} · {c.status === "approved" ? "อนุมัติแล้ว" : "รออนุมัติ"}
              </li>
            ))}
          </ul>
          {context.clashes.length >= 20 && <p className="mt-1 text-[13px] text-[#0F172A]/55">แสดง 20 รายการแรก</p>}
        </div>
      )}
    </div>
  );
}

function DecisionDialog({ request, context, approve, onClose, onDone }: { request: LeaveRequest; context?: LeaveContext; approve: boolean; onClose: () => void; onDone: () => void }) {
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
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F172A]/50 px-4 py-4" role="dialog" aria-modal="true" aria-labelledby="decision-title">
      <div className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-[#C8A96A]/35 bg-white p-6 shadow-xl">
        <h2 id="decision-title" className="font-kanit text-lg font-semibold">
          {approve ? "อนุมัติคำขอลานี้?" : "ไม่อนุมัติคำขอลานี้?"}
        </h2>
        <p className="mt-2 text-[15px] text-[#0F172A]/70">
          {request.employee?.full_name_th ?? "พนักงาน"} · {request.leave_type?.name_th ?? "ลา"} {formatDays(request.total_days)} วัน ({formatDate(request.start_date)}
          {request.end_date !== request.start_date && ` – ${formatDate(request.end_date)}`})
        </p>
        {context && <ContextBox context={context} />}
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
  const context = useLoad(fetchLeaveContext);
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
      {context.error && data && data.length > 0 && (
        <div className="mb-4">
          <ErrorNote message="โหลดยอดวันลาและวันลาชนในทีมไม่สำเร็จ กรุณาลองใหม่ก่อนตัดสินใจ" onRetry={context.reload} />
        </div>
      )}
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
                {data.map((r) => {
                  const info = context.data?.get(r.id);
                  const reasons = info ? warnings(info) : [];
                  return (
                  <tr key={r.id}>
                    <td className={tableCls.td}>
                      <span className="font-kanit">{r.employee?.full_name_th ?? "–"}</span>
                      <p className="text-[13px] text-[#0F172A]/55">
                        {r.employee?.employee_code} · {r.request_no}
                      </p>
                    </td>
                    <td className={tableCls.td}>
                      {r.leave_type?.name_th ?? "–"}
                      {info && <BalanceText context={info} />}
                      {(r.exceeds_limit_flag || reasons.length > 0) && (
                        <p className="mt-1">
                          <Badge tone="gold">
                            <AlertTriangle className="mr-1 h-3.5 w-3.5" aria-hidden /> เกินเกณฑ์วันลา
                          </Badge>
                          {reasons.map((text) => (
                            <span key={text} className="mt-0.5 block max-w-[220px] text-[13px] text-[#7A5C0E]">
                              {text}
                            </span>
                          ))}
                        </p>
                      )}
                    </td>
                    <td className={`${tableCls.td} whitespace-nowrap`}>
                      {span(r.start_date, r.end_date)}
                      {info && info.clash_people > 0 && (
                        <p className="mt-1 flex items-center gap-1 text-[13px] text-[#7A5C0E]">
                          <Users className="h-3.5 w-3.5 shrink-0" aria-hidden /> คนในทีมลาช่วงนี้ {info.clash_people} คน
                        </p>
                      )}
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
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {deciding && (
        <DecisionDialog
          request={deciding.request}
          context={context.data?.get(deciding.request.id)}
          approve={deciding.approve}
          onClose={closeDialog}
          onDone={() => {
            setDeciding(null);
            reload();
            context.reload();
          }}
        />
      )}
    </>
  );
}
