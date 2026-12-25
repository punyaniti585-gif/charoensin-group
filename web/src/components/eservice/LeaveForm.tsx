"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, FileText, Loader2, Upload, X } from "lucide-react";
import { useToast } from "@/components/admin/ui";
import { workingDays } from "@/lib/eservice/attendance";
import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_BYTES, eserviceErrorText, fetchMyRequests, submitLeave, uploadAttachment } from "@/lib/eservice/api";
import { formatDate, formatDays, remainingDays, type LeaveBalance, type LeaveType } from "@/lib/eservice/types";
import { CARD, DateField } from "./fields";

/* The request form of /eservice/leave: form on the left, live summary on the right,
   a confirmation before sending and a notice after it.
   The number of days is counted here (working days, without calendar holidays);
   "half day" has no column, so morning / afternoon is written in front of the reason. */

type Period = "full" | "am" | "pm";
const PERIOD_LABEL: Record<Period, string> = { full: "เต็มวัน", am: "ครึ่งเช้า", pm: "ครึ่งบ่าย" };
/** The database allows 2,000; the half-day mark needs some of it */
const REASON_MAX = 1980;

const control = "w-full rounded-xl border bg-white px-3 py-2 text-[15px] outline-none focus:ring-2 focus:ring-[#2B4AA8]/30 disabled:bg-[#F1F3F8]";
const border = (bad?: string) => (bad ? "border-[#D64545]" : "border-[#D5DBEA]");
/** /eservice/leave/?date=YYYY-MM-DD (from the calendar) starts the form on that day */
function dateFromAddress(): string {
  if (typeof window === "undefined") return "";
  const value = new URLSearchParams(window.location.search).get("date") ?? "";
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : "";
}

const fileSize = (bytes: number) => (bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export default function LeaveForm({ employeeId, types, balances, balancesFailed, onDone }: { employeeId: string; types: LeaveType[]; balances: LeaveBalance[] | null; balancesFailed: boolean; onDone: () => void }) {
  const toast = useToast();
  const [code, setCode] = useState("");
  const [start, setStart] = useState(dateFromAddress);
  const [end, setEnd] = useState(dateFromAddress);
  const [period, setPeriod] = useState<Period>("full");
  const [reason, setReason] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ requestNo: string; toHr: boolean; over: boolean } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  /** Kept so that sending again after an error does not upload the same file twice */
  const uploaded = useRef<{ file: File; path: string } | null>(null);

  const type = types.find((t) => t.code === code);
  const half = period !== "full";
  const lastDay = half ? start : end;
  const validRange = start !== "" && lastDay !== "" && start <= lastDay;
  const working = validRange ? workingDays(start, lastDay).length : 0;
  const days = half ? Math.min(working, 1) * 0.5 : working;

  // Balance of the leave year, not of today. No row yet = the type's default applies on the first request.
  const leaveYear = validRange && start.slice(0, 4) === lastDay.slice(0, 4) ? Number(start.slice(0, 4)) : null;
  const balance = balances?.find((b) => b.leave_type_id === type?.id && b.year === leaveYear);
  const before = type && leaveYear !== null && days > 0 && balances ? (balance ? remainingDays(balance) : type.default_days_per_year) : null;

  const pickFile = (next: File | null) => {
    if (!next) return;
    let problem = "";
    if (!ATTACHMENT_ACCEPT.split(",").includes(next.type)) problem = "รองรับเฉพาะ PNG, JPG และ PDF";
    else if (next.size > ATTACHMENT_MAX_BYTES) problem = "ไฟล์ใหญ่เกิน 10 MB";
    setErrors((e) => ({ ...e, file: problem }));
    if (!problem) setFile(next);
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    pickFile(e.dataTransfer.files[0] ?? null);
  };

  const clear = () => {
    setCode("");
    setStart("");
    setEnd("");
    setPeriod("full");
    setReason("");
    setFile(null);
    setErrors({});
  };

  /** A message goes away as soon as its field is changed */
  const unflag = (key: string) => setErrors((e) => (e[key] ? { ...e, [key]: "" } : e));

  const review = () => {
    const found: Record<string, string> = {};
    if (!type) found.code = "กรุณาเลือกประเภทการลา";
    if (!start || !lastDay) found.dates = "กรุณาเลือกวันที่ลา";
    else if (!validRange) found.dates = "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม";
    else if (start.slice(0, 4) !== lastDay.slice(0, 4)) found.dates = "คำขอหนึ่งใบต้องอยู่ในปีเดียวกัน";
    else if (working === 0) found.dates = "ช่วงที่เลือกเป็นวันหยุดทั้งหมด ไม่มีวันทำงานให้ลา";
    if (type?.require_attachment && !file) found.file = "การลาประเภทนี้ต้องแนบเอกสารประกอบ";
    setErrors(found);
    if (!Object.values(found).some(Boolean)) {
      setSent(null);
      setConfirming(true);
    }
  };

  const send = async () => {
    if (!type) return;
    setBusy(true);
    try {
      let path: string | null = null;
      if (file) {
        if (uploaded.current?.file !== file) uploaded.current = { file, path: await uploadAttachment(employeeId, file) };
        path = uploaded.current.path;
      }
      const text = [half ? `[${PERIOD_LABEL[period]}]` : "", reason.trim()].filter(Boolean).join(" ");
      const result = await submitLeave({ leaveTypeCode: type.code, startDate: start, endDate: lastDay, totalDays: days, reason: text, attachmentPath: path });
      // Who it waits for: no approver on the saved request means HR decides
      const saved = await fetchMyRequests(employeeId)
        .then((list) => list.find((r) => r.request_no === result.request_no))
        .catch(() => undefined);
      setSent({ requestNo: result.request_no, toHr: saved?.approver_id === null, over: result.exceeds_limit_flag });
      uploaded.current = null;
      clear();
      onDone();
    } catch (err) {
      toast(false, eserviceErrorText(err));
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  const dateText = !start ? "" : lastDay && lastDay !== start ? `${formatDate(start)} ถึง ${formatDate(lastDay)}` : formatDate(start);
  const dismissSent = useCallback(() => setSent(null), []);

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
        <section aria-labelledby="form-title" className={CARD}>
          <h2 id="form-title" className="border-b border-[#E8ECF4] pb-3 font-kanit text-lg font-semibold">
            แบบฟอร์มขอลางาน
          </h2>
          <div className="mt-4 space-y-4">
            <Group id="leave-type" label="ประเภทการลา" required error={errors.code}>
              <select id="leave-type" className={`${control} ${border(errors.code)} sm:max-w-xs`} value={code} aria-required onChange={(e) => {
                setCode(e.target.value);
                unflag("code");
              }}>
                <option value="">เลือกประเภทการลา</option>
                {types.map((t) => (
                  <option key={t.id} value={t.code}>
                    {t.name_th}
                  </option>
                ))}
              </select>
            </Group>

            <Group id="leave-start" label="วันที่ลา" required error={errors.dates}>
              <div className="grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
                <DateField id="leave-start" label="วันที่เริ่มต้น" value={start} invalid={Boolean(errors.dates)} onChange={(v) => {
                  unflag("dates");
                  setStart(v);
                  if (!end || end < v) setEnd(v);
                }} />
                <span className="text-center text-[15px]">ถึง</span>
                <DateField id="leave-end" label="วันที่สิ้นสุด" value={lastDay} min={start} disabled={half} invalid={Boolean(errors.dates)} onChange={(v) => {
                  unflag("dates");
                  setEnd(v);
                }} />
              </div>
            </Group>

            <Group id="leave-period" label="รูปแบบการลา">
              <select
                id="leave-period"
                className={`${control} ${border()} sm:max-w-[220px]`}
                value={period}
                onChange={(e) => {
                  setPeriod(e.target.value as Period);
                  unflag("dates");
                  if (e.target.value !== "full") setEnd(start);
                }}
              >
                {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
                  <option key={p} value={p}>
                    {PERIOD_LABEL[p]}
                  </option>
                ))}
              </select>
              {half && <p className="mt-1 text-[13px] text-[#172033]/55">ลาครึ่งวันได้ครั้งละหนึ่งวัน</p>}
            </Group>

            <Group id="leave-reason" label="เหตุผลการลา">
              <textarea id="leave-reason" className={`${control} ${border()}`} rows={3} maxLength={REASON_MAX} placeholder="อธิบายรายละเอียดเพิ่มเติม" value={reason} onChange={(e) => setReason(e.target.value)} />
            </Group>

            <Group id="leave-file" label="ไฟล์แนบ" required={type?.require_attachment} error={errors.file}>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={drop}
                className={`flex items-center gap-3 rounded-xl border border-dashed px-4 py-4 ${dragging ? "border-[#2B4AA8] bg-[#EEF1F8]" : border(errors.file)}`}
              >
                <Upload className="h-7 w-7 shrink-0 text-[#17295E]/45" aria-hidden />
                <div className="min-w-0 text-[14px]">
                  <p>
                    <button type="button" className="font-semibold text-[#2B4AA8] hover:underline focus-visible:outline-2 focus-visible:outline-[#C8A96A]" onClick={() => fileInput.current?.click()}>
                      เลือกไฟล์
                    </button>{" "}
                    หรือลากไฟล์มาวางที่นี่
                  </p>
                  <p className="text-[#172033]/55">รองรับไฟล์ PNG, JPG, PDF ขนาดไม่เกิน 10MB</p>
                </div>
                <input
                  ref={fileInput}
                  id="leave-file"
                  type="file"
                  accept={ATTACHMENT_ACCEPT}
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(e) => {
                    pickFile(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </div>
              {file && <FileChip file={file} onRemove={() => setFile(null)} />}
            </Group>
          </div>
        </section>

        <div className="space-y-3 lg:sticky lg:top-20">
          <section aria-labelledby="summary-title" className={CARD}>
            <h2 id="summary-title" className="border-b border-[#E8ECF4] pb-3 font-kanit text-lg font-semibold">
              สรุปรายการขอลา
            </h2>
            <dl className="mt-3 space-y-3 text-[15px]">
              <Line label="ประเภทการลา">{type?.name_th}</Line>
              <Line label="วันที่ลา">{dateText}</Line>
              <Line label="รูปแบบการลา">{PERIOD_LABEL[period]}</Line>
              <Line label="จำนวนวันทำงาน">{validRange ? `${formatDays(days)} วัน` : ""}</Line>
              {type && leaveYear !== null && days > 0 && (before !== null || balancesFailed) && (
                <BalanceChange title={`วันลาคงเหลือ (${type.name_th} ปี ${leaveYear + 543})`} before={before} days={days} pending={balance?.pending_days ?? 0} />
              )}
              <div>
                <dt className="font-semibold">เหตุผลการลา</dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words text-[#172033]/75">{reason.trim() || "–"}</dd>
              </div>
              <Line label="ไฟล์แนบ">{file ? `${file.name} (${fileSize(file.size)})` : ""}</Line>
            </dl>
          </section>
          <div className="grid grid-cols-[1fr_1.3fr] gap-3">
            <button type="button" onClick={clear} disabled={busy} className="rounded-xl border border-[#D5DBEA] bg-white px-4 py-2.5 font-kanit hover:bg-[#F1F3F8] focus-visible:outline-2 focus-visible:outline-[#C8A96A]">
              ล้างข้อมูล
            </button>
            <button type="button" onClick={review} disabled={busy} className="rounded-xl bg-[#17295E] px-4 py-2.5 font-kanit text-white hover:bg-[#1F3A82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A96A] disabled:opacity-50">
              ส่งคำขอ
            </button>
          </div>
        </div>
      </div>

      {confirming && <Confirm busy={busy} onConfirm={send} onCancel={() => setConfirming(false)} />}
      {sent && <SentNotice sent={sent} onClose={dismissSent} />}
    </>
  );
}

function Group({ id, label, required, error, children }: { id: string; label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[15px] font-medium">
        {label}
        {required && <span className="text-[#D64545]"> *</span>}
      </label>
      {children}
      {error && (
        <p className="mt-1 text-[13px] text-[#A3271B]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 font-semibold">{label}</dt>
      <dd className="min-w-0 break-words text-right text-[#172033]/75">{children || "–"}</dd>
    </div>
  );
}

/** Free days before and after this request. It warns; the person can still send. */
function BalanceChange({ title, before, days, pending }: { title: string; before: number | null; days: number; pending: number }) {
  const after = before === null ? 0 : before - days;
  return (
    <div className={`rounded-xl border px-3.5 py-3 ${after < 0 ? "border-[#EBD68C] bg-[#FFF8E1]" : "border-[#D5DBEA] bg-[#F5F7FC]"}`}>
      <dt className="text-[14px] font-semibold">{title}</dt>
      <dd className="mt-1" aria-live="polite">
        {before === null ? (
          <span className="text-[14px] text-[#172033]/65">โหลดยอดวันลาไม่สำเร็จ ยังส่งคำขอได้ตามปกติ</span>
        ) : (
          <>
            <span className="flex flex-wrap items-baseline gap-x-2 text-[14px]">
              ก่อนลา <strong className="font-kanit text-[18px] font-semibold">{formatDays(before)}</strong>
              <span aria-hidden>→</span>
              หลังลา <strong className={`font-kanit text-[18px] font-semibold ${after < 0 ? "text-[#A3271B]" : "text-[#17295E]"}`}>{formatDays(after)}</strong> วัน
            </span>
            {pending > 0 && <span className="block text-[13px] text-[#172033]/65">หักคำขอที่รออนุมัติ {formatDays(pending)} วันแล้ว</span>}
            {after < 0 && (
              <span className="mt-1.5 flex items-start gap-1.5 text-[13px] text-[#7A5C0E]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                เกินสิทธิ์ {formatDays(-after)} วัน ยังส่งคำขอได้ แต่ผู้อนุมัติจะเห็นคำเตือน
              </span>
            )}
          </>
        )}
      </dd>
    </div>
  );
}

function FileChip({ file, onRemove }: { file: File; onRemove: () => void }) {
  return (
    <p className="mt-2 flex items-center gap-2 rounded-lg border border-[#D5DBEA] px-3 py-1.5 text-[14px]">
      <FileText className="h-4 w-4 shrink-0 text-[#A3271B]" aria-hidden />
      <span className="min-w-0 flex-1 truncate">
        {file.name} · {fileSize(file.size)}
      </span>
      <button type="button" onClick={onRemove} aria-label={`เอาไฟล์ ${file.name} ออก`} className="rounded p-0.5 hover:bg-[#F1F3F8]">
        <X className="h-4 w-4" aria-hidden />
      </button>
    </p>
  );
}

function Confirm({ busy, onConfirm, onCancel }: { busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center px-4">
      <div className="admin-fade absolute inset-0 bg-[#0A1228]/50" onClick={() => !busy && onCancel()} />
      <section role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-text" className="admin-pop relative w-full max-w-[400px] rounded-2xl bg-white p-6 text-center shadow-2xl">
        <AlertTriangle className="mx-auto h-14 w-14 text-[#E0A21B]" aria-hidden />
        <h2 id="confirm-title" className="mt-3 font-kanit text-xl font-semibold">
          ยืนยันการส่งคำขอลา?
        </h2>
        <p id="confirm-text" className="mt-2 text-[15px] text-[#172033]/70">
          กรุณาตรวจสอบข้อมูลให้ครบถ้วน เมื่อส่งคำขอแล้วจะไม่สามารถแก้ไขรายละเอียดได้
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button ref={cancelRef} type="button" onClick={onCancel} disabled={busy} className="rounded-xl border border-[#E7B9B2] px-4 py-2 font-kanit text-[#A3271B] hover:bg-[#FCEFEC]">
            ยกเลิก
          </button>
          <button type="button" onClick={onConfirm} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#17295E] px-4 py-2 font-kanit text-white hover:bg-[#1F3A82] disabled:opacity-60">
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            ยืนยัน
          </button>
        </div>
      </section>
    </div>
  );
}

function SentNotice({ sent, onClose }: { sent: { requestNo: string; toHr: boolean; over: boolean }; onClose: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, 9000);
    return () => window.clearTimeout(timer);
  }, [onClose]);

  return (
    <div role="status" className="admin-pop fixed left-4 right-4 top-20 z-[70] flex items-start gap-3 rounded-xl border border-[#7BCB9A] bg-[#E3F6EA] px-4 py-3 text-[#14532D] shadow-lg sm:left-auto sm:max-w-[400px]">
      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 text-[14px]">
        <p className="font-kanit text-[15px] font-semibold">ส่งคำขอลาเรียบร้อยแล้ว!</p>
        <p>อยู่ระหว่างรอ{sent.toHr ? "ฝ่ายบุคคล" : "หัวหน้างาน"}อนุมัติ คุณสามารถตรวจสอบสถานะได้ในหน้าประวัติการลา</p>
        <p className="mt-0.5 text-[13px]">
          เลขที่ {sent.requestNo}
          {sent.over && " · เกินเกณฑ์วันลา ผู้อนุมัติจะเห็นคำเตือนนี้"}
        </p>
      </div>
      <button type="button" onClick={onClose} aria-label="ปิดการแจ้งเตือน" className="rounded p-0.5 hover:bg-black/5">
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
