"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { FileText, Loader2, Plus } from "lucide-react";
import { BADGE_EVENT } from "@/components/admin/session";
import { ErrorNote, Spinner, useLoad, useToast } from "@/components/admin/ui";
import { ATTACHMENT_ACCEPT } from "@/lib/eservice/api";
import {
  dueItems,
  fetchFilings,
  fileBefore,
  filingErrorText,
  periodLabel,
  receiptProblem,
  receiptUrl,
  recordFiling,
  undoFiling,
  WARN_DAYS,
  type DueItem,
  type FilingRecord,
  type FilingsData,
  type FilingTarget,
} from "@/lib/eservice/filings";
import { bangkokToday, formatDate } from "@/lib/eservice/types";
import { Pager } from "./BookingMonth";
import { BTN_ACCENT, BTN_OUTLINE, CARD, DateField, Field, PILL } from "./fields";
import FilingSettings from "./FilingSettings";
import { ConfirmDialog, Modal } from "./overlay";
import { useOpenFile } from "./useOpenFile";

/* /eservice/hr/filings — which company files what, by when and who does it,
   with the receipt of the last time. A reminder and an archive: nothing is
   filed or paid from here. */

type Tab = "due" | "history" | "settings";
const LINK = "rounded text-[14px] text-[#514898] hover:underline focus-visible:outline-2 focus-visible:outline-[#C8A96A]";
const TAG = "whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12.5px]";
const NO_COMPANY = "ยังไม่ระบุบริษัท";
/** Runs a change, says how it went, and reloads. True = it worked. */
export type Run = (work: () => Promise<unknown>, done: string) => Promise<boolean>;
type Recording = { target: FilingTarget; title: string; record?: FilingRecord };

export default function FilingsPage() {
  const toast = useToast();
  const { data, error, loading, reload } = useLoad(fetchFilings);
  const [tab, setTab] = useState<Tab>("due");
  const [recording, setRecording] = useState<Recording | null>(null);

  const run: Run = async (work, done) => {
    try {
      await work();
      toast(true, done);
      return true;
    } catch (err) {
      toast(false, filingErrorText(err));
      return false;
    } finally {
      reload();
      window.dispatchEvent(new Event(BADGE_EVENT));
    }
  };

  return (
    <>
      <header className="mb-4">
        <h1 className="font-kanit text-2xl font-semibold text-[#17295E] sm:text-[28px]">ปฏิทินยื่นแบบราชการ</h1>
        <p className="text-[15px] text-[#5F6A80]">เตือนกำหนดส่งและเก็บใบเสร็จ การยื่นและจ่ายเงินทำที่เว็บของหน่วยงาน</p>
      </header>
      {error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : !data ? (
        loading ? <Spinner /> : <p className="rounded-xl bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B4E05]">ปฏิทินยื่นแบบราชการยังไม่เปิดใช้งาน (รอติดตั้งฐานข้อมูล)</p>
      ) : (
        <>
          <div className="mb-3 flex w-fit max-w-full flex-wrap gap-1 rounded-[22px] bg-white p-1 shadow-sm">
            {([["due", "ครบกำหนด"], ["history", "ประวัติการยื่น"], ["settings", "บริษัทและแบบ"]] as [Tab, string][]).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className={`rounded-full px-4 py-1.5 font-kanit text-[14px] focus-visible:outline-2 focus-visible:outline-[#C8A96A] ${tab === key ? "bg-[#17295E] text-white" : "text-[#17295E] hover:bg-[#F1F3F8]"}`}>
                {label}
              </button>
            ))}
          </div>
          {tab === "due" && <DueList data={data} onRecord={setRecording} onSettings={() => setTab("settings")} />}
          {tab === "history" && <History data={data} run={run} onRecord={setRecording} />}
          {tab === "settings" && <FilingSettings data={data} run={run} />}
        </>
      )}
      {recording && <RecordDialog recording={recording} run={run} onClose={() => setRecording(null)} />}
    </>
  );
}

function DueList({ data, onRecord, onSettings }: { data: FilingsData; onRecord: (r: Recording) => void; onSettings: () => void }) {
  const [days, setDays] = useState(30);
  const [company, setCompany] = useState("all");
  const open = useOpenFile(receiptUrl);
  const today = bangkokToday();
  const items = dueItems(data, today, days).filter((i) => company === "all" || (i.companyId ?? "") === company);
  const late = items.filter((i) => i.left < 0).length;
  const near = items.filter((i) => i.left >= 0 && i.left <= WARN_DAYS).length;
  const names = new Map(data.companies.map((c) => [c.id, c.name]));
  const people = new Map(data.people.map((p) => [p.id, p]));
  const groups = [...data.companies.map((c) => c.id), null].map((id) => ({ id, items: items.filter((i) => i.companyId === id) })).filter((g) => g.items.length > 0);
  const undated = data.people.filter((p) => !p.is_active && !p.left_on).length;
  const lastReceipt = (item: DueItem) => (item.rule ? data.records.find((r) => r.rule_id === item.rule!.id && r.status === "filed" && r.receipt_path) : undefined);

  return (
    <>
      {data.companies.length === 0 && (
        <div className={`${CARD} mb-3`}>
          <p className="text-[15px]">เริ่มจากเพิ่มบริษัทและเลือกแบบที่ต้องยื่น ระบบจะคำนวณกำหนดส่งให้</p>
          <button type="button" className={`${BTN_ACCENT} mt-3`} onClick={onSettings}>
            <Plus className="h-4 w-4" aria-hidden /> เพิ่มบริษัท
          </button>
        </div>
      )}
      {(late > 0 || near > 0) && (
        <p className={`mb-3 rounded-xl px-4 py-2.5 text-[15px] ${late > 0 ? "bg-[#FCEBEB] text-[#8A1F1F]" : "bg-[#FBF1CF] text-[#6B4E05]"}`}>
          {[late > 0 && `เลยกำหนด ${late} รายการ`, near > 0 && `ครบกำหนดใน ${WARN_DAYS} วัน ${near} รายการ`].filter(Boolean).join(" · ")}
        </p>
      )}
      <div className="mb-3 flex flex-wrap gap-2">
        <select aria-label="ช่วงเวลา" className={`${PILL} !w-auto`} value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {[30, 60, 90].map((d) => (
            <option key={d} value={d}>ครบกำหนดใน {d} วัน</option>
          ))}
        </select>
        <CompanySelect data={data} value={company} onChange={setCompany} />
      </div>
      {items.length === 0 && data.companies.length > 0 && <p className={`${CARD} text-[#5F6A80]`}>ไม่มีแบบที่ครบกำหนดในช่วงนี้</p>}
      {groups.map((g) => (
        <section key={g.id ?? "none"} className={`${CARD} mb-3`} aria-label={g.id ? names.get(g.id) : NO_COMPANY}>
          <h2 className="break-words font-kanit text-[17px] font-semibold text-[#17295E]">{g.id ? names.get(g.id) : NO_COMPANY}</h2>
          <ul className="mt-1 divide-y divide-[#EEF0F6]">
            {g.items.map((item) => {
              const owner = item.rule?.owner_id ? people.get(item.rule.owner_id) : undefined;
              const receipt = lastReceipt(item);
              const before = item.left >= 0 ? fileBefore(item.due) : null;
              return (
                <li key={item.key} className="grid gap-x-5 gap-y-2 py-3.5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_170px] lg:items-center">
                  <div className="min-w-0">
                    <p className="break-words text-[15px]"><span className="font-kanit font-medium">{item.code}</span> {item.title}</p>
                    <p className="break-words text-[13.5px] text-[#5F6A80]">
                      {[item.about, item.rule?.agency, item.rule && (owner ? `ผู้รับผิดชอบ ${owner.full_name_th}` : "ยังไม่ระบุผู้รับผิดชอบ")].filter(Boolean).join(" · ")}
                    </p>
                    {item.rule && (receipt ? (
                      <button type="button" className={`${LINK} inline-flex max-w-full items-center gap-1.5`} onClick={() => open(receipt.receipt_path!)}>
                        <FileText className="h-4 w-4 shrink-0" aria-hidden /> ใบเสร็จล่าสุด ({receipt.period && periodLabel(item.rule.frequency, receipt.period)})
                      </button>
                    ) : (
                      <p className="text-[13.5px] text-[#5F6A80]">ยังไม่มีใบเสร็จของแบบนี้</p>
                    ))}
                  </div>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[15px]">
                      {formatDate(item.due)}
                      <span className={`${TAG} ${item.left < 0 ? "bg-[#FCEBEB] text-[#8A1F1F]" : item.left <= WARN_DAYS ? "bg-[#FBF1CF] text-[#6B4E05]" : "bg-[#E8ECFB] text-[#26357F]"}`}>
                        {item.left < 0 ? `เลยกำหนด ${-item.left} วัน` : item.left === 0 ? "วันนี้" : `เหลือ ${item.left} วัน`}
                      </span>
                      {item.rule?.to_confirm && <span className={`${TAG} bg-[#EEF0F4] text-[#4B5466]`}>รอยืนยันกำหนด</span>}
                    </p>
                    {before && before >= today && <p className="text-[13.5px] text-[#6B4E05]">ตรงวันหยุด ควรยื่นภายใน {formatDate(before)}</p>}
                  </div>
                  <div className="lg:text-right">
                    {item.hire ? (
                      <Link href="/eservice/hr/onboarding/" className={LINK}>ติ๊กในเช็กลิสต์พนักงานใหม่</Link>
                    ) : (
                      <button
                        type="button"
                        className={BTN_OUTLINE}
                        aria-label={`บันทึกผล ${item.code} ${item.about}`}
                        onClick={() => onRecord({ title: `${item.code} · ${item.about}`, target: item.rule ? { ruleId: item.rule.id, period: item.period } : { employeeId: item.person!.id } })}
                      >
                        บันทึกผล
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {undated > 0 && (
        <p className="text-[13.5px] text-[#5F6A80]">
          มีพนักงานที่ปิดสถานะแต่ไม่มีวันที่ออกจากงาน {undated} คน จึงยังไม่อยู่ในรายการ สปส.6-09 <Link href="/eservice/hr/employees/" className={LINK}>เพิ่มวันที่ออกในหน้าจัดการพนักงาน</Link>
        </p>
      )}
    </>
  );
}

function CompanySelect({ data, value, onChange }: { data: FilingsData; value: string; onChange: (value: string) => void }) {
  return (
    <select aria-label="บริษัท" className={`${PILL} !w-auto max-w-full`} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="all">ทุกบริษัท</option>
      {data.companies.map((c) => (
        <option key={c.id} value={c.id}>{c.name}</option>
      ))}
      <option value="">{NO_COMPANY}</option>
    </select>
  );
}

const PAGE_SIZE = 20;

function History({ data, run, onRecord }: { data: FilingsData; run: Run; onRecord: (r: Recording) => void }) {
  const [company, setCompany] = useState("all");
  const [missing, setMissing] = useState(false);
  const [page, setPage] = useState(1);
  const [undoing, setUndoing] = useState<{ record: FilingRecord; title: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const open = useOpenFile(receiptUrl);
  const names = new Map(data.companies.map((c) => [c.id, c.name]));
  const rules = new Map(data.rules.map((r) => [r.id, r]));
  const people = new Map(data.people.map((p) => [p.id, p]));

  const all = data.records
    .map((record) => {
      const rule = record.rule_id ? rules.get(record.rule_id) : undefined;
      const person = record.employee_id ? people.get(record.employee_id) : undefined;
      const title = rule ? `${rule.form_code} · ${periodLabel(rule.frequency, record.period!)}` : `สปส.6-09 · ${person?.full_name_th ?? ""} (${person?.employee_code ?? ""})`;
      return { record, title, companyId: rule?.company_id ?? person?.company_id ?? null, late: record.filed_on !== null && record.filed_on > record.due_date, noReceipt: record.status === "filed" && !record.receipt_path };
    })
    .filter((r) => company === "all" || (r.companyId ?? "") === company);
  const rows = all.filter((r) => !missing || r.noReceipt);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const filed = all.filter((r) => r.record.status === "filed");

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <CompanySelect data={data} value={company} onChange={(v) => { setCompany(v); setPage(1); }} />
        <label className="flex items-center gap-2 text-[15px]">
          <input type="checkbox" className="accent-[#6258AE]" checked={missing} onChange={(e) => { setMissing(e.target.checked); setPage(1); }} /> เฉพาะที่ขาดใบเสร็จ
        </label>
        <p className="text-[14px] text-[#5F6A80]">
          ยื่นแล้ว {filed.length} · ยื่นช้า {filed.filter((r) => r.late).length} · ขาดใบเสร็จ {filed.filter((r) => r.noReceipt).length}
        </p>
      </div>
      <section className={`${CARD} !py-2`} aria-label="ประวัติการยื่น">
        {rows.length === 0 && <p className="py-8 text-center text-[#5F6A80]">ไม่มีรายการ</p>}
        <ul className="divide-y divide-[#EEF0F6]">
          {rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map(({ record: r, title, companyId, late, noReceipt }) => (
            <li key={r.id} className="grid gap-x-5 gap-y-2 py-3.5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_170px] lg:items-center">
              <div className="min-w-0">
                <p className="break-words font-kanit text-[15px] font-medium">{title}</p>
                <p className="break-words text-[13.5px] text-[#5F6A80]">{(companyId && names.get(companyId)) || NO_COMPANY} · กำหนด {formatDate(r.due_date)}</p>
              </div>
              <div className="min-w-0 text-[14px]">
                <p className="flex flex-wrap items-center gap-1.5">
                  {r.status === "na" ? <span className={`${TAG} bg-[#EEF0F4] text-[#4B5466]`}>ไม่ต้องยื่น</span> : <span className={`${TAG} bg-[#E3F6EA] text-[#14532D]`}>ยื่นแล้ว {formatDate(r.filed_on!)}</span>}
                  {late && <span className={`${TAG} bg-[#FCEBEB] text-[#8A1F1F]`}>ยื่นช้า</span>}
                  {noReceipt && <span className={`${TAG} bg-[#FBF1CF] text-[#6B4E05]`}>ขาดใบเสร็จ</span>}
                </p>
                {r.receipt_path && (
                  <button type="button" className={`${LINK} mt-0.5 inline-flex max-w-full items-center gap-1.5`} aria-label={`เปิดใบเสร็จ ${title}`} onClick={() => open(r.receipt_path!)}>
                    <FileText className="h-4 w-4 shrink-0" aria-hidden />
                    <span className="truncate">{r.receipt_no || r.receipt_name || "ใบเสร็จ"}</span>
                  </button>
                )}
                <p className="break-all text-[12.5px] text-[#5F6A80]">{!r.receipt_path && r.receipt_no ? `เลขที่ใบเสร็จ ${r.receipt_no} · ` : ""}บันทึกโดย {r.set_by_email}</p>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 lg:justify-end">
                <button type="button" className={LINK} aria-label={`แก้ไข ${title}`} onClick={() => onRecord({ title, record: r, target: r.rule_id ? { ruleId: r.rule_id, period: r.period! } : { employeeId: r.employee_id! } })}>{noReceipt ? "เพิ่มใบเสร็จ" : "แก้ไข"}</button>
                <button type="button" className={`${LINK} !text-[#A3271B]`} aria-label={`ยกเลิกบันทึก ${title}`} onClick={() => setUndoing({ record: r, title })}>ยกเลิกบันทึก</button>
              </div>
            </li>
          ))}
        </ul>
        <Pager current={current} pages={pages} onPage={setPage} />
      </section>
      {undoing && (
        <ConfirmDialog
          title="ยกเลิกบันทึกนี้?"
          text={`${undoing.title} จะกลับไปอยู่ในรายการที่ต้องยื่น${undoing.record.receipt_path ? " และไฟล์ใบเสร็จจะถูกลบถาวร" : ""}`}
          confirmLabel="ยกเลิกบันทึก"
          busy={busy}
          onConfirm={async () => {
            setBusy(true);
            await run(() => undoFiling(undoing.record.id), "ยกเลิกบันทึกแล้ว");
            setBusy(false);
            setUndoing(null);
          }}
          onCancel={() => setUndoing(null)}
        />
      )}
    </>
  );
}

function RecordDialog({ recording, run, onClose }: { recording: Recording; run: Run; onClose: () => void }) {
  const { record } = recording;
  const today = bangkokToday();
  const [status, setStatus] = useState<"filed" | "na">(record?.status ?? "filed");
  const [filedOn, setFiledOn] = useState(record?.filed_on ?? today);
  const [receiptNo, setReceiptNo] = useState(record?.receipt_no ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<{ date?: string; file?: string }>({});
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const pick = (next: File | undefined) => {
    if (!next) return;
    const problem = receiptProblem(next);
    setErrors((e) => ({ ...e, file: problem }));
    setFile(problem ? null : next);
  };
  const save = async () => {
    if (status === "filed" && (!filedOn || filedOn > today)) return setErrors((e) => ({ ...e, date: "กรุณาเลือกวันที่ยื่น (ไม่เกินวันนี้)" }));
    setBusy(true);
    const ok = await run(() => recordFiling(recording.target, { status, filedOn, receiptNo: status === "filed" ? receiptNo.trim() : "", file: status === "filed" ? file : null }), "บันทึกแล้ว");
    if (ok) onClose();
    else setBusy(false);
  };

  return (
    <Modal title="บันทึกผลการยื่นแบบ" onClose={() => !busy && onClose()}>
      <p className="break-words text-[15px]">{recording.title}</p>
      <div role="group" aria-label="ผลการยื่น" className="mt-3 flex w-fit rounded-full border border-[#D5DBEA] p-0.5">
        {([["filed", "ยื่นแล้ว"], ["na", "ไม่ต้องยื่น"]] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={status === key} onClick={() => setStatus(key)} className={`rounded-full px-4 py-1 text-[14px] focus-visible:outline-2 focus-visible:outline-[#C8A96A] ${status === key ? "bg-[#17295E] text-white" : "hover:bg-[#F1F3F8]"}`}>
            {label}
          </button>
        ))}
      </div>
      {status === "filed" ? (
        <div className="mt-4 space-y-4">
          <Field id="fil-date" label="วันที่ยื่น" required error={errors.date}>
            <DateField id="fil-date" label="เลือกวันที่" value={filedOn} max={today} onChange={(v) => { setFiledOn(v); setErrors((e) => ({ ...e, date: undefined })); }} invalid={Boolean(errors.date)} />
          </Field>
          <Field id="fil-no" label="เลขที่ใบเสร็จ">
            <input id="fil-no" className={PILL} maxLength={80} autoComplete="off" value={receiptNo} onChange={(e) => setReceiptNo(e.target.value)} />
          </Field>
          <Field id="fil-file" label="ไฟล์ใบเสร็จ (PDF, JPG, PNG ไม่เกิน 10 MB)" error={errors.file}>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={BTN_OUTLINE} onClick={() => input.current?.click()} disabled={busy}>{file || record?.receipt_path ? "เปลี่ยนไฟล์" : "เลือกไฟล์"}</button>
              <span className="min-w-0 break-all text-[14px] text-[#5F6A80]">{file?.name ?? record?.receipt_name ?? "ยังไม่มีไฟล์ เพิ่มทีหลังได้"}</span>
            </div>
            <input ref={input} id="fil-file" type="file" accept={ATTACHMENT_ACCEPT} className="sr-only" tabIndex={-1} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          </Field>
          <p className="rounded-xl bg-[#EEF1F8] px-4 py-2.5 text-[14px]">แนบเฉพาะใบเสร็จ ห้ามแนบรายชื่อหรือค่าจ้างรายคน</p>
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-[#FBF1CF] px-4 py-2.5 text-[14px] text-[#6B4E05]">รายการนี้จะไม่เตือนอีก{record?.receipt_path ? " และไฟล์ใบเสร็จเดิมจะถูกลบถาวร" : ""} ใช้เมื่อยืนยันแล้วว่าไม่ต้องยื่น</p>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className={BTN_OUTLINE} onClick={onClose} disabled={busy}>ปิด</button>
        <button type="button" className={BTN_ACCENT} onClick={save} disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} บันทึก
        </button>
      </div>
    </Modal>
  );
}
