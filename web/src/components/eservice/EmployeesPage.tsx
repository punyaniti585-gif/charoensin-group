"use client";

import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { ErrorNote, Spinner, useLoad, useToast } from "@/components/admin/ui";
import { isTopRole } from "@/lib/admin/types";
import { fetchStaff, linkAccount, setStaffActive, staffErrorText, type StaffMember } from "@/lib/eservice/staff";
import { bangkokToday, formatDate } from "@/lib/eservice/types";
import { Pager } from "./BookingMonth";
import { useEservice } from "./EserviceShell";
import { BTN_ACCENT, BTN_OUTLINE, CARD, DateField, Field, PILL } from "./fields";
import { ConfirmDialog, Modal } from "./overlay";
import StaffFormDialog from "./StaffForm";

/* /eservice/hr/employees — the staff list. HR and admin add, change and close
   records (never their own); only admin links a login. Nothing is deleted here. */

const PAGE_SIZE = 20;
const LINK = "rounded text-[14px] text-[#514898] hover:underline focus-visible:outline-2 focus-visible:outline-[#C8A96A]";
const PILL_TAG = "rounded-full px-2.5 py-0.5 text-[12.5px]";
type Status = "active" | "no-account" | "inactive" | "all";
const STATUS: Record<Status, string> = { active: "ทำงานอยู่", "no-account": "ยังไม่มีบัญชี", inactive: "ปิดสถานะ", all: "ทั้งหมด" };
type Action = { kind: "close" | "reopen" | "link"; member: StaffMember };

export default function EmployeesPage() {
  const { role, employee } = useEservice();
  const admin = role !== null && isTopRole(role);
  const toast = useToast();
  const { data, error, loading, reload } = useLoad(fetchStaff);
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("all");
  const [status, setStatus] = useState<Status>("active");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{ member: StaffMember | null } | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [leftOn, setLeftOn] = useState("");
  const [busy, setBusy] = useState(false);
  /** Migration 030: there is a leaving date to keep */
  const dated = Boolean(data?.companies);

  const staff = data?.staff ?? [];
  const byId = new Map(staff.map((s) => [s.id, s]));
  const companies = new Map((data?.companies ?? []).map((c) => [c.id, c.name]));
  const departments = new Map((data?.departments ?? []).map((d) => [d.id, d.name_th]));
  const emails = new Map<string, number>();
  for (const s of staff) if (s.is_active) emails.set(s.email, (emails.get(s.email) ?? 0) + 1);
  const shared = (s: StaffMember) => (emails.get(s.email) ?? 0) > 1;

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const rows = staff.filter((s) => {
    if (status === "active" && !s.is_active) return false;
    if (status === "inactive" && s.is_active) return false;
    if (status === "no-account" && (!s.is_active || s.user_id)) return false;
    if (department !== "all" && (s.department_id ?? "") !== department) return false;
    const text = [s.employee_code, s.full_name_th, s.full_name_en, s.email, s.position, s.scan_code, s.card_no].join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);

  const dialog = (a: Action) => {
    const { full_name_th: name, email, id } = a.member;
    if (a.kind === "link") return { title: "เชื่อมบัญชีเข้าระบบ?", text: `บัญชี ${email} จะเข้าใช้ E-Service ในชื่อ ${name} เห็นวันลาและเงินเดือนของคนนี้ เชื่อมแล้วเปลี่ยนที่หน้านี้ไม่ได้`, label: "เชื่อมบัญชี", run: () => linkAccount(id), done: "เชื่อมบัญชีแล้ว" };
    if (a.kind === "reopen") return { title: "เปิดใช้อีกครั้ง?", text: `${name} จะกลับมาอยู่ในรายงาน และเข้า E-Service ได้ถ้ามีบัญชี`, label: "เปิดใช้", run: () => setStaffActive(id, true, dated ? null : undefined), done: "เปิดใช้แล้ว" };
    const team = staff.filter((s) => s.manager_id === id && s.is_active).length;
    return {
      title: "ปิดสถานะพนักงาน?",
      text: `${name} จะเข้า E-Service ไม่ได้ แต่ประวัติยังอยู่ครบ${team ? ` ใบลาที่รออนุมัติของลูกทีม ${team} คนจะไปที่ HR ควรเปลี่ยนหัวหน้าให้ด้วย` : ""}${a.member.user_id ? " ถ้ามีสิทธิ์หลังบ้าน ให้ผู้ดูแลระบบถอนสิทธิ์ด้วย" : ""}`,
      label: "ปิดสถานะ",
      run: () => setStaffActive(id, false, dated ? leftOn : undefined),
      done: "ปิดสถานะแล้ว",
    };
  };
  const box = action && dialog(action);
  const confirm = async () => {
    if (!box) return;
    setBusy(true);
    try {
      await box.run();
      toast(true, box.done);
    } catch (err) {
      toast(false, staffErrorText(err));
    } finally {
      reload();
      setBusy(false);
      setAction(null);
    }
  };

  return (
    <>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-kanit text-2xl font-semibold text-[#17295E] sm:text-[28px]">จัดการพนักงาน</h1>
          <p className="text-[15px] text-[#5F6A80]">เพิ่ม แก้ไข และปิดสถานะพนักงาน</p>
        </div>
        {data && (
          <button type="button" className={BTN_ACCENT} onClick={() => setForm({ member: null })}>
            <Plus className="h-4 w-4" aria-hidden /> เพิ่มพนักงาน
          </button>
        )}
      </header>

      {error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : !data ? (
        loading ? <Spinner /> : <p className="rounded-xl bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B4E05]">หน้าจัดการพนักงานยังไม่เปิดใช้งาน (รอติดตั้งฐานข้อมูล)</p>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            <label className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8F98AB]" aria-hidden />
              <input type="search" aria-label="ค้นหาพนักงาน" className={`${PILL} !pl-10`} placeholder="ค้นหาชื่อ รหัส อีเมล หรือเลขที่บัตร" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
            </label>
            <select aria-label="แผนก" className={`${PILL} !w-auto max-w-full`} value={department} onChange={(e) => { setDepartment(e.target.value); setPage(1); }}>
              <option value="all">ทุกแผนก</option>
              {data.departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name_th}</option>
              ))}
              <option value="">ไม่ระบุแผนก</option>
            </select>
            <select aria-label="สถานะพนักงาน" className={`${PILL} !w-auto`} value={status} onChange={(e) => { setStatus(e.target.value as Status); setPage(1); }}>
              {(Object.keys(STATUS) as Status[]).map((s) => (
                <option key={s} value={s}>{STATUS[s]}</option>
              ))}
            </select>
          </div>
          <p className="mb-2 text-[13.5px] text-[#5F6A80]" role="status">พบ {rows.length} คน</p>

          <section className={`${CARD} !py-2`} aria-label="รายชื่อพนักงาน">
            {rows.length === 0 && <p className="py-8 text-center text-[#5F6A80]">ไม่พบพนักงานตามเงื่อนไขที่เลือก</p>}
            <ul className="divide-y divide-[#EEF0F6]">
              {rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((s) => {
                const own = s.id === employee?.id;
                const manager = s.manager_id ? byId.get(s.manager_id) : undefined;
                return (
                  <li key={s.id} className="grid gap-x-5 gap-y-2 py-3.5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_auto_190px] lg:items-center">
                    <div className="min-w-0">
                      <p className="break-words font-kanit text-[16px] font-medium">{s.full_name_th}</p>
                      <p className="break-all text-[13.5px] text-[#5F6A80]">{s.employee_code} · {s.email}</p>
                    </div>
                    <div className="min-w-0 text-[14px]">
                      <p className="break-words">{[s.position, departments.get(s.department_id ?? "") ?? "ไม่ระบุแผนก", companies.get(s.company_id ?? "")].filter(Boolean).join(" · ")}</p>
                      <p className="break-words text-[13.5px] text-[#5F6A80]">
                        {[manager && `หัวหน้า ${manager.full_name_th}${manager.is_active ? "" : " (ปิดสถานะ)"}`, s.hire_date && `เริ่มงาน ${formatDate(s.hire_date)}`, s.left_on && `ออก ${formatDate(s.left_on)}`, s.scan_code && `สแกนนิ้ว ${s.scan_code}`, s.card_no && `บัตร ${s.card_no}`].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 lg:w-[130px]">
                      {!s.is_active && <span className={`${PILL_TAG} bg-[#FCEBEB] text-[#8A1F1F]`}>ปิดสถานะ</span>}
                      {s.user_id ? (
                        <span className={`${PILL_TAG} bg-[#E3F6EA] text-[#14532D]`}>มีบัญชีแล้ว</span>
                      ) : s.is_active && shared(s) ? (
                        <span className={`${PILL_TAG} bg-[#EEF0F4] text-[#4B5466]`}>ใช้อีเมลร่วม</span>
                      ) : (
                        <span className={`${PILL_TAG} bg-[#FBF1CF] text-[#6B4E05]`}>ยังไม่มีบัญชี</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 lg:justify-end">
                      {own ? (
                        <span className="text-[13px] text-[#5F6A80]">ข้อมูลของคุณ ให้คนอื่นแก้ให้</span>
                      ) : (
                        <>
                          {admin && s.is_active && !s.user_id && !shared(s) && <button type="button" className={LINK} aria-label={`เชื่อมบัญชี ${s.full_name_th}`} onClick={() => setAction({ kind: "link", member: s })}>เชื่อมบัญชี</button>}
                          <button type="button" className={LINK} aria-label={`แก้ไข ${s.full_name_th}`} onClick={() => setForm({ member: s })}>แก้ไข</button>
                          {s.is_active ? (
                            <button type="button" className={`${LINK} !text-[#A3271B]`} aria-label={`ปิดสถานะ ${s.full_name_th}`} onClick={() => { setLeftOn(bangkokToday()); setAction({ kind: "close", member: s }); }}>ปิดสถานะ</button>
                          ) : (
                            <button type="button" className={LINK} aria-label={`เปิดใช้ ${s.full_name_th}`} onClick={() => setAction({ kind: "reopen", member: s })}>เปิดใช้</button>
                          )}
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pager current={current} pages={pages} onPage={setPage} />
          </section>
          <p className="mt-3 text-[13.5px] text-[#5F6A80]">
            {admin ? "เชื่อมบัญชีได้เมื่อสร้างบัญชีด้วยอีเมลเดียวกันใน Supabase แล้ว" : "การเชื่อมบัญชีเข้าระบบทำโดยผู้ดูแลระบบ"} คนที่ใช้อีเมลร่วมกันเชื่อมบัญชีไม่ได้ เพราะจะเห็นข้อมูลของกันและกัน
          </p>
        </>
      )}
      {form && data && (
        <StaffFormDialog
          member={form.member}
          data={data}
          onClose={() => setForm(null)}
          onSaved={() => {
            toast(true, form.member ? "บันทึกแล้ว" : "เพิ่มพนักงานแล้ว");
            setForm(null);
            reload();
          }}
        />
      )}
      {box && action?.kind === "close" && dated ? (
        <Modal title={box.title} onClose={() => !busy && setAction(null)}>
          <p className="text-[15px]">{box.text}</p>
          <div className="mt-4">
            <Field id="staff-close-date" label="วันสุดท้ายที่ทำงาน" required>
              <DateField id="staff-close-date" label="เลือกวันที่" value={leftOn} onChange={setLeftOn} />
            </Field>
            <p className="mt-1 text-[13.5px] text-[#5F6A80]">ใช้คำนวณกำหนดแจ้งประกันสังคม (สปส.6-09)</p>
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className={BTN_OUTLINE} onClick={() => setAction(null)} disabled={busy}>กลับ</button>
            <button type="button" className={BTN_ACCENT} onClick={confirm} disabled={busy || !leftOn}>{box.label}</button>
          </div>
        </Modal>
      ) : box && <ConfirmDialog title={box.title} text={box.text} confirmLabel={box.label} busy={busy} onConfirm={confirm} onCancel={() => setAction(null)} />}
    </>
  );
}
