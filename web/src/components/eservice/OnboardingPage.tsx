"use client";

import { useState } from "react";
import { ChevronDown, Loader2, Plus, Trash2 } from "lucide-react";
import { BADGE_EVENT } from "@/components/admin/session";
import { ErrorNote, Spinner, useLoad, useToast } from "@/components/admin/ui";
import {
  addTask,
  closeChecklist,
  deleteChecklist,
  fetchOnboarding,
  onboardingErrorText,
  removeItem,
  removeTask,
  saveChecklist,
  saveItem,
  setTask,
  SSO_WARN_DAYS,
  ssoDeadline,
  TASK_CATEGORIES,
  TASK_CATEGORY,
  TASK_STATUS,
  type Checklist,
  type OnboardingData,
  type OnboardingItem,
  type OnboardingTask,
  type TaskCategory,
  type TaskStatus,
} from "@/lib/eservice/onboarding";
import { fetchStaff } from "@/lib/eservice/staff";
import { bangkokToday, formatDate } from "@/lib/eservice/types";
import { BTN_ACCENT, BTN_OUTLINE, CARD, DateField, Field, PILL } from "./fields";
import { ConfirmDialog, Modal } from "./overlay";
import StaffFormDialog from "./StaffForm";

/* /eservice/hr/onboarding — one checklist per new employee, with the 30-day
   social security deadline, and the standard list they start from. */

type Tab = "open" | "closed" | "items";
const LINK = "rounded text-[14px] text-[#514898] hover:underline focus-visible:outline-2 focus-visible:outline-[#C8A96A]";
const STATUSES = Object.keys(TASK_STATUS) as TaskStatus[];
const STATUS_ON: Record<TaskStatus, string> = { todo: "bg-[#FBF1CF] text-[#6B4E05]", done: "bg-[#1E8E5A] text-white", na: "bg-[#5F6A80] text-white" };

/** Runs a change, says how it went, and reloads. True = it worked. */
type Run = (work: () => Promise<void>, done?: string) => Promise<boolean>;

export default function OnboardingPage() {
  const toast = useToast();
  const { data, error, loading, reload, setData } = useLoad(fetchOnboarding);
  const [tab, setTab] = useState<Tab>("open");
  const [form, setForm] = useState<{ checklist: Checklist | null } | null>(null);
  const [hiring, setHiring] = useState<Checklist | null>(null);
  const today = bangkokToday();

  const run: Run = async (work, done) => {
    try {
      await work();
      if (done) toast(true, done);
      return true;
    } catch (err) {
      toast(false, onboardingErrorText(err));
      return false;
    } finally {
      reload();
      window.dispatchEvent(new Event(BADGE_EVENT));
    }
  };
  /** The tick shows at once; the reload after it puts back the truth */
  const tick = (task: OnboardingTask, status: TaskStatus) => {
    setData((d) => d && { ...d, checklists: d.checklists.map((c) => ({ ...c, tasks: c.tasks.map((t) => (t.id === task.id ? { ...t, status } : t)) })) });
    return run(() => setTask(task.id, status));
  };

  const all = data?.checklists ?? [];
  const left = (c: Checklist) => ssoDeadline(c, today)?.left ?? Infinity;
  const open = all.filter((c) => !c.closed_at).sort((a, b) => (left(a) === left(b) ? a.start_date.localeCompare(b.start_date) : left(a) - left(b)));
  const closed = all.filter((c) => c.closed_at);
  const late = open.filter((c) => left(c) < 0).length;
  const near = open.filter((c) => left(c) >= 0 && left(c) <= SSO_WARN_DAYS).length;
  const rows = tab === "closed" ? closed : open;

  return (
    <>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-kanit text-2xl font-semibold text-[#17295E] sm:text-[28px]">เช็กลิสต์พนักงานใหม่</h1>
          <p className="text-[15px] text-[#5F6A80]">เอกสารและงานที่ต้องทำเมื่อมีพนักงานเริ่มงาน</p>
        </div>
        {data && (
          <button type="button" className={BTN_ACCENT} onClick={() => setForm({ checklist: null })}>
            <Plus className="h-4 w-4" aria-hidden /> เพิ่มพนักงานใหม่
          </button>
        )}
      </header>

      {error ? (
        <ErrorNote message={error} onRetry={reload} />
      ) : !data ? (
        loading ? <Spinner /> : <p className="rounded-xl bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B4E05]">เช็กลิสต์พนักงานใหม่ยังไม่เปิดใช้งาน (รอติดตั้งฐานข้อมูล)</p>
      ) : (
        <>
          {(late > 0 || near > 0) && (
            <p className={`mb-3 rounded-xl px-4 py-2.5 text-[15px] ${late > 0 ? "bg-[#FCEBEB] text-[#8A1F1F]" : "bg-[#FBF1CF] text-[#6B4E05]"}`}>
              ขึ้นทะเบียนประกันสังคม: {[late > 0 && `เลยกำหนด ${late} คน`, near > 0 && `ครบกำหนดใน ${SSO_WARN_DAYS} วัน ${near} คน`].filter(Boolean).join(" · ")}
            </p>
          )}
          <div className="mb-3 flex w-fit max-w-full flex-wrap gap-1 rounded-[22px] bg-white p-1 shadow-sm">
            {([["open", `กำลังดำเนินการ (${open.length})`], ["closed", `ปิดแล้ว (${closed.length})`], ["items", "รายการมาตรฐาน"]] as [Tab, string][]).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className={`rounded-full px-4 py-1.5 font-kanit text-[14px] focus-visible:outline-2 focus-visible:outline-[#C8A96A] ${tab === key ? "bg-[#17295E] text-white" : "text-[#17295E] hover:bg-[#F1F3F8]"}`}>
                {label}
              </button>
            ))}
          </div>
          {tab === "items" ? (
            <StandardList items={data.items} run={run} />
          ) : (
            <>
              {rows.length === 0 && <p className={`${CARD} text-[#5F6A80]`}>{tab === "closed" ? "ยังไม่มีเช็กลิสต์ที่ปิดแล้ว" : "ไม่มีพนักงานใหม่ที่กำลังดำเนินการ"}</p>}
              <ul className="space-y-3">
                {rows.map((c) => (
                  <ChecklistCard key={c.id} checklist={c} department={data.departments.find((d) => d.id === c.department_id)?.name_th} today={today} run={run} onTick={tick} onEdit={() => setForm({ checklist: c })} onHire={() => setHiring(c)} />
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {form && data && <PersonForm checklist={form.checklist} departments={data.departments} run={run} onClose={() => setForm(null)} />}
      {hiring && <HireDialog checklist={hiring} run={run} onClose={() => setHiring(null)} />}
    </>
  );
}

function Deadline({ checklist, today }: { checklist: Checklist; today: string }) {
  const deadline = ssoDeadline(checklist, today);
  const pill = "rounded-full px-3 py-0.5 text-[13px]";
  if (!deadline) {
    const done = checklist.tasks.find((t) => t.is_sso)?.status === "done";
    return <span className={`${pill} ${done ? "bg-[#E3F6EA] text-[#14532D]" : "bg-[#EEF0F4] text-[#4B5466]"}`}>ประกันสังคม: {done ? "ขึ้นทะเบียนแล้ว" : "ไม่เกี่ยวข้อง"}</span>;
  }
  const { due, left } = deadline;
  const tone = left < 0 ? "bg-[#FCEBEB] text-[#8A1F1F]" : left <= SSO_WARN_DAYS ? "bg-[#FBF1CF] text-[#6B4E05]" : "bg-[#E8ECFB] text-[#26357F]";
  return (
    <span className={`${pill} ${tone}`}>
      ประกันสังคม: {left < 0 ? `เลยกำหนด ${-left} วัน` : left === 0 ? "ครบกำหนดวันนี้" : `เหลือ ${left} วัน`} ({formatDate(due)})
    </span>
  );
}

function ChecklistCard({ checklist: c, department, today, run, onTick, onEdit, onHire }: { checklist: Checklist; department?: string; today: string; run: Run; onTick: (task: OnboardingTask, status: TaskStatus) => Promise<boolean>; onEdit: () => void; onHire: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [confirming, setConfirming] = useState<{ title: string; text: string; label: string; work: () => Promise<void>; done: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const closed = c.closed_at !== null;
  const settled = c.tasks.filter((t) => t.status !== "todo").length;
  const percent = c.tasks.length ? Math.round((settled / c.tasks.length) * 100) : 0;
  const id = `onb-${c.id}`;

  const confirm = async () => {
    if (!confirming) return;
    setBusy(true);
    await run(confirming.work, confirming.done);
    setBusy(false);
    setConfirming(null);
  };

  return (
    <li className={CARD}>
      <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded((v) => !v)} className="flex w-full items-start gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8A96A]">
        <span className="min-w-0 flex-1">
          <span className="block break-words font-kanit text-[17px] font-medium">{c.full_name}</span>
          <span className="block break-words text-[13.5px] text-[#5F6A80]">
            {[c.employee?.employee_code, c.position, department, `${c.start_date > today ? "จะเริ่มงาน" : "เริ่มงาน"} ${formatDate(c.start_date)}`].filter(Boolean).join(" · ")}
          </span>
          <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <Deadline checklist={c} today={today} />
            <span className="text-[13px] text-[#5F6A80]">เสร็จ {settled} จาก {c.tasks.length} ข้อ</span>
          </span>
          <span aria-hidden className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-[#E8ECF4]">
            <span className="block h-full rounded-full bg-[#1E8E5A]" style={{ width: `${percent}%` }} />
          </span>
        </span>
        <ChevronDown className={`mt-1 h-5 w-5 shrink-0 text-[#5F6A80] transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`} aria-hidden />
      </button>

      <div id={id} hidden={!expanded} className="mt-4 border-t border-[#E8ECF4] pt-4">
        {TASK_CATEGORIES.map((category) => {
          const tasks = c.tasks.filter((t) => t.category === category).sort((a, b) => a.sort - b.sort);
          if (tasks.length === 0) return null;
          return (
            <section key={category} className="mb-4" aria-label={TASK_CATEGORY[category]}>
              <h3 className="mb-1 font-kanit text-[15px] text-[#514898]">{TASK_CATEGORY[category]}</h3>
              <ul className="divide-y divide-[#EEF0F6]">
                {tasks.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2">
                    <div className="min-w-[180px] flex-1">
                      <p className="break-words text-[15px]">{t.title}</p>
                      {t.set_at && t.status !== "todo" && (
                        <p className="break-all text-[12.5px] text-[#5F6A80]">
                          {formatDate(new Date(Date.parse(t.set_at) + 7 * 3_600_000).toISOString())} · {t.set_by_email}
                        </p>
                      )}
                    </div>
                    {closed ? (
                      <span className={`rounded-full px-3 py-0.5 text-[13px] ${STATUS_ON[t.status]}`}>{TASK_STATUS[t.status]}</span>
                    ) : (
                      <>
                        <div role="group" aria-label={`สถานะ ${t.title}`} className="flex rounded-full border border-[#D5DBEA] p-0.5">
                          {STATUSES.map((s) => (
                            <button key={s} type="button" aria-pressed={t.status === s} onClick={() => t.status !== s && onTick(t, s)} className={`rounded-full px-3 py-1 text-[13.5px] focus-visible:outline-2 focus-visible:outline-[#C8A96A] ${t.status === s ? STATUS_ON[s] : "hover:bg-[#F1F3F8]"}`}>
                              {TASK_STATUS[s]}
                            </button>
                          ))}
                        </div>
                        {t.is_sso ? (
                          <span aria-hidden className="w-7" />
                        ) : (
                          <button type="button" aria-label={`ลบ ${t.title} ออกจากเช็กลิสต์นี้`} className="rounded-lg p-1.5 text-[#8F98AB] hover:bg-[#FCEBEB] hover:text-[#A3271B] focus-visible:outline-2 focus-visible:outline-[#C8A96A]" onClick={() => setConfirming({ title: "ลบรายการนี้?", text: `“${t.title}” จะหายไปจากเช็กลิสต์ของ ${c.full_name}`, label: "ลบ", work: () => removeTask(t.id), done: "ลบรายการแล้ว" })}>
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        )}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {!closed && <ItemForm id={`${id}-add`} label="เพิ่มรายการเฉพาะคนนี้" onSave={(title, category) => run(() => addTask(c.id, title, category), "เพิ่มรายการแล้ว")} />}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          {closed ? (
            <button type="button" className={BTN_OUTLINE} onClick={() => run(() => closeChecklist(c.id, false), "เปิดเช็กลิสต์อีกครั้งแล้ว")}>เปิดอีกครั้ง</button>
          ) : (
            <>
              <button type="button" className={BTN_ACCENT} disabled={settled < c.tasks.length} onClick={() => run(() => closeChecklist(c.id, true), "ปิดเช็กลิสต์แล้ว")}>ปิดเช็กลิสต์</button>
              {!c.employee && <button type="button" className={BTN_OUTLINE} onClick={onHire}>สร้างข้อมูลพนักงาน</button>}
              <button type="button" className={LINK} onClick={onEdit}>แก้ไขข้อมูล</button>
            </>
          )}
          <button type="button" className={`${LINK} !text-[#A3271B]`} onClick={() => setConfirming({ title: "ลบเช็กลิสต์นี้?", text: `เช็กลิสต์ของ ${c.full_name} และสถานะทุกข้อจะถูกลบถาวร กู้คืนไม่ได้`, label: "ลบถาวร", work: () => deleteChecklist(c.id), done: "ลบเช็กลิสต์แล้ว" })}>
            ลบเช็กลิสต์
          </button>
          {!closed && settled < c.tasks.length && <span className="text-[13px] text-[#5F6A80]">ปิดได้เมื่อไม่มีข้อที่ “รอ”</span>}
        </div>
      </div>
      {confirming && <ConfirmDialog title={confirming.title} text={confirming.text} confirmLabel={confirming.label} busy={busy} onConfirm={confirm} onCancel={() => setConfirming(null)} />}
    </li>
  );
}

/** One line to add or change a point: title and category */
function ItemForm({ id, label, item, onSave, onCancel }: { id: string; label: string; item?: OnboardingItem; onSave: (title: string, category: TaskCategory) => Promise<boolean>; onCancel?: () => void }) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [category, setCategory] = useState<TaskCategory>(item?.category ?? "documents");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const ok = await onSave(title.trim(), category);
    setBusy(false);
    if (ok) setTitle("");
    if (ok) onCancel?.();
  };
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim() && !busy) save();
      }}
    >
      <input id={id} aria-label={label} placeholder={label} className={`${PILL} !w-auto min-w-[200px] flex-1`} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      <select aria-label={`หมวดของรายการ: ${label}`} className={`${PILL} !w-auto`} value={category} onChange={(e) => setCategory(e.target.value as TaskCategory)}>
        {TASK_CATEGORIES.map((c) => (
          <option key={c} value={c}>{TASK_CATEGORY[c]}</option>
        ))}
      </select>
      <button type="submit" className={BTN_OUTLINE} disabled={busy || !title.trim()}>{item ? "บันทึก" : "เพิ่ม"}</button>
      {onCancel && <button type="button" className={LINK} onClick={onCancel}>ยกเลิก</button>}
    </form>
  );
}

function StandardList({ items, run }: { items: OnboardingItem[]; run: Run }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<OnboardingItem | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <section className={CARD} aria-label="รายการมาตรฐาน">
      <p className="mb-3 text-[14px] text-[#5F6A80]">พนักงานใหม่ทุกคนเริ่มจากรายการนี้ การแก้ไขมีผลกับเช็กลิสต์ที่เปิดหลังจากนี้เท่านั้น</p>
      {TASK_CATEGORIES.map((category) => {
        const list = items.filter((i) => i.category === category);
        if (list.length === 0) return null;
        return (
          <div key={category} className="mb-4">
            <h2 className="mb-1 font-kanit text-[15px] text-[#514898]">{TASK_CATEGORY[category]}</h2>
            <ul className="divide-y divide-[#EEF0F6]">
              {list.map((i) => (
                <li key={i.id} className="py-2">
                  {editing === i.id ? (
                    <ItemForm id={`item-${i.id}`} label="ชื่อรายการ" item={i} onSave={(title, cat) => run(() => saveItem(i.id, title, cat), "บันทึกแล้ว")} onCancel={() => setEditing(null)} />
                  ) : (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="min-w-[180px] flex-1 break-words text-[15px]">{i.title}</span>
                      {i.is_sso ? (
                        <span className="text-[13px] text-[#5F6A80]">มีกำหนด 30 วัน แก้ไขหรือลบไม่ได้</span>
                      ) : (
                        <>
                          <button type="button" className={LINK} aria-label={`แก้ไข ${i.title}`} onClick={() => setEditing(i.id)}>แก้ไข</button>
                          <button type="button" className={`${LINK} !text-[#A3271B]`} aria-label={`ลบ ${i.title}`} onClick={() => setRemoving(i)}>ลบ</button>
                        </>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <ItemForm id="item-new" label="เพิ่มรายการมาตรฐาน" onSave={(title, category) => run(() => saveItem(null, title, category), "เพิ่มรายการแล้ว")} />
      {removing && (
        <ConfirmDialog
          title="ลบรายการมาตรฐานนี้?"
          text={`“${removing.title}” จะไม่อยู่ในเช็กลิสต์ใหม่ เช็กลิสต์ที่เปิดไว้แล้วไม่เปลี่ยน`}
          confirmLabel="ลบ"
          busy={busy}
          onConfirm={async () => {
            setBusy(true);
            await run(() => removeItem(removing.id), "ลบรายการแล้ว");
            setBusy(false);
            setRemoving(null);
          }}
          onCancel={() => setRemoving(null)}
        />
      )}
    </section>
  );
}

/** The employee record, filled in from the checklist; the two are linked once it is saved */
function HireDialog({ checklist: c, run, onClose }: { checklist: Checklist; run: Run; onClose: () => void }) {
  const { data, error, loading, reload } = useLoad(fetchStaff);
  if (!data) {
    return (
      <Modal title="เพิ่มพนักงาน" onClose={onClose}>
        {error ? <ErrorNote message={error} onRetry={reload} /> : loading ? <Spinner /> : <p className="text-[15px]">หน้าจัดการพนักงานยังไม่เปิดใช้งาน (รอติดตั้งฐานข้อมูล)</p>}
      </Modal>
    );
  }
  return (
    <StaffFormDialog
      member={null}
      data={data}
      start={{ nameTh: c.full_name, position: c.position ?? "", departmentId: c.department_id ?? "", hireDate: c.start_date }}
      onClose={onClose}
      onSaved={async (employeeCode) => {
        await run(
          () => saveChecklist(c.id, { fullName: c.full_name, position: c.position ?? "", departmentId: c.department_id ?? "", startDate: c.start_date, employeeCode }),
          `เพิ่มพนักงาน ${employeeCode} และเชื่อมกับเช็กลิสต์แล้ว`,
        );
        onClose();
      }}
    />
  );
}

function PersonForm({ checklist, departments, run, onClose }: { checklist: Checklist | null; departments: OnboardingData["departments"]; run: Run; onClose: () => void }) {
  const [fullName, setFullName] = useState(checklist?.full_name ?? "");
  const [position, setPosition] = useState(checklist?.position ?? "");
  const [departmentId, setDepartmentId] = useState(checklist?.department_id ?? "");
  const [startDate, setStartDate] = useState(checklist?.start_date ?? "");
  const [employeeCode, setEmployeeCode] = useState(checklist?.employee?.employee_code ?? "");
  const [errors, setErrors] = useState<{ name?: string; start?: string }>({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const found = { name: fullName.trim() ? "" : "กรุณากรอกชื่อ-สกุล", start: startDate ? "" : "กรุณาเลือกวันเริ่มงาน" };
    setErrors(found);
    if (found.name || found.start) return;
    setBusy(true);
    const ok = await run(() => saveChecklist(checklist?.id ?? null, { fullName: fullName.trim(), position: position.trim(), departmentId, startDate, employeeCode: employeeCode.trim() }), checklist ? "บันทึกแล้ว" : "เปิดเช็กลิสต์แล้ว");
    if (ok) onClose();
    else setBusy(false);
  };

  return (
    <Modal title={checklist ? "แก้ไขข้อมูลพนักงานใหม่" : "เพิ่มพนักงานใหม่"} wide onClose={() => !busy && onClose()}>
      <div className="space-y-4">
        <Field id="onb-name" label="ชื่อ-สกุล" required error={errors.name}>
          <input id="onb-name" className={PILL} maxLength={160} autoComplete="off" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="onb-position" label="ตำแหน่ง">
            <input id="onb-position" className={PILL} maxLength={120} autoComplete="off" value={position} onChange={(e) => setPosition(e.target.value)} />
          </Field>
          <Field id="onb-department" label="แผนก">
            <select id="onb-department" className={PILL} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">ไม่ระบุ</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name_th}</option>
              ))}
            </select>
          </Field>
          <Field id="onb-start" label="วันเริ่มงาน" required error={errors.start}>
            <DateField id="onb-start" label="เลือกวันที่" value={startDate} onChange={setStartDate} invalid={Boolean(errors.start)} />
          </Field>
          <Field id="onb-code" label="รหัสพนักงาน (ถ้ามีแล้ว)">
            <input id="onb-code" className={PILL} maxLength={30} autoComplete="off" placeholder="เช่น 330388" value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} />
          </Field>
        </div>
        <p className="rounded-xl bg-[#EEF1F8] px-4 py-2.5 text-[14px]">ระบบเก็บแค่สถานะของงาน ห้ามใส่เลขบัตรประชาชน เลขบัญชี หรือข้อมูลสุขภาพในช่องใด ๆ</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={BTN_OUTLINE} onClick={onClose} disabled={busy}>ปิด</button>
          <button type="button" className={BTN_ACCENT} onClick={save} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {checklist ? "บันทึก" : "เปิดเช็กลิสต์"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
