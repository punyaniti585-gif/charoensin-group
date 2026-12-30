"use client";

import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { dueDate, saveCompany, saveRule, STANDARD_FORMS, type Company, type FilingRule, type FilingsData, type RuleForm } from "@/lib/eservice/filings";
import { bangkokToday, formatDate } from "@/lib/eservice/types";
import { BTN_ACCENT, BTN_OUTLINE, CARD, Field, PILL } from "./fields";
import type { Run } from "./FilingsPage";
import { Modal } from "./overlay";

/* "บริษัทและแบบ": the companies, the forms each one files, and who does it */

const LINK = "rounded text-[14px] text-[#514898] hover:underline focus-visible:outline-2 focus-visible:outline-[#C8A96A]";
const TAG = "whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12.5px]";
const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1).toLocaleDateString("th-TH", { month: "long" }));
const schedule = (r: Pick<FilingRule, "frequency" | "due_month" | "due_day">) => (r.frequency === "yearly" ? `ทุกปี ภายใน ${r.due_day} ${MONTHS[(r.due_month ?? 1) - 1]}` : `ทุกเดือน ภายในวันที่ ${r.due_day} ของเดือนถัดไป`);

export default function FilingSettings({ data, run }: { data: FilingsData; run: Run }) {
  const [company, setCompany] = useState<{ company: Company | null } | null>(null);
  const [rule, setRule] = useState<{ companyId: string; rule: FilingRule | null } | null>(null);
  const people = new Map(data.people.map((p) => [p.id, p]));
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-[220px] flex-1 text-[14px] text-[#5F6A80]">กำหนดส่งตั้งต้นต้องให้ HR ยืนยันกับหน่วยงานก่อนใช้จริง โดยเฉพาะกองทุนสงเคราะห์ลูกจ้าง</p>
        <button type="button" className={BTN_ACCENT} onClick={() => setCompany({ company: null })}>
          <Plus className="h-4 w-4" aria-hidden /> เพิ่มบริษัท
        </button>
      </div>
      {data.companies.length === 0 && <p className={`${CARD} text-[#5F6A80]`}>ยังไม่มีบริษัท</p>}
      {data.companies.map((c) => {
        const rules = data.rules.filter((r) => r.company_id === c.id);
        return (
          <section key={c.id} className={`${CARD} mb-3`} aria-label={c.name}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <h2 className="min-w-0 break-words font-kanit text-[17px] font-semibold text-[#17295E]">{c.name}</h2>
              {!c.is_active && <span className={`${TAG} bg-[#EEF0F4] text-[#4B5466]`}>ปิดใช้</span>}
              <button type="button" className={`${LINK} ml-auto`} aria-label={`แก้ไขบริษัท ${c.name}`} onClick={() => setCompany({ company: c })}>แก้ไขบริษัท</button>
            </div>
            <ul className="mt-1 divide-y divide-[#EEF0F6]">
              {rules.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                  <div className="min-w-[220px] flex-1">
                    <p className="break-words text-[15px]"><span className="font-kanit font-medium">{r.form_code}</span> {r.title}</p>
                    <p className="break-words text-[13.5px] text-[#5F6A80]">
                      {schedule(r)} · {r.owner_id && people.has(r.owner_id) ? `ผู้รับผิดชอบ ${people.get(r.owner_id)!.full_name_th}` : "ยังไม่ระบุผู้รับผิดชอบ"}
                    </p>
                  </div>
                  {!r.is_active ? <span className={`${TAG} bg-[#EEF0F4] text-[#4B5466]`}>ปิดใช้</span> : r.to_confirm && <span className={`${TAG} bg-[#FBF1CF] text-[#6B4E05]`}>รอยืนยันกำหนด</span>}
                  <button type="button" className={LINK} aria-label={`แก้ไข ${r.form_code} ของ ${c.name}`} onClick={() => setRule({ companyId: c.id, rule: r })}>แก้ไข</button>
                </li>
              ))}
            </ul>
            <button type="button" className={`${BTN_OUTLINE} mt-3`} onClick={() => setRule({ companyId: c.id, rule: null })}>เพิ่มแบบ</button>
          </section>
        );
      })}
      {company && <CompanyForm company={company.company} run={run} onClose={() => setCompany(null)} />}
      {rule && <RuleDialog companyId={rule.companyId} rule={rule.rule} data={data} run={run} onClose={() => setRule(null)} />}
    </>
  );
}

function CompanyForm({ company, run, onClose }: { company: Company | null; run: Run; onClose: () => void }) {
  const [name, setName] = useState(company?.name ?? "");
  const [active, setActive] = useState(company?.is_active ?? true);
  const [forms, setForms] = useState<string[]>(STANDARD_FORMS.map((f) => f.key));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!name.trim()) return setError("กรุณากรอกชื่อบริษัท");
    setBusy(true);
    if (await run(() => saveCompany(company?.id ?? null, name.trim(), active, forms), company ? "บันทึกแล้ว" : "เพิ่มบริษัทแล้ว")) onClose();
    else setBusy(false);
  };
  return (
    <Modal title={company ? "แก้ไขบริษัท" : "เพิ่มบริษัท"} onClose={() => !busy && onClose()}>
      <div className="space-y-4">
        <Field id="com-name" label="ชื่อบริษัท (ตามที่จดทะเบียน)" required error={error}>
          <input id="com-name" className={PILL} maxLength={160} autoComplete="off" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} />
        </Field>
        {company ? (
          <label className="flex items-center gap-2 text-[15px]">
            <input type="checkbox" className="accent-[#6258AE]" checked={active} onChange={(e) => setActive(e.target.checked)} /> ใช้งาน (เอาออก = ไม่เตือนแบบของบริษัทนี้)
          </label>
        ) : (
          <fieldset>
            <legend className="mb-1 text-[15px]">แบบที่ต้องยื่น (แก้ไขทีหลังได้)</legend>
            {STANDARD_FORMS.map((f) => (
              <label key={f.key} className="flex items-center gap-2 py-1 text-[15px]">
                <input type="checkbox" className="accent-[#6258AE]" checked={forms.includes(f.key)} onChange={(e) => setForms((list) => (e.target.checked ? [...list, f.key] : list.filter((k) => k !== f.key)))} /> {f.label}
              </label>
            ))}
          </fieldset>
        )}
        <Buttons busy={busy} onClose={onClose} onSave={save} />
      </div>
    </Modal>
  );
}

function RuleDialog({ companyId, rule, data, run, onClose }: { companyId: string; rule: FilingRule | null; data: FilingsData; run: Run; onClose: () => void }) {
  const today = bangkokToday();
  const thisYear = Number(today.slice(0, 4));
  const [form, setForm] = useState<RuleForm>({
    code: rule?.form_code ?? "",
    title: rule?.title ?? "",
    agency: rule?.agency ?? "",
    frequency: rule?.frequency ?? "monthly",
    dueMonth: rule?.due_month ?? 1,
    dueDay: rule?.due_day ?? 15,
    startsOn: rule?.starts_on ?? `${today.slice(0, 7)}-01`,
    ownerId: rule?.owner_id ?? "",
    toConfirm: rule?.to_confirm ?? true,
    active: rule?.is_active ?? true,
  });
  const [errors, setErrors] = useState<{ code?: string; title?: string }>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof RuleForm>(key: K, value: RuleForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const yearly = form.frequency === "yearly";
  const start = yearly ? `${form.startsOn.slice(0, 4)}-01-01` : form.startsOn;
  const startYear = Number(form.startsOn.slice(0, 4));
  const years = [...new Set([startYear, thisYear - 1, thisYear, thisYear + 1])].sort();
  const owners = data.people.filter((p) => p.is_active || p.id === form.ownerId);
  const first = dueDate({ frequency: form.frequency, due_month: form.dueMonth, due_day: form.dueDay }, start);

  const save = async () => {
    const found = { code: form.code.trim() ? "" : "กรุณากรอกรหัสแบบ", title: form.title.trim() ? "" : "กรุณากรอกชื่อแบบ" };
    setErrors(found);
    if (found.code || found.title) return;
    setBusy(true);
    if (await run(() => saveRule(rule?.id ?? null, companyId, { ...form, code: form.code.trim(), title: form.title.trim(), agency: form.agency.trim(), startsOn: start }), "บันทึกแล้ว")) onClose();
    else setBusy(false);
  };

  return (
    <Modal title={rule ? "แก้ไขแบบ" : "เพิ่มแบบ"} wide onClose={() => !busy && onClose()}>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="rule-code" label="รหัสแบบ" required error={errors.code}>
            <input id="rule-code" className={PILL} maxLength={40} autoComplete="off" placeholder="เช่น กท.20ก" value={form.code} onChange={(e) => set("code", e.target.value)} />
          </Field>
          <Field id="rule-agency" label="หน่วยงาน">
            <input id="rule-agency" className={PILL} maxLength={120} autoComplete="off" value={form.agency} onChange={(e) => set("agency", e.target.value)} />
          </Field>
        </div>
        <Field id="rule-title" label="ชื่อแบบ" required error={errors.title}>
          <input id="rule-title" className={PILL} maxLength={160} autoComplete="off" value={form.title} onChange={(e) => set("title", e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="rule-frequency" label="ความถี่">
            <select id="rule-frequency" className={PILL} value={form.frequency} onChange={(e) => set("frequency", e.target.value as RuleForm["frequency"])}>
              <option value="monthly">รายเดือน (ส่งเดือนถัดไป)</option>
              <option value="yearly">รายปี</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="rule-day" label="ภายในวันที่">
              <select id="rule-day" className={PILL} value={form.dueDay} onChange={(e) => set("dueDay", Number(e.target.value))}>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>{d === 31 ? "สิ้นเดือน" : d}</option>
                ))}
              </select>
            </Field>
            {yearly && (
              <Field id="rule-month" label="เดือน">
                <select id="rule-month" className={PILL} value={form.dueMonth} onChange={(e) => set("dueMonth", Number(e.target.value))}>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>{m}</option>
                  ))}
                </select>
              </Field>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {!yearly && (
              <Field id="rule-start-month" label="เริ่มงวดเดือน">
                <select id="rule-start-month" className={PILL} value={form.startsOn.slice(5, 7)} onChange={(e) => set("startsOn", `${form.startsOn.slice(0, 4)}-${e.target.value}-01`)}>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={String(i + 1).padStart(2, "0")}>{m}</option>
                  ))}
                </select>
              </Field>
            )}
            <Field id="rule-start-year" label={yearly ? "เริ่มรอบยื่นปี" : "ปี"}>
              <select id="rule-start-year" className={PILL} value={startYear} onChange={(e) => set("startsOn", `${e.target.value}${form.startsOn.slice(4)}`)}>
                {years.map((y) => (
                  <option key={y} value={y}>{y + 543}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field id="rule-owner" label="ผู้รับผิดชอบ">
            <select id="rule-owner" className={PILL} value={form.ownerId} onChange={(e) => set("ownerId", e.target.value)}>
              <option value="">ไม่ระบุ</option>
              {owners.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name_th} ({p.employee_code}){p.is_active ? "" : " – ปิดสถานะ"}</option>
              ))}
            </select>
          </Field>
        </div>
        <p className="rounded-xl bg-[#EEF1F8] px-4 py-2.5 text-[14px]">กำหนดส่งครั้งแรก {formatDate(first)}</p>
        <label className="flex items-start gap-2 text-[15px]">
          <input type="checkbox" className="mt-1.5 accent-[#6258AE]" checked={!form.toConfirm} onChange={(e) => set("toConfirm", !e.target.checked)} /> ยืนยันกำหนดส่งกับหน่วยงานแล้ว
        </label>
        {rule && (
          <label className="flex items-start gap-2 text-[15px]">
            <input type="checkbox" className="mt-1.5 accent-[#6258AE]" checked={form.active} onChange={(e) => set("active", e.target.checked)} /> ใช้งาน (เอาออก = ไม่เตือน ประวัติยังอยู่)
          </label>
        )}
        <Buttons busy={busy} onClose={onClose} onSave={save} />
      </div>
    </Modal>
  );
}

function Buttons({ busy, onClose, onSave }: { busy: boolean; onClose: () => void; onSave: () => void }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" className={BTN_OUTLINE} onClick={onClose} disabled={busy}>ปิด</button>
      <button type="button" className={BTN_ACCENT} onClick={onSave} disabled={busy}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} บันทึก
      </button>
    </div>
  );
}
