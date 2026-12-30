"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useToast } from "@/components/admin/ui";
import { sameValue, saveStaff, staffErrorText, type StaffData, type StaffForm, type StaffMember } from "@/lib/eservice/staff";
import { BTN_ACCENT, BTN_OUTLINE, DateField, Field, PILL } from "./fields";
import { Modal } from "./overlay";

type Errors = Partial<Record<keyof StaffForm, string>>;

/** Add or change an employee. `start` fills in a new one, `onSaved` gets the code that was stored. */
export default function StaffFormDialog({ member, start, data, onSaved, onClose }: { member: StaffMember | null; start?: Partial<StaffForm>; data: StaffData; onSaved: (code: string) => void | Promise<void>; onClose: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState<StaffForm>({
    code: member?.employee_code ?? "",
    nameTh: member?.full_name_th ?? "",
    nameEn: member?.full_name_en ?? "",
    email: member?.email ?? "",
    position: member?.position ?? "",
    departmentId: member?.department_id ?? "",
    managerId: member?.manager_id ?? "",
    hireDate: member?.hire_date ?? "",
    scanCode: member?.scan_code ?? "",
    cardNo: member?.card_no ?? "",
    companyId: member?.company_id ?? "",
    leftOn: member?.left_on ?? "",
    ...start,
  });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const set = (key: keyof StaffForm) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const same = sameValue(data.staff, member?.id ?? null, form);
  // A manager who has left stays selectable for this person, or saving would silently drop them
  const managers = data.staff.filter((s) => s.id !== member?.id && (s.is_active || s.id === form.managerId));

  const save = async () => {
    const found: Errors = {};
    const spaced = (text: string) => /\s/.test(text.trim());
    if (!form.code.trim()) found.code = "กรุณากรอกรหัสพนักงาน";
    else if (spaced(form.code)) found.code = "รหัสห้ามมีเว้นวรรค";
    else if (same.code) found.code = `รหัสนี้เป็นของ ${same.code.full_name_th} แล้ว`;
    if (!form.nameTh.trim()) found.nameTh = "กรุณากรอกชื่อ-สกุล";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) found.email = form.email.trim() ? "รูปแบบอีเมลไม่ถูกต้อง" : "กรุณากรอกอีเมล";
    if (spaced(form.scanCode)) found.scanCode = "รหัสห้ามมีเว้นวรรค";
    if (spaced(form.cardNo)) found.cardNo = "เลขที่บัตรห้ามมีเว้นวรรค";
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await saveStaff(member?.id ?? null, form, data.companies !== null);
      await onSaved(form.code.trim().toUpperCase());
    } catch (err) {
      toast(false, staffErrorText(err));
      setBusy(false);
    }
  };
  const text = (key: keyof StaffForm, max: number, placeholder?: string, type = "text") => (
    <input id={`staff-${key}`} type={type} className={PILL} maxLength={max} autoComplete="off" placeholder={placeholder} aria-invalid={Boolean(errors[key]) || undefined} value={form[key]} onChange={(e) => set(key)(e.target.value)} />
  );
  const warn = (message: string) => <p className="mt-1 text-[13px] text-[#6B4E05]">{message}</p>;

  return (
    <Modal title={member ? "แก้ไขข้อมูลพนักงาน" : "เพิ่มพนักงาน"} wide onClose={() => !busy && onClose()}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="staff-code" label="รหัสพนักงาน" required error={errors.code}>
          {text("code", 30, "เช่น 330388")}
        </Field>
        <Field id="staff-email" label="อีเมล" required error={errors.email}>
          {text("email", 320, "อีเมลบริษัท หรืออีเมลแผนก", "email")}
          {same.email && warn(`ใช้ร่วมกับ ${same.email.full_name_th} จึงเชื่อมบัญชีเข้าระบบไม่ได้`)}
        </Field>
        <Field id="staff-nameTh" label="ชื่อ-สกุล (ไทย)" required error={errors.nameTh}>
          {text("nameTh", 160)}
        </Field>
        <Field id="staff-nameEn" label="ชื่อ-สกุล (อังกฤษ)">
          {text("nameEn", 160)}
        </Field>
        <Field id="staff-position" label="ตำแหน่ง">
          {text("position", 120)}
        </Field>
        <Field id="staff-departmentId" label="แผนก">
          <select id="staff-departmentId" className={PILL} value={form.departmentId} onChange={(e) => set("departmentId")(e.target.value)}>
            <option value="">ไม่ระบุ</option>
            {data.departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name_th}</option>
            ))}
          </select>
        </Field>
        {data.companies && (
          <Field id="staff-companyId" label="บริษัท">
            <select id="staff-companyId" className={PILL} value={form.companyId} onChange={(e) => set("companyId")(e.target.value)}>
              <option value="">ไม่ระบุ</option>
              {data.companies.filter((c) => c.is_active || c.id === form.companyId).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        )}
        <Field id="staff-managerId" label="หัวหน้า (ผู้อนุมัติใบลา)">
          <select id="staff-managerId" className={PILL} value={form.managerId} onChange={(e) => set("managerId")(e.target.value)}>
            <option value="">ไม่มี (HR อนุมัติแทน)</option>
            {managers.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name_th} ({s.employee_code}){s.is_active ? "" : " – ปิดสถานะ"}</option>
            ))}
          </select>
        </Field>
        <Field id="staff-hireDate" label="วันเริ่มงาน">
          <DateField id="staff-hireDate" label="เลือกวันที่" value={form.hireDate} onChange={set("hireDate")} />
        </Field>
        {data.companies && member && !member.is_active && (
          <Field id="staff-leftOn" label="วันสุดท้ายที่ทำงาน">
            <DateField id="staff-leftOn" label="เลือกวันที่" value={form.leftOn} onChange={set("leftOn")} />
          </Field>
        )}
        <Field id="staff-scanCode" label="รหัสสแกนนิ้ว" error={errors.scanCode}>
          {text("scanCode", 30, "เว้นว่างถ้าตรงกับรหัสพนักงาน")}
          {same.scan && !same.code && warn(`ตรงกับรหัสสแกนนิ้วของ ${same.scan.full_name_th}`)}
        </Field>
        <Field id="staff-cardNo" label="เลขที่บัตรพนักงาน" error={errors.cardNo}>
          {text("cardNo", 30, "เช่น P610056")}
          {same.card && warn(`ตรงกับเลขที่บัตรของ ${same.card.full_name_th}`)}
        </Field>
      </div>
      <p className="mt-4 rounded-xl bg-[#EEF1F8] px-4 py-2.5 text-[14px]">เลขที่บัตรพนักงานคือเลขบนบัตรของบริษัท ห้ามใส่เลขบัตรประชาชน</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className={BTN_OUTLINE} onClick={onClose} disabled={busy}>ปิด</button>
        <button type="button" className={BTN_ACCENT} onClick={save} disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {member ? "บันทึก" : "เพิ่มพนักงาน"}
        </button>
      </div>
    </Modal>
  );
}
