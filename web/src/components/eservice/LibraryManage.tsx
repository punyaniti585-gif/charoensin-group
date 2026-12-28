"use client";

import { useRef, useState } from "react";
import { FileText, Loader2, Plus } from "lucide-react";
import { useToast } from "@/components/admin/ui";
import {
  addDocument,
  addVersion,
  deleteDraft,
  editDocument,
  LIBRARY_CATEGORIES,
  LIBRARY_CATEGORY,
  libraryErrorText,
  pdfProblem,
  publishDraft,
  retireDocument,
  versionOf,
  type LibraryCategory,
  type LibraryDocument,
  type LibraryVersion,
} from "@/lib/eservice/library";
import { bangkokToday, formatDate } from "@/lib/eservice/types";
import { BTN_ACCENT, BTN_OUTLINE, CARD, DateField, Field, PILL } from "./fields";
import { ConfirmDialog, Modal } from "./overlay";
import { useOpenFile } from "./useOpenFile";

/* The HR side of the library: drafts, versions, publishing, taking out of use. */

type Editing = { mode: "new" } | { mode: "texts" | "version"; doc: LibraryDocument };
type Action = { kind: "publish" | "delete" | "retire" | "restore"; doc: LibraryDocument };

const VERSION_LABEL: Record<LibraryVersion["status"], string> = { draft: "ฉบับร่าง", current: "ใช้อยู่", replaced: "ฉบับเก่า" };
const VERSION_TONE: Record<LibraryVersion["status"], string> = { draft: "bg-[#FBF1CF] text-[#6B4E05]", current: "bg-[#E3F6EA] text-[#14532D]", replaced: "bg-[#EEF0F4] text-[#4B5466]" };
const ORDER = { draft: 0, current: 1, replaced: 2 };
const LINK = "rounded text-[14px] text-[#514898] hover:underline focus-visible:outline-2 focus-visible:outline-[#C8A96A]";
const FILTERS = { all: "ทั้งหมด", draft: "มีฉบับร่าง", current: "ใช้อยู่", retired: "เลิกใช้" } as const;

export default function LibraryManage({ documents, onChanged }: { documents: LibraryDocument[]; onChanged: () => void }) {
  const toast = useToast();
  const [filter, setFilter] = useState<keyof typeof FILTERS>("all");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = documents.filter((d) => filter === "all" || (filter === "retired" ? d.retired_at : filter === "draft" ? versionOf(d, "draft") : !d.retired_at && versionOf(d, "current")));

  const dialog = (a: Action) => {
    const draft = versionOf(a.doc, "draft");
    const current = versionOf(a.doc, "current");
    if (a.kind === "publish") return { title: "เผยแพร่ฉบับนี้?", text: `พนักงานทุกคนจะเปิดอ่าน “${a.doc.title}” ฉบับ ${draft?.label} ได้${current ? ` แทนฉบับ ${current.label}` : ""} หลังเผยแพร่แล้วลบหรือเปลี่ยนไฟล์ไม่ได้`, label: "เผยแพร่", run: () => publishDraft(a.doc.id), done: "เผยแพร่แล้ว" };
    if (a.kind === "delete") return { title: "ลบฉบับร่างนี้?", text: `ฉบับ ${draft?.label} ของ “${a.doc.title}” และไฟล์จะถูกลบถาวร กู้คืนไม่ได้`, label: "ลบถาวร", run: () => deleteDraft(a.doc.id), done: "ลบฉบับร่างแล้ว" };
    if (a.kind === "retire") return { title: "เลิกใช้เอกสารนี้?", text: `พนักงานจะไม่เห็น “${a.doc.title}” อีก HR ยังดูย้อนหลังและนำกลับมาใช้ได้`, label: "เลิกใช้", run: () => retireDocument(a.doc.id, true), done: "เลิกใช้เอกสารแล้ว" };
    return { title: "นำกลับมาใช้?", text: `พนักงานจะเห็น “${a.doc.title}” ฉบับ ${current?.label ?? "ที่เผยแพร่"} อีกครั้ง`, label: "นำกลับมาใช้", run: () => retireDocument(a.doc.id, false), done: "นำเอกสารกลับมาใช้แล้ว" };
  };
  const box = action && dialog(action);
  const confirm = async () => {
    if (!box) return;
    setBusy(true);
    try {
      await box.run();
      toast(true, box.done);
      onChanged();
    } catch (err) {
      toast(false, libraryErrorText(err));
    } finally {
      setBusy(false);
      setAction(null);
    }
  };

  return (
    <>
      <p className="mb-3 rounded-xl bg-[#EEF1F8] px-4 py-2.5 text-[14px]">พนักงานทุกคนเปิดอ่านเอกสารที่เผยแพร่ได้ ห้ามใส่เอกสารลับหรือข้อมูลรายบุคคล</p>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <select aria-label="สถานะเอกสาร" className={`${PILL} !w-auto`} value={filter} onChange={(e) => setFilter(e.target.value as keyof typeof FILTERS)}>
          {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((f) => (
            <option key={f} value={f}>{FILTERS[f]}</option>
          ))}
        </select>
        <button type="button" className={BTN_ACCENT} onClick={() => setEditing({ mode: "new" })}>
          <Plus className="h-4 w-4" aria-hidden /> เพิ่มเอกสาร
        </button>
      </div>
      {rows.length === 0 && <p className={`${CARD} text-[#5F6A80]`}>{documents.length === 0 ? "ยังไม่มีเอกสาร กด “เพิ่มเอกสาร” เพื่อเริ่ม" : "ไม่มีเอกสารในสถานะนี้"}</p>}
      <ul className="space-y-3">
        {rows.map((d) => (
          <DocumentCard key={d.id} doc={d} onEdit={(mode) => setEditing({ mode, doc: d })} onAction={(kind) => setAction({ kind, doc: d })} />
        ))}
      </ul>
      {editing && (
        <DocumentForm
          editing={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            onChanged();
          }}
        />
      )}
      {box && <ConfirmDialog title={box.title} text={box.text} confirmLabel={box.label} busy={busy} onConfirm={confirm} onCancel={() => setAction(null)} />}
    </>
  );
}

function DocumentCard({ doc, onEdit, onAction }: { doc: LibraryDocument; onEdit: (mode: "texts" | "version") => void; onAction: (kind: Action["kind"]) => void }) {
  const open = useOpenFile();
  const draft = versionOf(doc, "draft");
  const current = versionOf(doc, "current");
  // The database refuses it too: the version in force would disappear before its time
  const early = Boolean(draft && current && draft.effective_date > bangkokToday());
  const versions = [...doc.versions].sort((a, b) => ORDER[a.status] - ORDER[b.status] || (b.published_at ?? "").localeCompare(a.published_at ?? ""));
  return (
    <li className={CARD}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13px] text-[#514898]">{LIBRARY_CATEGORY[doc.category]}</p>
          <h2 className="break-words font-kanit text-[17px] font-medium">{doc.title}</h2>
        </div>
        {doc.retired_at && <span className="rounded-full bg-[#FCEBEB] px-3 py-0.5 text-[13px] text-[#8A1F1F]">เลิกใช้แล้ว</span>}
      </div>
      {doc.summary && <p className="mt-1 whitespace-pre-line break-words text-[14.5px] text-[#172033]/80">{doc.summary}</p>}
      <ul className="mt-3 divide-y divide-[#EEF0F6] rounded-xl border border-[#E8ECF4]">
        {versions.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-[14px]">
            <span className={`rounded-full px-2.5 py-0.5 text-[12.5px] ${VERSION_TONE[v.status]}`}>{doc.retired_at && v.status === "current" ? "ฉบับล่าสุด" : VERSION_LABEL[v.status]}</span>
            <span>ฉบับ {v.label}</span>
            <span className="text-[#5F6A80]">มีผล {formatDate(v.effective_date)}</span>
            <button type="button" className={`${LINK} inline-flex min-w-0 max-w-full items-center gap-1.5 sm:ml-auto`} aria-label={`เปิดไฟล์ฉบับ ${v.label} ของ ${doc.title}`} onClick={() => open(v.file_path)}>
              <FileText className="h-4 w-4 shrink-0" aria-hidden />
              <span className="max-w-[240px] truncate">{v.file_name}</span>
            </button>
          </li>
        ))}
      </ul>
      {early && !doc.retired_at && <p className="mt-2 text-[13.5px] text-[#6B4E05]">เผยแพร่ฉบับ {draft!.label} ได้ตั้งแต่ {formatDate(draft!.effective_date)} ระหว่างนี้ฉบับ {current!.label} ยังใช้อยู่</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        {draft && !doc.retired_at && (
          <button type="button" className={BTN_ACCENT} disabled={early} onClick={() => onAction("publish")}>
            เผยแพร่ฉบับ {draft.label}
          </button>
        )}
        {!draft && !doc.retired_at && <button type="button" className={BTN_OUTLINE} onClick={() => onEdit("version")}>เพิ่มฉบับใหม่</button>}
        <button type="button" className={LINK} onClick={() => onEdit("texts")}>แก้ไขข้อมูล</button>
        {current && (doc.retired_at ? <button type="button" className={LINK} onClick={() => onAction("restore")}>นำกลับมาใช้</button> : <button type="button" className={LINK} onClick={() => onAction("retire")}>เลิกใช้</button>)}
        {draft && <button type="button" className={`${LINK} !text-[#A3271B]`} onClick={() => onAction("delete")}>ลบฉบับร่าง</button>}
      </div>
    </li>
  );
}

function DocumentForm({ editing, onClose, onSaved }: { editing: Editing; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const doc = editing.mode === "new" ? null : editing.doc;
  const withTexts = editing.mode !== "version";
  const withFile = editing.mode !== "texts";
  const [title, setTitle] = useState(doc?.title ?? "");
  const [category, setCategory] = useState<LibraryCategory | "">(doc?.category ?? "");
  const [summary, setSummary] = useState(doc?.summary ?? "");
  const [keywords, setKeywords] = useState(doc?.keywords ?? "");
  const [label, setLabel] = useState(editing.mode === "new" ? "1.0" : "");
  const [date, setDate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const pick = async (next: File | undefined) => {
    if (!next) return;
    const problem = await pdfProblem(next);
    setErrors((e) => ({ ...e, file: problem }));
    setFile(problem ? null : next);
  };
  const save = async () => {
    const found: Record<string, string> = {};
    if (withTexts && !title.trim()) found.title = "กรุณากรอกชื่อเอกสาร";
    if (withTexts && !category) found.category = "กรุณาเลือกหมวด";
    if (withFile && !label.trim()) found.label = "กรุณากรอกเลขฉบับ";
    if (withFile && doc?.versions.some((v) => v.label === label.trim())) found.label = "เลขฉบับนี้ใช้ไปแล้ว";
    if (withFile && !date) found.date = "กรุณาเลือกวันที่มีผล";
    if (withFile && !file) found.file = errors.file || "กรุณาเลือกไฟล์ PDF";
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      const texts = { title: title.trim(), category: category as LibraryCategory, summary: summary.trim(), keywords: keywords.trim() };
      if (editing.mode === "new") await addDocument(texts, { label: label.trim(), effectiveDate: date, file: file! });
      else if (editing.mode === "version") await addVersion(editing.doc.id, { label: label.trim(), effectiveDate: date, file: file! });
      else await editDocument(editing.doc.id, texts);
      toast(true, withFile ? "บันทึกเป็นฉบับร่างแล้ว ตรวจไฟล์แล้วกดเผยแพร่" : "บันทึกแล้ว");
      onSaved();
    } catch (err) {
      toast(false, libraryErrorText(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={editing.mode === "new" ? "เพิ่มเอกสาร" : editing.mode === "version" ? "เพิ่มฉบับใหม่" : "แก้ไขข้อมูลเอกสาร"} wide onClose={() => !busy && onClose()}>
      <div className="space-y-4">
        {withTexts ? (
          <>
            <Field id="lib-title" label="ชื่อเอกสาร" required error={errors.title}>
              <input id="lib-title" className={PILL} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field id="lib-category" label="หมวด" required error={errors.category}>
              <select id="lib-category" className={PILL} value={category} onChange={(e) => setCategory(e.target.value as LibraryCategory)}>
                <option value="">เลือกหมวด</option>
                {LIBRARY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{LIBRARY_CATEGORY[c]}</option>
                ))}
              </select>
            </Field>
            <Field id="lib-summary" label="สรุปสั้น (พนักงานเห็น)">
              <textarea id="lib-summary" className={`${PILL} !rounded-2xl`} rows={3} maxLength={600} value={summary} onChange={(e) => setSummary(e.target.value)} />
            </Field>
            <Field id="lib-keywords" label="คำค้น (คั่นด้วยเว้นวรรค)">
              <input id="lib-keywords" className={PILL} maxLength={300} placeholder="เช่น ลาพักร้อน วันหยุด ใบรับรองแพทย์" value={keywords} onChange={(e) => setKeywords(e.target.value)} />
            </Field>
          </>
        ) : (
          <p className="text-[15px]">{doc?.title}</p>
        )}
        {withFile && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="lib-label" label="เลขฉบับ" required error={errors.label}>
                <input id="lib-label" className={PILL} maxLength={20} placeholder="เช่น 1.0 หรือ 2/2569" value={label} onChange={(e) => setLabel(e.target.value)} />
              </Field>
              <Field id="lib-date" label="วันที่มีผล" required error={errors.date}>
                <DateField id="lib-date" label="เลือกวันที่" value={date} onChange={setDate} invalid={Boolean(errors.date)} />
              </Field>
            </div>
            <Field id="lib-file" label="ไฟล์ PDF (ไม่เกิน 20 MB)" required error={errors.file}>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className={BTN_OUTLINE} onClick={() => input.current?.click()} disabled={busy}>
                  {file ? "เปลี่ยนไฟล์" : "เลือกไฟล์"}
                </button>
                <span className="min-w-0 break-all text-[14px] text-[#5F6A80]">{file ? file.name : "ยังไม่ได้เลือกไฟล์"}</span>
              </div>
              <input ref={input} id="lib-file" type="file" accept="application/pdf" className="sr-only" tabIndex={-1} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
            </Field>
          </>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button type="button" className={BTN_OUTLINE} onClick={onClose} disabled={busy}>ปิด</button>
          <button type="button" className={BTN_ACCENT} onClick={save} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {withFile ? "บันทึกฉบับร่าง" : "บันทึก"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
