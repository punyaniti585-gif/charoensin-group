"use client";

import { useCallback, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, Eye, EyeOff, Lock, Mail, MapPin, Pencil, Phone, Plus, X } from "lucide-react";
import { ErrorNote, Spinner, useLoad, useToast } from "@/components/admin/ui";
import { getSupabase } from "@/lib/admin/supabase";
import { eserviceErrorText } from "@/lib/eservice/api";
import { EMPLOYMENT_LABEL, GENDER_LABEL, MARITAL_LABEL, WORK_MODE_LABEL, fetchProfile, updateMyProfile, type MaritalStatus, type Profile, type ProfileForm } from "@/lib/eservice/profile";
import { bangkokToday, type Employee } from "@/lib/eservice/types";
import { useEservice } from "./EserviceShell";

/* /eservice/profile — the signed-in employee's own record: summary cards on
   the left, General / Employment / Payroll / Documents on the right.
   What is not in the database is shown as "-". */

const CARD = "rounded-[18px] bg-white p-5 shadow-[0_1px_2px_rgba(23,41,94,0.06),0_8px_24px_-16px_rgba(23,41,94,0.18)]";
const INPUT = "mt-0.5 w-full rounded-[10px] border border-[#C9D1E2] bg-white px-3 py-2 text-[15px] focus:outline-2 focus:outline-[#C8A96A]";
const ICON_BUTTON = "grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-[#E3E7F0] bg-white text-[#17295E] hover:bg-[#F3F5FA] focus-visible:outline-2 focus-visible:outline-[#C8A96A]";

const TABS = ["General", "Employment", "Payroll", "Documents"] as const;
type Tab = (typeof TABS)[number];

const longDate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" });

/** Whole months from `from` ("YYYY-MM-DD") to today in Bangkok */
function monthsSince(from: string) {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = bangkokToday().split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
}

function tenure(from: string) {
  const months = monthsSince(from);
  if (months < 0) return "ยังไม่ถึงวันเริ่มงาน";
  if (months < 1) return "ไม่ถึง 1 เดือน";
  const years = Math.floor(months / 12);
  return [years ? `${years} ปี` : "", months % 12 ? `${months % 12} เดือน` : ""].filter(Boolean).join(" ");
}

const money = (n: number) => `${n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท`;
/** Keeps the last three digits, hides the other digits */
const maskDigits = (value: string) => value.replace(/\d(?=(?:\D*\d){3})/g, "x");

const Dash = () => <span className="text-[#7A8499]">-</span>;
const show = (value: ReactNode) => (value === null || value === undefined || value === "" ? <Dash /> : value);

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <dt className="text-[13.5px] text-[#5F6A80]">{label}</dt>
      <dd className="flex min-h-7 items-center gap-1.5 break-words">{show(children)}</dd>
    </div>
  );
}

const Fields = ({ children }: { children: ReactNode }) => <dl className="grid grid-cols-1 gap-x-5 gap-y-3.5 sm:grid-cols-2">{children}</dl>;

function Section({ title, sub, action, children }: { title: ReactNode; sub?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-[#E3E7F0] [&+&]:mt-6 [&+&]:border-t [&+&]:pt-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-kanit text-[19px] font-semibold">{title}</h2>
          {sub && <p className="text-[13px] text-[#5F6A80]">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p className="mb-4 rounded-xl bg-[#FBF6EA] px-3.5 py-2.5 text-[14.5px] text-[#614A17]">{children}</p>;

/** A value that stays hidden until the eye is pressed */
function Secret({ value, mask, label }: { value: string | null | undefined; mask: string; label: string }) {
  const [open, setOpen] = useState(false);
  if (!value) return <Dash />;
  return (
    <>
      <span className="tabular-nums">{open ? value : mask}</span>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-label={`${open ? "ซ่อน" : "แสดง"}${label}`} aria-pressed={open} className="rounded-lg p-1.5 text-[#2B4AA8] hover:bg-[#F3F5FA] focus-visible:outline-2 focus-visible:outline-[#C8A96A]">
        {open ? <EyeOff className="h-[18px] w-[18px]" aria-hidden /> : <Eye className="h-[18px] w-[18px]" aria-hidden />}
      </button>
    </>
  );
}

/* ---------------- Left column ---------------- */

function Summary({ employee, email, profile }: { employee: Employee; email: string; profile: Profile }) {
  const { personal, employment } = profile;
  const contacts = [
    { icon: Mail, label: "อีเมล", value: email },
    { icon: Phone, label: "เบอร์โทร", value: personal?.phone },
    { icon: MapPin, label: "จังหวัด", value: personal?.province },
  ];
  const card = (rows: [string, ReactNode][]) => (
    <dl className={CARD}>
      {rows.map(([label, value]) => (
        <div key={label} className="[&+&]:mt-2.5">
          <dt className="text-[13.5px] text-[#5F6A80]">{label}</dt>
          <dd className="break-words">{show(value)}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <div className="grid min-w-0 gap-3.5">
      <div className={`${CARD} text-center`}>
        <div className="relative mx-auto mb-3.5 mt-1 grid h-[116px] w-[116px] place-items-center rounded-full bg-gradient-to-br from-[#17295E] to-[#2B4AA8] font-kanit text-[46px] font-medium text-white ring-1 ring-[#C8A96A] ring-offset-4">
          <span aria-hidden>{employee.full_name_th.trim().charAt(0)}</span>
          <span aria-hidden className="absolute bottom-1.5 right-1 h-5 w-5 rounded-full border-[3px] border-white bg-[#34C77B]" />
        </div>
        <p className="font-kanit text-xl font-semibold">{employee.full_name_th}</p>
        <p className="text-[#5F6A80]">{show(employee.position)}</p>
        <span className="mt-1.5 inline-block rounded-full bg-[#E6F3EA] px-3.5 text-[14px] text-[#1F6B3A]">Active</span>
        <ul className="mt-4 grid gap-2.5 text-left text-[15px]">
          {contacts.map(({ icon: Icon, label, value }) => (
            <li key={label} className="flex items-center gap-2.5 break-all" aria-label={label}>
              <Icon className="h-[18px] w-[18px] shrink-0 text-[#5F6A80]" aria-hidden />
              {show(value)}
            </li>
          ))}
        </ul>
      </div>
      {card([
        ["แผนก", profile.department],
        ["สังกัด", employment?.affiliation],
        ["หัวหน้างาน", profile.manager],
      ])}
      {card([
        ["ประเภทพนักงาน", employment?.employment_type && EMPLOYMENT_LABEL[employment.employment_type]],
        ["รูปแบบการทำงาน", employment?.work_mode && WORK_MODE_LABEL[employment.work_mode]],
      ])}
    </div>
  );
}

/* ---------------- General ---------------- */

function General({ employee, email, profile, onSaved }: { employee: Employee; email: string; profile: Profile; onSaved: () => void }) {
  const toast = useToast();
  const p = profile.personal;
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [busy, setBusy] = useState(false);
  const edit = (patch: Partial<ProfileForm>) => setForm((f) => (f ? { ...f, ...patch } : f));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    try {
      await updateMyProfile(form);
      toast(true, "บันทึกข้อมูลแล้ว");
      setForm(null);
      onSaved();
    } catch (err) {
      toast(false, eserviceErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  const input = (label: string, control: ReactNode, wide?: boolean) => (
    <label className={`block text-[13.5px] text-[#5F6A80] ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      {control}
    </label>
  );

  return (
    <Section
      title="ข้อมูลส่วนตัว"
      action={
        profile.ready && !form ? (
          <button
            type="button"
            className={ICON_BUTTON}
            aria-label="แก้ไขข้อมูลส่วนตัว"
            onClick={() => setForm({ fullNameEn: employee.full_name_en ?? "", maritalStatus: p?.marital_status ?? "", phone: p?.phone ?? "", address: p?.address ?? "" })}
          >
            <Pencil className="h-[18px] w-[18px]" aria-hidden />
          </button>
        ) : null
      }
    >
      {form ? (
        <form onSubmit={save}>
          <div className="grid grid-cols-1 gap-x-5 gap-y-3.5 sm:grid-cols-2">
            {input("Full Name (English)", <input className={`${INPUT} text-[#172033]`} value={form.fullNameEn} maxLength={160} onChange={(e) => edit({ fullNameEn: e.target.value })} />)}
            {input(
              "สถานภาพสมรส",
              <select className={`${INPUT} text-[#172033]`} value={form.maritalStatus} onChange={(e) => edit({ maritalStatus: e.target.value as MaritalStatus | "" })}>
                <option value="">ไม่ระบุ</option>
                {Object.entries(MARITAL_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>,
            )}
            {input("เบอร์โทร", <input type="tel" className={`${INPUT} text-[#172033]`} value={form.phone} maxLength={30} pattern="[0-9+() \-]{6,30}" title="ตัวเลข 6–30 ตัว ใช้ + - ( ) และเว้นวรรคได้" onChange={(e) => edit({ phone: e.target.value })} />)}
            {input("ที่อยู่ปัจจุบัน", <textarea rows={3} className={`${INPUT} text-[#172033]`} value={form.address} maxLength={500} onChange={(e) => edit({ address: e.target.value })} />, true)}
          </div>
          <p className="mt-3 text-[13px] text-[#5F6A80]">ข้อมูลช่องอื่นต้องให้ฝ่ายบุคคลแก้ให้</p>
          <div className="mt-4 flex justify-end gap-2.5">
            <button type="button" disabled={busy} onClick={() => setForm(null)} className="rounded-xl border border-[#E3E7F0] bg-white px-5 py-2 font-kanit hover:bg-[#F3F5FA]">
              ยกเลิก
            </button>
            <button type="submit" disabled={busy} className="rounded-xl bg-[#17295E] px-5 py-2 font-kanit text-white hover:bg-[#1F3A82] disabled:opacity-50">
              {busy ? "กำลังบันทึก…" : "บันทึก"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <Note>ช่องที่เป็น “-” ยังไม่มีในระบบ หากชื่อหรืออีเมลไม่ถูกต้อง แจ้งฝ่ายบุคคล</Note>
          <Fields>
            <Field label="ชื่อ-นามสกุล (ไทย)">{employee.full_name_th}</Field>
            <Field label="Full Name (English)">{employee.full_name_en}</Field>
            <Field label="เพศ">{p?.gender && GENDER_LABEL[p.gender]}</Field>
            <Field label="วัน/เดือน/ปีเกิด">{p?.birth_date && longDate(p.birth_date)}</Field>
            <Field label="อายุ">{p?.birth_date && `${Math.floor(monthsSince(p.birth_date) / 12)} ปี`}</Field>
            <Field label="เลขบัตรประชาชน">
              <Secret value={p?.national_id} mask={maskDigits(p?.national_id ?? "")} label="เลขบัตรประชาชน" />
            </Field>
            <Field label="สัญชาติ">{p?.nationality}</Field>
            <Field label="สถานภาพสมรส">{p?.marital_status && MARITAL_LABEL[p.marital_status]}</Field>
            <Field label="เลขประจำตัวผู้เสียภาษี">
              <Secret value={p?.tax_id} mask={maskDigits(p?.tax_id ?? "")} label="เลขประจำตัวผู้เสียภาษี" />
            </Field>
            <Field label="โรคประจำตัว">{p?.health_conditions}</Field>
            <Field label="ประวัติการแพ้ยาหรืออาหาร">{p?.allergies}</Field>
            <Field label="Email Address">{email}</Field>
            <Field label="Phone Number">{p?.phone}</Field>
            <Field label="ที่อยู่ปัจจุบัน" wide>
              {p?.address}
            </Field>
          </Fields>
        </>
      )}
    </Section>
  );
}

/* ---------------- Employment ---------------- */

function EmploymentTab({ employee, profile }: { employee: Employee; profile: Profile }) {
  const e = profile.employment;
  const mode = e?.work_mode && WORK_MODE_LABEL[e.work_mode];
  return (
    <>
      <Section title="ข้อมูลการทำงาน">
        <Fields>
          <Field label="รหัสพนักงาน">{employee.employee_code}</Field>
          <Field label="ตำแหน่งงาน">{employee.position}</Field>
          <Field label="สังกัด">{e?.affiliation}</Field>
          <Field label="ประเภทการจ้าง">{e?.employment_type && EMPLOYMENT_LABEL[e.employment_type]}</Field>
          <Field label="วันที่เริ่มงาน">{employee.hire_date && longDate(employee.hire_date)}</Field>
          <Field label="อายุงาน (คำนวณอัตโนมัติ)">{employee.hire_date && tenure(employee.hire_date)}</Field>
        </Fields>
      </Section>
      <Section title="รูปแบบการทำงาน">
        <Fields>
          <Field label="สถานที่ทำงานหลัก">{e?.work_location}</Field>
          <Field label="กะการทำงาน">{e?.work_shift}</Field>
          <Field label="รูปแบบการทำงาน">{mode}</Field>
        </Fields>
      </Section>
      <Section title="ประวัติการเปลี่ยนแปลงตำแหน่ง">
        {profile.history.length === 0 ? (
          <p className="text-[#7A8499]">ยังไม่มีข้อมูล</p>
        ) : (
          <ul className="grid gap-2">
            {profile.history.map((h) => (
              <li key={h.id} className="rounded-xl bg-[#F6F8FC] px-3.5 py-2.5">
                <p className="font-medium">{h.position}</p>
                <p className="text-[13.5px] text-[#5F6A80]">{[longDate(h.effective_date), h.note].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

/* ---------------- Payroll ---------------- */

function PayrollTab({ profile }: { profile: Profile }) {
  const pay = profile.payroll;
  const amount = (n: number | null | undefined, label: string) => <Secret value={n === null || n === undefined ? null : money(Number(n))} mask="••••••" label={label} />;
  const benefits: [string, string | null | undefined][] = [
    ["ภาษี", pay?.tax_note],
    ["กองทุนสำรองเลี้ยงชีพ", pay?.provident_fund_note],
    ["สิทธิ์ประกันสังคม", pay?.social_security_note],
    ["โรงพยาบาลตามสิทธิ์", pay?.hospital],
  ];
  return (
    <>
      {!pay && <Note>ยังไม่มีข้อมูลค่าตอบแทนในระบบ หากมีข้อสงสัยติดต่อฝ่ายบุคคล</Note>}
      <Section title="โครงสร้างเงินเดือน">
        <Fields>
          <Field label="Base Salary">{amount(pay?.base_salary, "เงินเดือน")}</Field>
          <Field label="Position Allowance">{amount(pay?.position_allowance, "ค่าตำแหน่ง")}</Field>
          <Field label="Pay Frequency">{pay?.pay_frequency}</Field>
          <Field label="Effective Date">{pay?.effective_date && longDate(pay.effective_date)}</Field>
        </Fields>
      </Section>
      <Section title="ช่องทางการรับเงิน">
        <Fields>
          <Field label="ชื่อธนาคาร">{pay?.bank_name}</Field>
          <Field label="ชื่อบัญชี">{pay?.bank_account_name}</Field>
          <Field label="เลขที่บัญชี">
            <Secret value={pay?.bank_account_no} mask={maskDigits(pay?.bank_account_no ?? "")} label="เลขที่บัญชี" />
          </Field>
        </Fields>
      </Section>
      <Section title="ภาษีและสิทธิประโยชน์">
        {benefits.map(([title, detail]) => (
          <details key={title} className="group mt-2 rounded-xl bg-[#F6F8FC] px-3.5 py-2.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium [&::-webkit-details-marker]:hidden">
              {title}
              <ChevronDown className="h-[18px] w-[18px] text-[#5F6A80] transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
            </summary>
            <p className="mt-2 whitespace-pre-line text-[#5F6A80]">{detail || "ยังไม่มีข้อมูล"}</p>
          </details>
        ))}
      </Section>
    </>
  );
}

/* ---------------- Documents (screens only: nothing is stored yet) ---------------- */

/** [front, back, name] */
const FOLDER_COLORS = [
  ["#FFE9D6", "#E8CDB4", "ครีม"],
  ["#E0C2FF", "#BE93E8", "ม่วง"],
  ["#BFEFF7", "#8FD3DF", "ฟ้า"],
  ["#C3F5D6", "#8FDDAE", "เขียว"],
  ["#FFF1A8", "#EBD56B", "เหลือง"],
  ["#FFD0B0", "#F0A97C", "ส้ม"],
  ["#FFC9E6", "#EE9BCB", "ชมพู"],
] as const;

const DOCUMENT_SECTIONS = [
  {
    title: "เอกสารส่วนตัวของฉัน",
    sub: "เห็นเฉพาะคุณเท่านั้น",
    locked: true,
    folders: [["เบิกจ่าย/ใบเสร็จ", 0], ["ใบรับรองแพทย์", 2], ["อื่นๆ", 1]],
  },
  {
    title: "เอกสารเกี่ยวกับการทำงาน",
    sub: "คุณและฝ่ายบุคคลเห็น",
    locked: false,
    folders: [["สัญญา", 0], ["Payslips & Tax", 2], ["เอกสารยืนยันตัวตน", 1], ["หนังสือรับรอง", 5]],
  },
] as const;

function FolderShape({ color, className, children }: { color: number; className: string; children?: ReactNode }) {
  const [front, back] = FOLDER_COLORS[color];
  return (
    <div className={`relative mt-2.5 ${className}`} style={{ "--front": front, "--back": back } as CSSProperties}>
      <span aria-hidden className="absolute -top-2.5 right-0 h-10 w-[52%] rounded-t-[10px] bg-[var(--back)]" />
      <span aria-hidden className="absolute inset-0 rounded-[10px] bg-[var(--front)]" />
      {children}
    </div>
  );
}

function Documents() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [color, setColor] = useState(0);
  const [name, setName] = useState("");
  const open = () => {
    setColor(0);
    setName("");
    dialog.current?.showModal();
  };

  return (
    <>
      <Note>ยังเก็บเอกสารไม่ได้ในตอนนี้ โฟลเดอร์ด้านล่างเป็นโครงหน้าจอ</Note>
      {DOCUMENT_SECTIONS.map((section) => (
        <Section
          key={section.title}
          title={
            <>
              {section.title}
              {section.locked && <Lock className="h-4 w-4" aria-label="เฉพาะเจ้าของ" />}
            </>
          }
          sub={section.sub}
          action={
            <button type="button" className={ICON_BUTTON} onClick={open} aria-label={`สร้างโฟลเดอร์ใน${section.title}`}>
              <Plus className="h-[18px] w-[18px]" aria-hidden />
            </button>
          }
        >
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3.5">
            {section.folders.map(([folder, c]) => (
              <li key={folder}>
                <FolderShape color={c} className="h-24">
                  <span className="absolute inset-x-3 bottom-2 font-semibold leading-snug">
                    {folder}
                    <span className="block text-[13px] font-normal text-[#454E61]">0 เอกสาร</span>
                  </span>
                </FolderShape>
              </li>
            ))}
          </ul>
        </Section>
      ))}

      <dialog ref={dialog} aria-labelledby="folder-title" className="m-auto w-[min(480px,calc(100vw-28px))] rounded-[18px] p-5 text-[#172033] shadow-2xl backdrop:bg-[#0A1228]/45">
        <div className="flex items-center justify-between">
          <h2 id="folder-title" className="font-kanit text-[19px] font-semibold">
            สร้างโฟลเดอร์
          </h2>
          <button type="button" className={ICON_BUTTON} onClick={() => dialog.current?.close()} aria-label="ปิด">
            <X className="h-[18px] w-[18px]" aria-hidden />
          </button>
        </div>
        <div className="mx-auto my-6 w-[170px]">
          <FolderShape color={color} className="h-28" />
        </div>
        <input className={INPUT} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="ชื่อโฟลเดอร์" aria-label="ชื่อโฟลเดอร์" />
        <div role="group" aria-label="สีโฟลเดอร์" className="mt-3.5 flex justify-center gap-2.5">
          {FOLDER_COLORS.map(([front, , label], i) => (
            <button
              key={label}
              type="button"
              onClick={() => setColor(i)}
              aria-label={label}
              aria-pressed={color === i}
              className={`h-7 w-7 rounded-full border-2 border-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A96A] ${color === i ? "ring-2 ring-[#17295E]" : "ring-1 ring-[#C9D1E2]"}`}
              style={{ background: front }}
            />
          ))}
        </div>
        <p className="mt-4 rounded-xl bg-[#FBF6EA] px-3.5 py-2.5 text-[14.5px] text-[#614A17]">ยังบันทึกโฟลเดอร์ไม่ได้ ระบบเก็บเอกสารยังไม่เปิดใช้งาน</p>
        <div className="mt-4 flex justify-end">
          <button type="button" disabled className="rounded-xl bg-[#17295E] px-5 py-2 font-kanit text-white disabled:opacity-45">
            ยืนยัน
          </button>
        </div>
      </dialog>
    </>
  );
}

/* ---------------- Page ---------------- */

export default function ProfilePage() {
  const { employee } = useEservice();
  return (
    <div className="mx-auto max-w-[1180px]">
      <h1 className="mb-3.5">
        <Link href="/eservice/" className="inline-flex items-center gap-1.5 font-kanit text-[19px] font-medium text-[#17295E] hover:underline focus-visible:outline-2 focus-visible:outline-[#C8A96A]">
          <ChevronLeft className="h-5 w-5" aria-hidden />
          รายละเอียด
        </Link>
      </h1>
      {employee ? <Own employee={employee} /> : <p className={`${CARD} text-[#5F6A80]`}>บัญชีนี้เข้าใช้งานในฐานะฝ่ายบุคคล จึงไม่มีข้อมูลพนักงานของตัวเอง</p>}
    </div>
  );
}

function Own({ employee }: { employee: Employee }) {
  const session = useEservice();
  const [tab, setTab] = useState<Tab>("General");
  const { data, error, loading, reload } = useLoad(useCallback(() => fetchProfile(employee.id, employee.department_id, employee.manager_id), [employee]));
  // The English name lives on the employee row, which the shell read at sign-in
  const [nameEn, setNameEn] = useState<string | null | undefined>(undefined);
  const person = nameEn === undefined ? employee : { ...employee, full_name_en: nameEn };
  const email = employee.email || session.email;

  const saved = async () => {
    const res = await getSupabase().from("employees").select("full_name_en").eq("id", employee.id).maybeSingle();
    if (!res.error && res.data) setNameEn((res.data as { full_name_en: string | null }).full_name_en);
    reload();
  };

  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  if (error) return <ErrorNote message={error} onRetry={reload} />;
  if (!data) return <Spinner />;

  return (
    <div className="grid grid-cols-1 items-start gap-[18px] md:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)]" aria-busy={loading}>
      <Summary employee={person} email={email} profile={data} />
      <div className={`${CARD} min-w-0`}>
        <div role="tablist" aria-label="หมวดข้อมูล" onKeyDown={arrows} className="-mt-1 mb-5 flex overflow-x-auto border-b border-[#E3E7F0]">
          {TABS.map((t) => (
            <button
              key={t}
              id={`tab-${t}`}
              type="button"
              role="tab"
              aria-selected={tab === t}
              aria-controls="profile-panel"
              tabIndex={tab === t ? 0 : -1}
              onClick={() => setTab(t)}
              className={`flex-1 whitespace-nowrap border-b-2 px-1 py-2.5 text-[14.5px] sm:text-base focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#C8A96A] sm:px-3.5 ${tab === t ? "border-[#C8A96A] font-semibold text-[#17295E]" : "border-transparent text-[#5F6A80]"}`}
            >
              {t}
            </button>
          ))}
        </div>
        <div id="profile-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
          {tab === "General" && <General employee={person} email={email} profile={data} onSaved={saved} />}
          {tab === "Employment" && <EmploymentTab employee={person} profile={data} />}
          {tab === "Payroll" && <PayrollTab profile={data} />}
          {tab === "Documents" && <Documents />}
        </div>
      </div>
    </div>
  );
}
