"use client";

import { useCallback, useRef, useState, type DragEvent, type ReactNode } from "react";
import { FileDown, FileText, Paperclip, X } from "lucide-react";
import { ErrorNote, Spinner, useLoad, useToast } from "@/components/admin/ui";
import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_BYTES } from "@/lib/eservice/api";
import {
  CATEGORY_LABEL,
  TICKET_STATUS_LABEL,
  fetchAllTickets,
  fetchMyTickets,
  helpdeskFileUrl,
  openTicket,
  serviceErrorText,
  updateTicket,
  uploadHelpdeskFile,
  type Ticket,
  type TicketCategory,
  type TicketStatus,
} from "@/lib/eservice/services";
import { formatDate } from "@/lib/eservice/types";
import { useEservice } from "./EserviceShell";
import { BTN_ACCENT, BTN_OUTLINE, CARD, PILL } from "./fields";
import { ConfirmDialog } from "./overlay";

/* /eservice/services/helpdesk — send a request, follow your own, and (admin)
   work through everyone's. */

type Tab = "form" | "mine" | "queue";
const STATUS_TONE: Record<TicketStatus, string> = {
  new: "bg-[#FBF1CF] text-[#6B4E05]",
  in_progress: "bg-[#E8ECFB] text-[#26357F]",
  resolved: "bg-[#E3F6EA] text-[#14532D]",
  cancelled: "bg-[#EEF0F4] text-[#4B5466]",
};

export default function HelpdeskPage() {
  const { employee, role } = useEservice();
  const handler = role === "admin" || role === "super_admin";
  const employeeId = employee?.id ?? "";
  const [tab, setTab] = useState<Tab>(employee ? "form" : "queue");

  const mine = useLoad(useCallback(() => (employeeId ? fetchMyTickets(employeeId) : Promise.resolve<Ticket[]>([])), [employeeId]));
  const queue = useLoad(useCallback(() => (handler ? fetchAllTickets() : Promise.resolve<Ticket[]>([])), [handler]));
  // null after loading = the tables of migration 022 are not there
  const off = (!mine.loading && !mine.error && mine.data === null) || (!queue.loading && !queue.error && queue.data === null);
  const reload = () => {
    mine.reload();
    queue.reload();
  };

  const tabs: [Tab, string][] = [
    ...(employee ? ([["form", "ส่งคำขอ"], ["mine", "คำขอของฉัน"]] as [Tab, string][]) : []),
    ...(handler ? ([["queue", "จัดการคำขอ"]] as [Tab, string][]) : []),
  ];

  return (
    <>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-kanit text-2xl font-semibold text-[#17295E] sm:text-[28px]">Helpdesk</h1>
        {tabs.length > 1 && (
          <div className="flex flex-wrap gap-1 rounded-full bg-white p-1 shadow-sm">
            {tabs.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className={`rounded-full px-4 py-1.5 font-kanit text-[14px] focus-visible:outline-2 focus-visible:outline-[#C8A96A] ${tab === key ? "bg-[#17295E] text-white" : "text-[#17295E] hover:bg-[#F1F3F8]"}`}>
                {label}
              </button>
            ))}
          </div>
        )}
      </header>

      {off && <p className="mb-3 rounded-xl bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B4E05]">ระบบ Helpdesk ยังไม่เปิดใช้งาน — ยังส่งคำขอไม่ได้ (รอติดตั้งฐานข้อมูล)</p>}

      {tabs.length === 0 && <p className={CARD}>บัญชีนี้ไม่มีข้อมูลพนักงาน จึงส่งคำขอไม่ได้ การจัดการคำขอเป็นของผู้ดูแลระบบ</p>}
      {tabs.length > 0 && tab === "form" && employee && <RequestForm employeeId={employee.id} off={off} onSent={reload} />}
      {tab === "mine" && employee && <TicketList state={mine} handler={false} onChanged={reload} />}
      {tab === "queue" && handler && <TicketList state={queue} handler onChanged={reload} />}
    </>
  );
}

function RequestForm({ employeeId, off, onSent }: { employeeId: string; off: boolean; onSent: () => void }) {
  const toast = useToast();
  const [category, setCategory] = useState<TicketCategory | "">("");
  const [onBehalfOf, setOnBehalfOf] = useState("");
  const [details, setDetails] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<{ category?: string; details?: string; file?: string }>({});
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  /** Sending again after an error must not upload the same file twice */
  const uploaded = useRef<{ file: File; path: string } | null>(null);

  const pick = (next: File | null) => {
    if (!next) return;
    const problem = !ATTACHMENT_ACCEPT.split(",").includes(next.type) ? "รองรับเฉพาะ PNG, JPG และ PDF" : next.size > ATTACHMENT_MAX_BYTES ? "ไฟล์ใหญ่เกิน 10 MB" : "";
    setErrors((e) => ({ ...e, file: problem }));
    if (!problem) setFile(next);
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files[0] ?? null);
  };
  const clear = () => {
    setCategory("");
    setOnBehalfOf("");
    setDetails("");
    setFile(null);
    setErrors({});
  };
  const review = () => {
    const found = { category: category ? "" : "กรุณาเลือกหัวข้อบริการ", details: details.trim() ? "" : "กรุณากรอกรายละเอียด" };
    setErrors(found);
    if (!found.category && !found.details) setConfirming(true);
  };
  const send = async () => {
    if (!category) return;
    setBusy(true);
    try {
      let path: string | null = null;
      if (file) {
        if (uploaded.current?.file !== file) uploaded.current = { file, path: await uploadHelpdeskFile(employeeId, file) };
        path = uploaded.current.path;
      }
      const no = await openTicket({ category, details: details.trim(), onBehalfOf: onBehalfOf.trim(), attachmentPath: path });
      uploaded.current = null;
      clear();
      toast(true, `ส่งคำขอเรียบร้อยแล้ว เลขที่ ${no}`);
      onSent();
    } catch (err) {
      toast(false, serviceErrorText(err));
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <section aria-labelledby="hd-title" className={CARD}>
      <h2 id="hd-title" className="border-b border-[#E8ECF4] pb-4 text-center font-kanit text-lg font-semibold">
        แบบฟอร์มขอใช้บริการ
      </h2>
      <div className="mx-auto mt-6 max-w-[620px] space-y-4">
        <Row id="hd-category" label="หัวข้อบริการ" required error={errors.category}>
          <select id="hd-category" className={PILL} value={category} onChange={(e) => { setCategory(e.target.value as TicketCategory); setErrors((x) => ({ ...x, category: "" })); }}>
            <option value="">เลือกหัวข้อบริการ</option>
            {(Object.keys(CATEGORY_LABEL) as TicketCategory[]).map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
        </Row>
        <Row id="hd-behalf" label="ผู้ใช้บริการแทน">
          <input id="hd-behalf" className={PILL} maxLength={160} placeholder="กรณีขอใช้บริการแทน" value={onBehalfOf} onChange={(e) => setOnBehalfOf(e.target.value)} />
        </Row>
        <Row id="hd-details" label="รายละเอียด" required error={errors.details}>
          <textarea id="hd-details" className={`${PILL} !rounded-2xl`} rows={3} maxLength={2000} placeholder="อธิบายรายละเอียดการขอใช้บริการเพิ่มเติม" value={details} onChange={(e) => { setDetails(e.target.value); setErrors((x) => ({ ...x, details: "" })); }} />
        </Row>
        <Row id="hd-file" label="ไฟล์แนบ" error={errors.file}>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={drop}
            className={`flex items-center gap-3 rounded-2xl border border-dashed px-4 py-4 ${dragging ? "border-[#6258AE] bg-[#F1EFFB]" : "border-[#C9D0E0]"}`}
          >
            <FileDown className="h-8 w-8 shrink-0 text-[#8F98AB]" aria-hidden />
            <p className="min-w-0 text-[14px]">
              <button type="button" className="font-semibold text-[#514898] hover:underline focus-visible:outline-2 focus-visible:outline-[#C8A96A]" onClick={() => input.current?.click()}>
                เลือกไฟล์
              </button>{" "}
              หรือลากไฟล์มาวางที่นี่
              <span className="block text-[#5F6A80]">รองรับไฟล์ PNG, JPG, PDF ขนาดไม่เกิน 10MB</span>
            </p>
            <input ref={input} id="hd-file" type="file" accept={ATTACHMENT_ACCEPT} className="sr-only" tabIndex={-1} onChange={(e) => { pick(e.target.files?.[0] ?? null); e.target.value = ""; }} />
          </div>
          {file && (
            <p className="mt-2 flex items-center gap-2 rounded-full border border-[#D5DBEA] px-4 py-1.5 text-[14px]">
              <FileText className="h-4 w-4 shrink-0 text-[#514898]" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <button type="button" onClick={() => setFile(null)} aria-label={`เอาไฟล์ ${file.name} ออก`} className="rounded p-0.5 hover:bg-[#F1F3F8]">
                <X className="h-4 w-4" aria-hidden />
              </button>
            </p>
          )}
        </Row>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button type="button" className={BTN_OUTLINE} disabled={busy} onClick={clear}>
            ล้างข้อมูล
          </button>
          <button type="button" className={`${BTN_ACCENT} min-w-[180px]`} disabled={busy || off} onClick={review}>
            ยืนยันคำขอ
          </button>
        </div>
      </div>
      {confirming && <ConfirmDialog title="ยืนยันส่งคำขอ?" text="ผู้ดูแลระบบจะได้รับคำขอนี้" confirmLabel="ยืนยัน" busy={busy} onConfirm={send} onCancel={() => setConfirming(false)} />}
    </section>
  );
}

function Row({ id, label, required, error, children }: { id: string; label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <div className="sm:grid sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-3">
      <label htmlFor={id} className="mb-1 block text-[15px] sm:mb-0 sm:pt-2">
        {label}
        {required && <span className="text-[#C73333]"> *</span>}
      </label>
      <div className="min-w-0">
        {children}
        {error && <p className="mt-1 text-[13px] text-[#A3271B]" role="alert">{error}</p>}
      </div>
    </div>
  );
}

type ListState = { data: Ticket[] | null; error: string | null; loading: boolean; reload: () => void };

function TicketList({ state, handler, onChanged }: { state: ListState; handler: boolean; onChanged: () => void }) {
  const [filter, setFilter] = useState<TicketStatus | "all">("all");
  if (state.loading) return <Spinner />;
  if (state.error) return <ErrorNote message={state.error} onRetry={state.reload} />;
  const rows = (state.data ?? []).filter((t) => filter === "all" || t.status === filter);
  return (
    <>
      {handler && (
        <select aria-label="สถานะ" className={`${PILL} mb-3 !w-auto`} value={filter} onChange={(e) => setFilter(e.target.value as TicketStatus | "all")}>
          <option value="all">ทุกสถานะ</option>
          {(Object.keys(TICKET_STATUS_LABEL) as TicketStatus[]).map((s) => (
            <option key={s} value={s}>
              {TICKET_STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      )}
      {rows.length === 0 && <p className={`${CARD} text-[#5F6A80]`}>ไม่มีคำขอ</p>}
      <ul className="space-y-3">
        {rows.map((t) => (
          <TicketCard key={t.id} ticket={t} handler={handler} onChanged={onChanged} />
        ))}
      </ul>
    </>
  );
}

function TicketCard({ ticket, handler, onChanged }: { ticket: Ticket; handler: boolean; onChanged: () => void }) {
  const toast = useToast();
  const [status, setStatus] = useState<TicketStatus>(ticket.status);
  const [note, setNote] = useState(ticket.response_note ?? "");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const save = async (next: TicketStatus) => {
    setBusy(true);
    try {
      await updateTicket(ticket.id, next, note.trim());
      toast(true, "บันทึกแล้ว");
      onChanged();
    } catch (err) {
      toast(false, serviceErrorText(err));
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };
  const openFile = async () => {
    // Opened before the request so the pop-up blocker lets it through
    const win = window.open("", "_blank");
    try {
      const url = await helpdeskFileUrl(ticket.attachment_path!);
      if (win) {
        win.opener = null;
        win.location.href = url;
      }
    } catch (err) {
      win?.close();
      toast(false, serviceErrorText(err));
    }
  };

  return (
    <li className={CARD}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 font-kanit text-[16px] font-medium">{CATEGORY_LABEL[ticket.category]}</span>
        <span className={`rounded-full px-3 py-0.5 text-[13px] ${STATUS_TONE[ticket.status]}`}>{TICKET_STATUS_LABEL[ticket.status]}</span>
      </div>
      <p className="mt-0.5 text-[13px] text-[#5F6A80]">
        {ticket.ticket_no} · {formatDate(ticket.created_at.slice(0, 10))}
        {handler && ticket.requester && ` · ${ticket.requester.full_name_th} (${ticket.requester.employee_code})`}
        {ticket.on_behalf_of && ` · แทน ${ticket.on_behalf_of}`}
      </p>
      <p className="mt-2 whitespace-pre-wrap break-words text-[15px]">{ticket.details}</p>
      {ticket.attachment_path && (
        <button type="button" onClick={openFile} className="mt-2 inline-flex items-center gap-1.5 text-[14px] text-[#514898] hover:underline">
          <Paperclip className="h-4 w-4" aria-hidden /> เปิดไฟล์แนบ
        </button>
      )}
      {!handler && ticket.response_note && <p className="mt-2 rounded-xl bg-[#F3F5FA] px-3 py-2 text-[14px]">ผู้ดูแลตอบ: {ticket.response_note}</p>}
      {handler && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E8ECF4] pt-3">
          <select aria-label={`สถานะของ ${ticket.ticket_no}`} className={`${PILL} !w-auto`} value={status} onChange={(e) => setStatus(e.target.value as TicketStatus)}>
            {(Object.keys(TICKET_STATUS_LABEL) as TicketStatus[]).map((s) => (
              <option key={s} value={s}>
                {TICKET_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          <input aria-label={`ข้อความตอบกลับ ${ticket.ticket_no}`} className={`${PILL} !w-auto min-w-[180px] flex-1`} maxLength={1000} placeholder="ข้อความถึงผู้ขอ" value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="button" className={BTN_ACCENT} disabled={busy} onClick={() => save(status)}>
            บันทึก
          </button>
        </div>
      )}
      {!handler && ticket.status === "new" && (
        <button type="button" className="mt-3 text-[14px] text-[#A3271B] hover:underline" onClick={() => setConfirming(true)}>
          ยกเลิกคำขอ
        </button>
      )}
      {confirming && <ConfirmDialog title="ยกเลิกคำขอนี้?" text={ticket.ticket_no} confirmLabel="ยกเลิกคำขอ" busy={busy} onConfirm={() => save("cancelled")} onCancel={() => setConfirming(false)} />}
    </li>
  );
}
