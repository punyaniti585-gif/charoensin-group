"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Loader2, Pencil, Plus, Save } from "lucide-react";
import { errorText, getSupabase } from "@/lib/admin/supabase";
import { COMPANY_KEYS, formatDate, type CompanyKey, type JobPositionRow } from "@/lib/admin/types";
import { useAdmin } from "./AdminShell";
import { Badge, Card, Drawer, EmptyState, ErrorNote, Field, Spinner, btnGhost, btnPrimary, inputCls, tableCls, useLoad } from "./ui";

/* job_positions (003). The public site lists rows where published = true,
   ordered by sort_order. The table has one text per field (no separate
   Thai / English columns) — write each field in the language the post uses. */

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,79}$/;

export default function PositionsPanel() {
  const { userId } = useAdmin();
  const load = useCallback(async () => {
    const { data, error } = await getSupabase().from("job_positions").select("*").order("sort_order", { ascending: true }).order("posted_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as JobPositionRow[];
  }, []);

  const { data, error, loading, reload, setData } = useLoad(load);
  const [editing, setEditing] = useState<JobPositionRow | "new" | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const upsertLocal = (row: JobPositionRow) =>
    setData((list) => (list.some((p) => p.id === row.id) ? list.map((p) => (p.id === row.id ? row : p)) : [...list, row]).sort((a, b) => a.sort_order - b.sort_order));

  const toggle = async (row: JobPositionRow) => {
    setToggling(row.id);
    setToggleError(null);
    const { data: saved, error: err } = await getSupabase()
      .from("job_positions")
      .update({ published: !row.published, updated_by: userId })
      .eq("id", row.id)
      .select()
      .single();
    setToggling(null);
    if (err) return setToggleError(errorText(err));
    upsertLocal(saved as JobPositionRow);
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[15px] text-[#111e46]/60">ตำแหน่งที่ “เปิดรับ” จะแสดงบนหน้าร่วมงานกับเราทันที โดยไม่ต้อง build เว็บใหม่</p>
        <button type="button" className={btnPrimary} onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" aria-hidden /> เพิ่มตำแหน่งงาน
        </button>
      </div>

      {(error || toggleError) && (
        <div className="mb-4">
          <ErrorNote message={error ?? toggleError ?? ""} onRetry={error ? reload : undefined} />
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <Spinner />
        ) : !data ? null : data.length === 0 ? (
          <EmptyState title="ยังไม่มีตำแหน่งงาน" hint="กด “เพิ่มตำแหน่งงาน” เพื่อสร้างประกาศแรก" />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>ลำดับ</th>
                  <th className={tableCls.th}>ตำแหน่ง</th>
                  <th className={tableCls.th}>วันที่ประกาศ</th>
                  <th className={tableCls.th}>สถานะ</th>
                  <th className={tableCls.th}>เปิด / ปิดรับสมัคร</th>
                  <th className={tableCls.th}>
                    <span className="sr-only">แก้ไข</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((p) => (
                  <tr key={p.id}>
                    <td className={`${tableCls.td} font-garamond text-[16px]`}>{p.sort_order}</td>
                    <td className={tableCls.td}>
                      <p className="flex flex-wrap items-center gap-2">
                        {p.title}
                        {p.urgent && <Badge tone="red">ด่วน</Badge>}
                      </p>
                      <p className="text-sm text-[#111e46]/55">{p.company_name}</p>
                      <p className="text-[13px] text-[#111e46]/40">{p.slug}</p>
                    </td>
                    <td className={`${tableCls.td} whitespace-nowrap text-sm`}>{formatDate(p.posted_at)}</td>
                    <td className={tableCls.td}>
                      <Badge tone={p.published ? "green" : "gray"}>{p.published ? "เปิดรับ" : "ปิดรับ"}</Badge>
                    </td>
                    <td className={tableCls.td}>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={p.published}
                        aria-label={`${p.published ? "ปิด" : "เปิด"}รับสมัครตำแหน่ง ${p.title}`}
                        disabled={toggling === p.id}
                        onClick={() => toggle(p)}
                        className={`relative h-7 w-12 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-60 ${
                          p.published ? "bg-[#D4AF37]" : "bg-[#D9D3C3]"
                        }`}
                      >
                        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${p.published ? "left-[22px]" : "left-0.5"}`} />
                      </button>
                    </td>
                    <td className={`${tableCls.td} text-right`}>
                      <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={() => setEditing(p)}>
                        <Pencil className="h-4 w-4" aria-hidden /> แก้ไข
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && (
        <PositionForm
          key={editing === "new" ? "new" : editing.id}
          row={editing === "new" ? null : editing}
          nextOrder={Math.max(0, ...(data ?? []).map((p) => p.sort_order)) + 10}
          onClose={() => setEditing(null)}
          onSaved={(row) => {
            upsertLocal(row);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

const lines = (v: string) =>
  v
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
const orNull = (v: string) => v.trim() || null;

function PositionForm({ row, nextOrder, onClose, onSaved }: { row: JobPositionRow | null; nextOrder: number; onClose: () => void; onSaved: (row: JobPositionRow) => void }) {
  const { userId } = useAdmin();
  const [f, setF] = useState({
    slug: row?.slug ?? "",
    title: row?.title ?? "",
    company_key: (row?.company_key ?? "csh") as CompanyKey,
    company_name: row?.company_name ?? "",
    urgent: row?.urgent ?? false,
    employment_type: row?.employment_type ?? "",
    experience: row?.experience ?? "",
    education: row?.education ?? "",
    salary: row?.salary ?? "",
    location: row?.location ?? "",
    work_hours: row?.work_hours ?? "",
    map_query: row?.map_query ?? "",
    responsibilities: (row?.responsibilities ?? []).join("\n"),
    qualifications: (row?.qualifications ?? []).join("\n"),
    about: row?.about ?? "",
    eservice_url: row?.eservice_url ?? "",
    posted_at: row?.posted_at ?? new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }),
    sort_order: String(row?.sort_order ?? nextOrder),
    published: row?.published ?? false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => setF((s) => ({ ...s, [key]: value }));
  const text = (key: "title" | "company_name" | "employment_type" | "experience" | "education" | "salary" | "location" | "work_hours" | "map_query" | "eservice_url", max: number, placeholder?: string) => (
    <input value={f[key]} onChange={(e) => set(key, e.target.value)} maxLength={max} placeholder={placeholder} className={inputCls} />
  );

  /** Same rules as the CHECK constraints in 003 */
  const validate = () => {
    const e: Record<string, string> = {};
    if (!row && !SLUG_RE.test(f.slug)) e.slug = "ใช้ a–z, 0–9 และขีดกลาง (-) ยาว 2–80 ตัวอักษร ขึ้นต้นด้วยตัวอักษรหรือตัวเลข";
    const title = f.title.trim().length;
    if (title < 2 || title > 200) e.title = "กรอกชื่อตำแหน่ง 2–200 ตัวอักษร";
    const company = f.company_name.trim().length;
    if (company < 2 || company > 200) e.company_name = "กรอกชื่อบริษัท 2–200 ตัวอักษร";
    if (f.eservice_url.trim() && !/^https:\/\//.test(f.eservice_url.trim())) e.eservice_url = "ลิงก์ต้องขึ้นต้นด้วย https://";
    if (f.about.length > 4000) e.about = "ไม่เกิน 4,000 ตัวอักษร";
    if (!/^-?\d{1,6}$/.test(f.sort_order.trim())) e.sort_order = "กรอกเป็นตัวเลขจำนวนเต็ม";
    if (f.posted_at && !/^\d{4}-\d{2}-\d{2}$/.test(f.posted_at)) e.posted_at = "วันที่ไม่ถูกต้อง";
    return e;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const found = validate();
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;

    const payload = {
      title: f.title.trim(),
      company_key: f.company_key,
      company_name: f.company_name.trim(),
      urgent: f.urgent,
      employment_type: orNull(f.employment_type),
      experience: orNull(f.experience),
      education: orNull(f.education),
      salary: orNull(f.salary),
      location: orNull(f.location),
      work_hours: orNull(f.work_hours),
      map_query: orNull(f.map_query),
      responsibilities: lines(f.responsibilities),
      qualifications: lines(f.qualifications),
      about: orNull(f.about),
      eservice_url: orNull(f.eservice_url),
      posted_at: f.posted_at || null,
      sort_order: Number(f.sort_order),
      published: f.published,
      updated_by: userId,
    };

    setSaving(true);
    const table = getSupabase().from("job_positions");
    const { data, error } = row
      ? await table.update(payload).eq("id", row.id).select().single()
      : await table.insert({ ...payload, slug: f.slug }).select().single();
    setSaving(false);
    if (error) return setFailure(errorText(error));
    onSaved(data as JobPositionRow);
  };

  return (
    <Drawer
      title={row ? "แก้ไขตำแหน่งงาน" : "เพิ่มตำแหน่งงาน"}
      subtitle={row?.title}
      onClose={onClose}
      footer={
        <>
          {failure && <span className="mr-auto max-w-[60%] text-sm text-[#A3271B]">{failure}</span>}
          <button type="button" className={btnGhost} onClick={onClose}>
            ยกเลิก
          </button>
          <button type="submit" form="position-form" className={btnPrimary} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
            บันทึก
          </button>
        </>
      }
    >
      <form id="position-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="ชื่อตำแหน่ง *" error={errors.title} hint="ตารางมีช่องชื่อตำแหน่งช่องเดียว — พิมพ์ภาษาไทยหรืออังกฤษตามประกาศ">
          {text("title", 200)}
        </Field>
        <Field
          label="Slug (ใช้ใน URL) *"
          error={errors.slug}
          hint={row ? "แก้ไขไม่ได้ เพราะใบสมัครและลิงก์หน้าเว็บอ้างถึงค่านี้" : "เช่น sales-coordinator — ตั้งแล้วเปลี่ยนภายหลังไม่ได้"}
        >
          <input value={f.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} maxLength={80} disabled={Boolean(row)} className={inputCls} placeholder="position-name" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="กลุ่มบริษัท *" hint="ใช้กับตัวกรองบนหน้าเว็บ">
            <select value={f.company_key} onChange={(e) => set("company_key", e.target.value as CompanyKey)} className={inputCls}>
              {COMPANY_KEYS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="ชื่อบริษัทที่แสดง *" error={errors.company_name}>
            {text("company_name", 200, "บริษัท … จำกัด")}
          </Field>
          <Field label="ประเภทการจ้าง">{text("employment_type", 80, "งานประจำ")}</Field>
          <Field label="ประสบการณ์">{text("experience", 80, "1 - 5 ปี")}</Field>
          <Field label="วุฒิการศึกษา">{text("education", 120, "ปริญญาตรีขึ้นไป")}</Field>
          <Field label="เงินเดือน">{text("salary", 160)}</Field>
          <Field label="สถานที่ปฏิบัติงาน">{text("location", 240)}</Field>
          <Field label="เวลาทำงาน">{text("work_hours", 160)}</Field>
        </div>

        <Field label="คำค้นแผนที่ (Google Maps)" hint="ชื่อหรือที่อยู่สำหรับปักหมุดแผนที่ในหน้าตำแหน่งงาน">
          {text("map_query", 300)}
        </Field>
        <Field label="หน้าที่ความรับผิดชอบ" hint="หนึ่งบรรทัดต่อหนึ่งข้อ">
          <textarea value={f.responsibilities} onChange={(e) => set("responsibilities", e.target.value)} rows={5} className={inputCls} />
        </Field>
        <Field label="คุณสมบัติผู้สมัคร" hint="หนึ่งบรรทัดต่อหนึ่งข้อ">
          <textarea value={f.qualifications} onChange={(e) => set("qualifications", e.target.value)} rows={5} className={inputCls} />
        </Field>
        <Field label="เกี่ยวกับบริษัท / รายละเอียดเพิ่มเติม" error={errors.about}>
          <textarea value={f.about} onChange={(e) => set("about", e.target.value)} rows={4} maxLength={4000} className={inputCls} />
        </Field>
        <Field label="ลิงก์ E-Service (ถ้ามี)" error={errors.eservice_url}>
          {text("eservice_url", 500, "https://")}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="วันที่ประกาศ" error={errors.posted_at}>
            <input type="date" value={f.posted_at} onChange={(e) => set("posted_at", e.target.value)} className={inputCls} />
          </Field>
          <Field label="ลำดับการแสดง" error={errors.sort_order} hint="เลขน้อยแสดงก่อน">
            <input inputMode="numeric" value={f.sort_order} onChange={(e) => set("sort_order", e.target.value)} className={inputCls} />
          </Field>
        </div>

        <div className="space-y-2 rounded-2xl border border-[#EADFC6] bg-white p-4">
          <label className="flex items-center gap-3 text-[15px]">
            <input type="checkbox" checked={f.urgent} onChange={(e) => set("urgent", e.target.checked)} className="h-4 w-4 accent-[#D4AF37]" />
            ติดป้าย “ด่วน”
          </label>
          <label className="flex items-center gap-3 text-[15px]">
            <input type="checkbox" checked={f.published} onChange={(e) => set("published", e.target.checked)} className="h-4 w-4 accent-[#D4AF37]" />
            เปิดรับสมัคร (แสดงบนหน้าเว็บไซต์)
          </label>
        </div>
      </form>
    </Drawer>
  );
}
