"use client";

import { useCallback, useRef, useState, type DragEvent, type ReactNode } from "react";
import { Download, Upload } from "lucide-react";
import { ErrorNote, Spinner, useLoad, useToast } from "@/components/admin/ui";
import { downloadCsv } from "@/lib/admin/csv";
import { REASON_LABEL, fetchImportEnabled, fetchImportLogs, importErrorText, runImport, type ImportLog, type ImportResult } from "@/lib/eservice/importApi";
import { MAX_ENTRIES, buildEntries, guessMapping, mappingReady, readScanFile, toPayload, type DateOrder, type Entry, type Mapping, type Table } from "@/lib/eservice/scanFile";
import { MATCH_LABEL, scanMatcher, type MatchBy } from "@/lib/eservice/scanMatch";
import { fetchStaff, type StaffData } from "@/lib/eservice/staff";
import { bangkokToday, formatDate, formatTime } from "@/lib/eservice/types";
import { addDays } from "./BookingMonth";
import { useEservice } from "./EserviceShell";
import { BTN_ACCENT, BTN_OUTLINE, CARD, Field, PILL } from "./fields";
import { ConfirmDialog, Panel } from "./overlay";

/* /eservice/hr/import — upload, match columns, check, confirm, and the history.
   HR and admin only. Until the switch of migration 024 is on, confirming is a
   trial: it is recorded in the history and nothing is written to the clock. */

const STEPS = ["อัปโหลดไฟล์", "จับคู่คอลัมน์", "ตรวจสอบข้อมูล", "เสร็จสิ้น"];
const PREVIEW = 20;
type Level = "ok" | "warn" | "bad";
const TONE: Record<Level, string> = { ok: "bg-[#E3F6EA] text-[#14532D]", warn: "bg-[#FBF1CF] text-[#6B4E05]", bad: "bg-[#FCEBEB] text-[#8A1F1F]" };

interface Checked extends Entry {
  /** Who the code stands for, for HR to look over */
  person: string;
  level: Level;
  messages: string[];
}

export default function ImportPage() {
  const { employee } = useEservice();
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [fileName, setFileName] = useState("");
  const [table, setTable] = useState<Table | null>(null);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [by, setBy] = useState<MatchBy>("scan");
  const [companyId, setCompanyId] = useState("");
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const staff = useLoad(fetchStaff);
  const logs = useLoad(useCallback(() => fetchImportLogs(), []));
  const enabled = useLoad(useCallback(() => fetchImportEnabled(), []));
  const off = !logs.loading && !logs.error && logs.data === null;
  const live = !off && enabled.data === true;

  // The same checks the database makes, shown before anything is sent
  const entries: Checked[] = [];
  if (step >= 3 && table && mapping) {
    const today = bangkokToday();
    const match = scanMatcher(staff.data?.staff ?? [], by, companyId);
    for (const e of buildEntries(table, mapping)) {
      const bad: string[] = [];
      const warn: string[] = [];
      const { person, problem } = match(e.code);
      if (!e.date) bad.push(...e.notes);
      else {
        if (problem) bad.push(problem);
        else if (person && person.id === employee?.id) bad.push("แถวของคุณเอง ระบบจะข้าม (ให้ HR อีกคนนำเข้า)");
        if (e.date > today || e.date < addDays(today, -400)) bad.push("วันที่อยู่นอกช่วงที่นำเข้าได้");
        if (!e.in) bad.push("ไม่มีเวลาเข้า");
        warn.push(...e.notes);
      }
      entries.push({ ...e, person: person?.full_name_th ?? "", level: bad.length ? "bad" : warn.length ? "warn" : "ok", messages: bad.length ? bad : warn });
    }
    // Problems first, so they are seen within the preview
    entries.sort((a, b) => ({ bad: 0, warn: 1, ok: 2 })[a.level] - ({ bad: 0, warn: 1, ok: 2 })[b.level] || a.line - b.line);
  }
  const count = (level: Level) => entries.filter((e) => e.level === level).length;
  const usable = count("ok") + count("warn");
  const shown = (onlyProblems ? entries.filter((e) => e.level !== "ok") : entries).slice(0, PREVIEW);

  const reset = () => {
    setStep(1);
    setTable(null);
    setMapping(null);
    setResult(null);
    setOnlyProblems(false);
  };

  const open = async (file: File) => {
    setBusy(true);
    try {
      const next = await readScanFile(file);
      setTable(next);
      setMapping(guessMapping(next));
      setFileName(file.name);
      setStep(2);
    } catch (err) {
      toast(false, err instanceof Error ? err.message : "อ่านไฟล์ไม่ได้");
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    setBusy(true);
    try {
      setResult(await runImport(fileName, toPayload(entries), !live, by, companyId));
      setStep(4);
      logs.reload();
    } catch (err) {
      toast(false, importErrorText(err));
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  const template = () =>
    downloadCsv("attendance-scan-template", ["scan_code", "date", "time", "type"], [
      ["330388", "2026-12-01", "08:55", "in"],
      ["330388", "2026-12-01", "17:40", "out"],
    ]);

  return (
    <>
      <h1 className="mb-4 font-kanit text-2xl font-semibold text-[#17295E] sm:text-[28px]">นำเข้าเวลาสแกนบัตร</h1>
      {off ? (
        <p className="mb-3 rounded-xl bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B4E05]">ระบบนำเข้ายังไม่เปิดใช้งาน — ลองอ่านไฟล์และตรวจข้อมูลได้ แต่ยังยืนยันไม่ได้ (รอติดตั้งฐานข้อมูล)</p>
      ) : (
        enabled.data === false && <p className="mb-3 rounded-xl bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B4E05]">โหมดทดลอง: ระบบตรวจไฟล์และเก็บประวัติ แต่ยังไม่เขียนลงบันทึกเวลาจริง จนกว่าจะเปิดใช้หลังทดสอบกับไฟล์จากเครื่องสแกน</p>
      )}
      {staff.error && <div className="mb-3"><ErrorNote message={`โหลดรายชื่อพนักงานไม่สำเร็จ — ${staff.error}`} onRetry={staff.reload} /></div>}
      {enabled.error && <div className="mb-3"><ErrorNote message={enabled.error} onRetry={enabled.reload} /></div>}

      <ol className="mb-3 flex flex-wrap gap-1.5">
        {STEPS.map((name, i) => (
          <li key={name} aria-current={i + 1 === step ? "step" : undefined} className={`rounded-full px-3.5 py-1.5 text-[14px] ${i + 1 === step ? "bg-[#17295E] text-white" : i + 1 < step ? "bg-[#DFF7F4] text-[#0B6F66]" : "bg-white text-[#5F6A80]"}`}>
            {i + 1}. {name}
          </li>
        ))}
      </ol>

      <section className={CARD}>
        {step === 1 && <Upload1 busy={busy} onFile={open} onTemplate={template} />}

        {step === 2 && table && mapping && (
          <>
            <p className="mb-4 break-words text-[15px]">
              ไฟล์ <b>{fileName}</b> · พบ {table.headers.length} คอลัมน์ · {table.rows.length.toLocaleString()} แถว
            </p>
            <MatchForm by={by} onBy={setBy} companies={staff.data?.companies ?? []} companyId={companyId} onCompany={setCompanyId} />
            <MappingForm table={table} mapping={mapping} codeLabel={MATCH_LABEL[by]} onChange={setMapping} />
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" className={BTN_OUTLINE} onClick={reset}>ย้อนกลับ</button>
              <button type="button" className={BTN_ACCENT} disabled={!mappingReady(mapping)} onClick={() => setStep(3)}>ตรวจสอบข้อมูล</button>
            </div>
          </>
        )}

        {step === 3 && (staff.loading ? <Spinner /> : (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2 text-[13.5px]">
              <span className={`rounded-full px-3 py-0.5 ${TONE.ok}`}>พร้อมนำเข้า {count("ok")}</span>
              <span className={`rounded-full px-3 py-0.5 ${TONE.warn}`}>ต้องดู {count("warn")}</span>
              <span className={`rounded-full px-3 py-0.5 ${TONE.bad}`}>มีปัญหา {count("bad")}</span>
              <label className="ml-auto flex cursor-pointer items-center gap-1.5">
                <input type="checkbox" className="h-4 w-4 accent-[#6258AE]" checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)} />
                แสดงเฉพาะที่ต้องดู
              </label>
            </div>
            <Grid head={["แถวในไฟล์", "รหัส", "พนักงาน", "วันที่", "เข้า", "ออก", "ผลตรวจ"]}>
              {shown.map((e) => (
                <tr key={e.key} className="border-b border-[#EEF0F6]">
                  <td className="px-3 py-2">{e.line}</td>
                  <td className="whitespace-nowrap px-3 py-2">{e.code || "–"}</td>
                  <td className="whitespace-nowrap px-3 py-2">{e.person || "–"}</td>
                  <td className="whitespace-nowrap px-3 py-2">{e.date ? formatDate(e.date) : e.raw || "–"}</td>
                  <td className="px-3 py-2">{e.in ?? "–"}</td>
                  <td className="px-3 py-2">{e.out ?? "–"}</td>
                  <td className="px-3 py-2">
                    <span className={`inline-block rounded-full px-2.5 text-[12.5px] ${TONE[e.level]}`}>{e.messages.join(" · ") || "พร้อมนำเข้า"}</span>
                  </td>
                </tr>
              ))}
            </Grid>
            <p className="mt-2 text-[13px] text-[#5F6A80]">
              จับคู่ด้วย{MATCH_LABEL[by]}{companyId && ` ของ ${staff.data?.companies?.find((c) => c.id === companyId)?.name ?? ""}`} โปรดตรวจว่าชื่อตรงกับรหัส · หนึ่งรายการ = หนึ่งคนต่อหนึ่งวัน · ทั้งหมด {entries.length.toLocaleString()} รายการ แสดง {shown.length} · รายการที่มีปัญหาจะไม่ถูกนำเข้า · เวลาที่บันทึกไว้แล้วจะไม่ถูกเขียนทับ
            </p>
            {entries.length > MAX_ENTRIES && <p className="mt-2 text-[14px] text-[#A3271B]" role="alert">เกิน {MAX_ENTRIES.toLocaleString()} รายการต่อครั้ง กรุณาแบ่งไฟล์</p>}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" className={BTN_OUTLINE} onClick={() => setStep(2)}>ย้อนกลับ</button>
              <button type="button" className={BTN_ACCENT} disabled={off || busy || staff.data === null || enabled.data === null || usable === 0 || entries.length > MAX_ENTRIES} onClick={() => setConfirming(true)}>
                ยืนยันนำเข้าข้อมูล{live ? "" : " (ทดลอง)"}
              </button>
            </div>
          </>
        ))}

        {step === 4 && result && (
          <div className="py-4 text-center">
            <h2 className="font-kanit text-xl font-semibold">{result.dry_run ? "ทดลองนำเข้าเสร็จแล้ว" : "นำเข้าข้อมูลเสร็จแล้ว"}</h2>
            <p className="mt-2">
              {result.dry_run ? "ตรวจผ่าน" : "สำเร็จ"} {result.ok.toLocaleString()} · ข้าม {result.skipped.toLocaleString()} · ผิดพลาด {result.errors.toLocaleString()}
            </p>
            {result.dry_run && <p className="mt-1 text-[14px] text-[#5F6A80]">ยังไม่มีการเขียนลงบันทึกเวลาจริง</p>}
            <button type="button" className={`${BTN_ACCENT} mt-4`} onClick={reset}>นำเข้าไฟล์อื่น</button>
          </div>
        )}
      </section>

      <History state={logs} />

      {confirming && (
        <ConfirmDialog
          title={live ? "นำเข้าลงบันทึกเวลาจริง?" : "ทดลองนำเข้า?"}
          text={`${fileName} · จับคู่ด้วย${MATCH_LABEL[by]} · ใช้ได้ ${usable.toLocaleString()} รายการ${count("bad") ? ` (ไม่นำเข้า ${count("bad")})` : ""}`}
          confirmLabel="ยืนยัน"
          busy={busy}
          onConfirm={send}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}

function Upload1({ busy, onFile, onTemplate }: { busy: boolean; onFile: (file: File) => void; onTemplate: () => void }) {
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && !busy) onFile(file);
  };
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
      className={`rounded-2xl border-2 border-dashed px-4 py-8 text-center ${dragging ? "border-[#6258AE] bg-[#F1EFFB]" : "border-[#C9D0E0]"}`}
    >
      <Upload className="mx-auto h-9 w-9 text-[#8F98AB]" aria-hidden />
      <p className="mt-2 font-kanit text-[17px]">ลากไฟล์ .csv หรือ .xlsx มาวางที่นี่</p>
      <p className="text-[13.5px] text-[#5F6A80]">ไม่เกิน 5 MB · แถวแรกต้องเป็นหัวตาราง · ไฟล์ถูกอ่านในเครื่องของคุณ ไม่ได้อัปโหลดเก็บไว้</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button type="button" className={BTN_ACCENT} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? "กำลังอ่านไฟล์…" : "เลือกไฟล์"}
        </button>
        <button type="button" className={BTN_OUTLINE} onClick={onTemplate}>
          <Download className="h-4 w-4" aria-hidden /> ดาวน์โหลดไฟล์ตัวอย่าง (CSV Template)
        </button>
      </div>
      <input ref={input} type="file" accept=".csv,.xlsx" aria-label="เลือกไฟล์สแกนบัตร" className="sr-only" tabIndex={-1} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) onFile(file); }} />
    </div>
  );
}

function MatchForm({ by, onBy, companies, companyId, onCompany }: { by: MatchBy; onBy: (by: MatchBy) => void; companies: NonNullable<StaffData["companies"]>; companyId: string; onCompany: (id: string) => void }) {
  return (
    <div className="mb-4 grid gap-3 rounded-2xl bg-[#F6F5FC] p-4 sm:grid-cols-2 sm:gap-x-5">
      <div>
        <Field id="match-by" label="รหัสในไฟล์คือ">
          <select id="match-by" className={PILL} value={by} onChange={(e) => onBy(e.target.value as MatchBy)}>
            {(Object.keys(MATCH_LABEL) as MatchBy[]).map((key) => (
              <option key={key} value={key}>{MATCH_LABEL[key]}</option>
            ))}
          </select>
        </Field>
        <p className="mt-1 text-[13px] text-[#5F6A80]">{by === "scan" ? "คนที่ไม่ได้กรอกรหัสสแกนนิ้ว ระบบใช้รหัสพนักงานแทน" : "ไม่ใช้รหัสสแกนนิ้วในการจับคู่"}</p>
      </div>
      {companies.length > 0 && (
        <div>
          <Field id="match-company" label="ไฟล์ของบริษัท">
            <select id="match-company" className={PILL} value={companyId} onChange={(e) => onCompany(e.target.value)}>
              <option value="">ทุกบริษัท</option>
              {companies.filter((c) => c.is_active || c.id === companyId).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <p className="mt-1 text-[13px] text-[#5F6A80]">เลือกเมื่อหลายบริษัทใช้เลขซ้ำกัน จะจับคู่เฉพาะคนที่ระบุบริษัทนี้ไว้</p>
        </div>
      )}
    </div>
  );
}

function MappingForm({ table, mapping, codeLabel, onChange }: { table: Table; mapping: Mapping; codeLabel: string; onChange: (m: Mapping) => void }) {
  const column = (id: string, label: string, key: "code" | "date" | "time" | "stamp" | "type", required?: boolean) => (
    <Field id={id} label={label} required={required}>
      <select id={id} className={PILL} value={mapping[key]} onChange={(e) => onChange({ ...mapping, [key]: Number(e.target.value) })}>
        <option value={-1}>— ไม่ใช้ —</option>
        {table.headers.map((h, i) => (
          <option key={i} value={i}>
            {h} {table.rows[0]?.[i] ? `(เช่น ${table.rows[0][i].slice(0, 24)})` : ""}
          </option>
        ))}
      </select>
    </Field>
  );
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-x-5">
        {column("map-code", `คอลัมน์${codeLabel}`, "code", true)}
        <Field id="map-mode" label="รูปแบบวันเวลา">
          <select id="map-mode" className={PILL} value={mapping.mode} onChange={(e) => onChange({ ...mapping, mode: e.target.value as Mapping["mode"] })}>
            <option value="split">แยกคอลัมน์ วันที่ + เวลา</option>
            <option value="combined">รวมในคอลัมน์เดียว (timestamp)</option>
          </select>
        </Field>
        {mapping.mode === "split" ? (
          <>
            {column("map-date", "วันที่", "date", true)}
            {column("map-time", "เวลา", "time", true)}
          </>
        ) : (
          column("map-stamp", "วันเวลา", "stamp", true)
        )}
        {column("map-type", "ประเภทการสแกน (เข้า/ออก)", "type")}
        <Field id="map-order" label="รูปแบบวันที่ในไฟล์">
          <select id="map-order" className={PILL} value={mapping.order} onChange={(e) => onChange({ ...mapping, order: e.target.value as DateOrder })}>
            <option value="dmy-be">วัน/เดือน/ปี (พ.ศ.)</option>
            <option value="dmy-ce">วัน/เดือน/ปี (ค.ศ.)</option>
            <option value="ymd">ปี-เดือน-วัน</option>
          </select>
        </Field>
      </div>
      <p className="mt-3 text-[13px] text-[#5F6A80]">ถ้าไม่เลือกประเภทการสแกน เวลาแรกของวันเป็นเวลาเข้า และเวลาสุดท้ายเป็นเวลาออก</p>
    </>
  );
}

function Grid({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] text-left text-[14px]">
        <thead>
          <tr className="bg-[#6258AE] text-white">
            {head.map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap px-3 py-2.5 font-kanit font-medium first:rounded-l-lg last:rounded-r-lg">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function History({ state }: { state: { data: ImportLog[] | null; error: string | null; loading: boolean; reload: () => void } }) {
  const [detail, setDetail] = useState<ImportLog | null>(null);
  const close = useCallback(() => setDetail(null), []);
  const rows = state.data ?? [];
  return (
    <section className={`${CARD} mt-4`} aria-labelledby="history-title">
      <h2 id="history-title" className="mb-3 font-kanit text-[17px] font-semibold">ประวัติการนำเข้า</h2>
      {state.error ? <ErrorNote message={state.error} onRetry={state.reload} /> : state.loading ? <Spinner /> : rows.length === 0 ? (
        <p className="text-[#5F6A80]">ยังไม่มีประวัติการนำเข้า</p>
      ) : (
        <Grid head={["วันเวลา", "ชื่อไฟล์", "แบบ", "สำเร็จ", "ข้าม", "ผิดพลาด", "ผู้นำเข้า"]}>
          {rows.map((log) => (
            <tr key={log.id} className="border-b border-[#EEF0F6]">
              <td className="whitespace-nowrap px-3 py-2.5">{formatDate(log.created_at.slice(0, 10))} {formatTime(log.created_at)}</td>
              <td className="px-3 py-2.5">
                <button type="button" className="break-all text-left text-[#4C4396] underline focus-visible:outline-2 focus-visible:outline-[#C8A96A]" onClick={() => setDetail(log)}>{log.file_name}</button>
              </td>
              <td className="px-3 py-2.5"><span className={`whitespace-nowrap rounded-full px-2.5 text-[12.5px] ${log.dry_run ? TONE.warn : TONE.ok}`}>{log.dry_run ? "ทดลอง" : "จริง"}</span></td>
              <td className="px-3 py-2.5">{log.ok_rows.toLocaleString()}</td>
              <td className="px-3 py-2.5">{log.skipped_rows.toLocaleString()}</td>
              <td className="px-3 py-2.5">{log.error_rows.toLocaleString()}</td>
              <td className="px-3 py-2.5">{log.imported_by_email}</td>
            </tr>
          ))}
        </Grid>
      )}
      {detail && (
        <Panel title={detail.file_name} onClose={close}>
          {detail.matched_by && <p className="mb-2 text-[14px] text-[#5F6A80]">จับคู่ด้วย{MATCH_LABEL[detail.matched_by]}{detail.company_name && ` ของ ${detail.company_name}`}</p>}
          {detail.problems.length === 0 ? <p className="text-[#5F6A80]">ไม่มีรายการที่ข้ามหรือผิดพลาด</p> : (
            <ul className="divide-y divide-[#EEF0F6] text-[14px]">
              {detail.problems.map((p, i) => (
                <li key={i} className="break-words py-1.5">
                  <b>{p.code || "–"}</b> {p.date && /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? formatDate(p.date) : (p.date ?? "")} · {REASON_LABEL[p.reason] ?? p.reason}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </section>
  );
}
