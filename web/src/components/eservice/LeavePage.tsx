"use client";

import { useCallback, useState, type FormEvent } from "react";
import { AlertTriangle, Send } from "lucide-react";
import { Badge, Card, ConfirmDialog, EmptyState, ErrorNote, Field, PageHeader, Spinner, btnDanger, btnPrimary, inputCls, tableCls, useLoad, useToast } from "@/components/admin/ui";
import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_BYTES, cancelLeave, eserviceErrorText, fetchLeaveTypes, fetchMyRequests, submitLeave, uploadAttachment } from "@/lib/eservice/api";
import { LEAVE_STATUS_LABEL, LEAVE_STATUS_TONE, bangkokToday, formatDate, formatDays, type LeaveRequest, type LeaveType } from "@/lib/eservice/types";
import { useEservice } from "./EserviceShell";

/* /eservice/leave — request leave (eservice_submit_leave) and follow own requests (eservice_cancel_leave) */

/** Calendar days of the range, both ends included; 0 when the range is not valid */
const calendarDays = (start: string, end: string) => {
  if (!start || !end) return 0;
  const days = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1;
  return Number.isFinite(days) && days > 0 ? days : 0;
};

function RequestForm({ employeeId, types, onDone }: { employeeId: string; types: LeaveType[]; onDone: () => void }) {
  const toast = useToast();
  const today = bangkokToday();
  const [code, setCode] = useState(types[0]?.code ?? "");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  /** "" = follow the dates */
  const [daysText, setDaysText] = useState("");
  const [reason, setReason] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const type = types.find((t) => t.code === code);
  const span = calendarDays(start, end);
  const days = daysText === "" ? span : Number(daysText);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!type) found.code = "กรุณาเลือกประเภทการลา";
    if (span === 0) found.end = "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม";
    else if (start.slice(0, 4) !== end.slice(0, 4)) found.end = "คำขอหนึ่งใบต้องอยู่ในปีเดียวกัน";
    if (!Number.isFinite(days) || days <= 0 || (days * 2) % 1 !== 0) found.days = "ระบุเป็นจำนวนวัน หรือครึ่งวัน เช่น 0.5, 1, 1.5";
    else if (span > 0 && days > span) found.days = `ต้องไม่เกิน ${span} วันตามช่วงวันที่`;
    if (reason.length > 2000) found.reason = "ยาวเกิน 2,000 ตัวอักษร";
    if (file && file.size > ATTACHMENT_MAX_BYTES) found.file = "ไฟล์ใหญ่เกิน 10 MB";
    if (type?.require_attachment && !file) found.file = "การลาประเภทนี้ต้องแนบเอกสารประกอบ";
    setErrors(found);
    if (Object.keys(found).length > 0 || !type) return;

    setBusy(true);
    try {
      const attachmentPath = file ? await uploadAttachment(employeeId, file) : null;
      const result = await submitLeave({ leaveTypeCode: type.code, startDate: start, endDate: end, totalDays: days, reason: reason.trim(), attachmentPath });
      toast(true, `ส่งคำขอลาแล้ว เลขที่ ${result.request_no}${result.exceeds_limit_flag ? " — เกินเกณฑ์วันลา ผู้อนุมัติจะเห็นคำเตือนนี้" : ""}`);
      setDaysText("");
      setReason("");
      setFile(null);
      setFileKey((k) => k + 1);
      onDone();
    } catch (err) {
      toast(false, eserviceErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-5">
      <h2 className="font-kanit text-lg font-semibold">ยื่นคำขอลา</h2>
      <form onSubmit={submit} noValidate className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="ประเภทการลา" error={errors.code}>
          <select className={inputCls} value={code} onChange={(e) => setCode(e.target.value)}>
            {types.map((t) => (
              <option key={t.id} value={t.code}>
                {t.name_th}
              </option>
            ))}
          </select>
        </Field>
        <Field label="จำนวนวันลา" hint={`นับเฉพาะวันทำงาน ลาครึ่งวันใส่ 0.5 — เว้นว่างไว้จะใช้ ${span || "–"} วันตามช่วงวันที่`} error={errors.days}>
          <input className={inputCls} type="number" inputMode="decimal" min={0.5} step={0.5} value={daysText} placeholder={span ? String(span) : ""} onChange={(e) => setDaysText(e.target.value)} />
        </Field>
        <Field label="วันเริ่มลา">
          <input className={inputCls} type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
        </Field>
        <Field label="ถึงวันที่" error={errors.end}>
          <input className={inputCls} type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} required />
        </Field>
        <div className="sm:col-span-2">
          <Field label="เหตุผล (ถ้ามี)" error={errors.reason}>
            <textarea className={inputCls} rows={3} value={reason} maxLength={2000} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label={type?.require_attachment ? "เอกสารประกอบ (จำเป็น)" : "เอกสารประกอบ (ถ้ามี)"} hint="PDF, JPG หรือ PNG ไม่เกิน 10 MB เช่น ใบรับรองแพทย์" error={errors.file}>
            <input key={fileKey} className={inputCls} type="file" accept={ATTACHMENT_ACCEPT} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <button type="submit" className={btnPrimary} disabled={busy}>
            <Send className="h-4 w-4" aria-hidden /> {busy ? "กำลังส่ง…" : "ส่งคำขอลา"}
          </button>
        </div>
      </form>
    </Card>
  );
}

export default function LeavePage() {
  const { employee } = useEservice();
  const toast = useToast();
  const employeeId = employee?.id ?? "";
  const types = useLoad(useCallback(() => fetchLeaveTypes(), []));
  const requests = useLoad(useCallback(() => (employeeId ? fetchMyRequests(employeeId) : Promise.resolve<LeaveRequest[]>([])), [employeeId]));
  const [cancelling, setCancelling] = useState<LeaveRequest | null>(null);
  const [busy, setBusy] = useState(false);

  const confirmCancel = async () => {
    if (!cancelling) return;
    setBusy(true);
    try {
      await cancelLeave(cancelling.id);
      toast(true, `ยกเลิกคำขอ ${cancelling.request_no} แล้ว`);
      setCancelling(null);
      requests.reload();
    } catch (e) {
      toast(false, eserviceErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="ระบบลางาน" description="ยื่นคำขอลา และติดตามสถานะคำขอของตัวเอง" />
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
          <RequestForm employeeId={employeeId} types={types.data} onDone={requests.reload} />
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
