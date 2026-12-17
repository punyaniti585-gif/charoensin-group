"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Copy, Eye, Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { errorText, getSupabase } from "@/lib/admin/supabase";
import { fieldErrors, positionEditSchema, positionSchema } from "@/lib/admin/schemas";
import { COMPANY_KEYS, formatDate, type CompanyKey, type JobPositionRow } from "@/lib/admin/types";
import { useAdmin } from "./AdminShell";
import { Badge, Card, ConfirmDialog, Drawer, EmptyState, ErrorNote, Field, PageHeader, TableSkeleton, btnDanger, btnGhost, btnPrimary, inputCls, tableCls, errorSummary, revealFirstError, useLoad, useToast } from "./ui";

/* job_positions (003). The public site lists rows where published = true,
   ordered by sort_order. The table has one text per field (no separate
   Thai / English columns) — write each field in the language the post uses. */

/** /admin/careers/positions */
export default function PositionsPanel() {
  const { userId, isAdmin, readOnly } = useAdmin();
  const toast = useToast();
  const load = useCallback(async () => {
    const { data, error } = await getSupabase().from("job_positions").select("*").order("sort_order", { ascending: true }).order("posted_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as JobPositionRow[];
  }, []);

  const { data, error, loading, reload, setData } = useLoad(load);
  const [editing, setEditing] = useState<JobPositionRow | "new" | null>(null);
  /** The position a new one is being copied from (opens the "add" form already filled in) */
  const [copyOf, setCopyOf] = useState<JobPositionRow | null>(null);
  const [deleting, setDeleting] = useState<JobPositionRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);

  const upsertLocal = (row: JobPositionRow) =>
    setData((list) => (list.some((p) => p.id === row.id) ? list.map((p) => (p.id === row.id ? row : p)) : [...list, row]).sort((a, b) => a.sort_order - b.sort_order));

  const toggle = async (row: JobPositionRow) => {
    setToggling(row.id);
    const { data: saved, error: err } = await getSupabase()
      .from("job_positions")
      .update({ published: !row.published, updated_by: userId })
      .eq("id", row.id)
      .select()
      .single();
    setToggling(null);
    if (err) return toast(false, errorText(err));
    upsertLocal(saved as JobPositionRow);
    toast(true, `${row.published ? "ปิดรับสมัคร" : "เปิดรับสมัคร"}ตำแหน่ง ${row.title} แล้ว`);
  };


  /** Row-level delete. `.select()` returns the deleted rows — none back means row level security refused it. */
  const remove = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    const { data: gone, error: err } = await getSupabase().from("job_positions").delete().eq("id", deleting.id).select("id");
    setDeleteBusy(false);
    const target = deleting;
    setDeleting(null);
    if (err) return toast(false, errorText(err));
    if (!gone || gone.length === 0) return toast(false, "ลบไม่สำเร็จ — เฉพาะผู้ดูแลระบบเท่านั้นที่ลบตำแหน่งงานได้ หรือรายการถูกลบไปแล้ว");
    setData((list) => list.filter((r) => r.id !== target.id));
    toast(true, `ลบตำแหน่ง ${target.title} แล้ว`);
  };

  return (
    <>
      <PageHeader
        title="ตำแหน่งงาน"
        description="ตำแหน่งที่ “เปิดรับ” จะแสดงบนหน้าร่วมงานกับเราทันที โดยไม่ต้อง build เว็บใหม่"
        actions={
          !readOnly && (
            <button type="button" className={btnPrimary} onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" aria-hidden /> เพิ่มตำแหน่งงาน
            </button>
          )
        }
      />

      {error && (
        <div className="mb-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton columns={5} rows={4} />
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
                    <span className="sr-only">จัดการ</span>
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
                      <p className="text-sm text-[#0F172A]/55">{p.company_name}</p>
                      <p className="text-[13px] text-[#0F172A]/40">{p.slug}</p>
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
                        disabled={readOnly || toggling === p.id}
                        onClick={() => toggle(p)}
                        className={`relative h-7 w-12 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-60 ${
                          p.published ? "bg-[#D4AF37]" : "bg-[#D9D3C3]"
                        }`}
                      >
                        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${p.published ? "left-[22px]" : "left-0.5"}`} />
                      </button>
                    </td>
                    <td className={`${tableCls.td} text-right`}>
                      <div className="flex flex-wrap justify-end gap-2">
                        {!readOnly && (
                          <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={() => setCopyOf(p)} title="สร้างตำแหน่งใหม่จากข้อมูลของตำแหน่งนี้">
                            <Copy className="h-4 w-4" aria-hidden /> คัดลอก
                          </button>
                        )}
                        <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={() => setEditing(p)}>
                          {readOnly ? <Eye className="h-4 w-4" aria-hidden /> : <Pencil className="h-4 w-4" aria-hidden />} {readOnly ? "ดู" : "แก้ไข"}
                        </button>
                        {/* Deleting a position is admin-only in the database (policy "positions: admin delete") */}
                        {isAdmin && (
                          <button type="button" className={`${btnDanger} px-3 py-1.5 text-sm`} onClick={() => setDeleting(p)} aria-label={`ลบตำแหน่ง ${p.title}`}>
                            <Trash2 className="h-4 w-4" aria-hidden /> ลบ
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {copyOf && (
        <PositionForm
          key={`copy-${copyOf.id}`}
          row={null}
          seed={copyOf}
          takenSlugs={(data ?? []).map((p) => p.slug)}
          nextOrder={Math.max(0, ...(data ?? []).map((p) => p.sort_order)) + 10}
          onClose={() => setCopyOf(null)}
          onSaved={(row) => {
            upsertLocal(row);
            setCopyOf(null);
            toast(true, `สร้างตำแหน่ง ${row.title} จากสำเนาแล้ว — สถานะเริ่มต้นคือปิดรับสมัคร`);
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog title="ลบตำแหน่งงานนี้ถาวร?" busy={deleteBusy} onConfirm={remove} onCancel={() => setDeleting(null)}>
          ตำแหน่ง “{deleting.title}” จะถูกลบออกจากฐานข้อมูลและหน้าร่วมงานกับเรา กู้คืนไม่ได้ ใบสมัครที่ส่งเข้ามาแล้วยังอยู่ในหน้าใบสมัครงาน หากต้องการเพียงซ่อนชั่วคราว ให้ปิดรับสมัครแทน
        </ConfirmDialog>
      )}

      {editing && (
        <PositionForm
          key={editing === "new" ? "new" : editing.id}
          row={editing === "new" ? null : editing}
          nextOrder={Math.max(0, ...(data ?? []).map((p) => p.sort_order)) + 10}
          onClose={() => setEditing(null)}
          onSaved={(row) => {
            upsertLocal(row);
            setEditing(null);
            toast(true, `บันทึกตำแหน่ง ${row.title} แล้ว`);
          }}
        />
      )}
    </>
  );
}

/** "sales-officer" → "sales-officer-copy", then "-copy-2", … (within the 80 characters a slug may have) */
/** Field names for the error toast */
const FIELD_LABELS: Record<string, string> = {
  title: "ชื่อตำแหน่ง",
  slug: "Slug",
  company_key: "กลุ่มบริษัท",
  company_name: "ชื่อบริษัทที่แสดง",
  employment_type: "ประเภทการจ้าง",
  experience: "ประสบการณ์",
  education: "วุฒิการศึกษา",
  salary: "เงินเดือน",
  location: "สถานที่ปฏิบัติงาน",
  work_hours: "เวลาทำงาน",
  headcount: "จำนวนที่รับ",
  map_query: "คำค้นแผนที่",
  responsibilities: "หน้าที่ความรับผิดชอบ",
  qualifications: "คุณสมบัติผู้สมัคร",
  about: "เกี่ยวกับบริษัท",
  posted_at: "วันที่ประกาศ",
  sort_order: "ลำดับการแสดง",
  urgent: "ป้ายด่วน",
  published: "เปิดรับสมัคร",
};

function copySlug(slug: string, taken: string[]): string {
  const base = `${slug.replace(/-copy(-\d+)?$/, "").slice(0, 70)}-copy`;
  for (let n = 1; n < 100; n++) {
    const next = n === 1 ? base : `${base}-${n}`;
    if (!taken.includes(next)) return next;
  }
  return base;
}

function PositionForm({
  row,
  seed,
  takenSlugs = [],
  nextOrder,
  onClose,
  onSaved,
}: {
  /** The position being edited; null = a new one */
  row: JobPositionRow | null;
  /** New position only: start from a copy of this one (closed, today's date, last in the order) */
  seed?: JobPositionRow;
  takenSlugs?: string[];
  nextOrder: number;
  onClose: () => void;
  onSaved: (row: JobPositionRow) => void;
}) {
  const from = row ?? seed;
  const { userId, readOnly } = useAdmin();
  const toast = useToast();
  const [f, setF] = useState({
    slug: row?.slug ?? (seed ? copySlug(seed.slug, takenSlugs) : ""),
    title: row?.title ?? (seed ? `${seed.title} (สำเนา)`.slice(0, 200) : ""),
    company_key: (from?.company_key ?? "csh") as CompanyKey,
    company_name: from?.company_name ?? "",
    urgent: from?.urgent ?? false,
    employment_type: from?.employment_type ?? "",
    experience: from?.experience ?? "",
    education: from?.education ?? "",
    salary: from?.salary ?? "",
    location: from?.location ?? "",
    work_hours: from?.work_hours ?? "",
    map_query: from?.map_query ?? "",
    responsibilities: (from?.responsibilities ?? []).join("\n"),
    qualifications: (from?.qualifications ?? []).join("\n"),
    about: from?.about ?? "",
    headcount: from?.headcount ? String(from.headcount) : "",
    posted_at: row?.posted_at ?? new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }),
    sort_order: String(row?.sort_order ?? nextOrder),
    published: row?.published ?? false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => setF((s) => ({ ...s, [key]: value }));
  const text = (key: "title" | "company_name" | "employment_type" | "experience" | "education" | "salary" | "location" | "work_hours" | "map_query", max: number, placeholder?: string) => (
    <input
      value={f[key]}
      onChange={(e) => set(key, e.target.value)}
      maxLength={max}
      placeholder={placeholder}
      aria-invalid={errors[key] ? true : undefined}
      className={inputCls}
    />
  );
  /** A group the row carries that this form does not list (e.g. added in the database first) stays visible */
  const companyOptions = COMPANY_KEYS.some((c) => c.value === f.company_key)
    ? COMPANY_KEYS
    : [...COMPANY_KEYS, { value: f.company_key, label: `${f.company_key} (ไม่รู้จัก — เลือกใหม่)` }];

  /** positionSchema sanitises and applies the same rules as the CHECK constraints in 003 / 014 */
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (readOnly) return;
    // The slug of an existing row is never sent again, so it is not checked again either
    const parsed = row ? positionEditSchema.safeParse(f) : positionSchema.safeParse(f);
    if (!parsed.success) {
      const errs = fieldErrors(parsed.error);
      setErrors(errs);
      toast(false, errorSummary(errs, FIELD_LABELS));
      revealFirstError("position-form");
      return;
    }
    setErrors({});
    const { headcount, ...rest } = parsed.data;
    const { slug, ...fields } = { slug: f.slug, ...rest };
    // headcount is sent only when set or changed, so saving still works before migration 014 is run
    const sendHeadcount = headcount !== null || (row?.headcount ?? null) !== null;
    const payload = { ...fields, ...(sendHeadcount ? { headcount } : {}), updated_by: userId };

    setSaving(true);
    const table = getSupabase().from("job_positions");
    // The slug is set once, on insert — applications and page links refer to it
    const { data, error } = row ? await table.update(payload).eq("id", row.id).select().single() : await table.insert({ ...payload, slug }).select().single();
    setSaving(false);
    if (error) return toast(false, errorText(error));
    onSaved(data as JobPositionRow);
  };

  return (
    <Drawer
      title={readOnly ? "รายละเอียดตำแหน่งงาน" : row ? "แก้ไขตำแหน่งงาน" : seed ? "คัดลอกตำแหน่งงาน" : "เพิ่มตำแหน่งงาน"}
      subtitle={row?.title ?? (seed ? `สำเนาจาก ${seed.title} — ตรวจชื่อและ Slug แล้วกดบันทึก` : undefined)}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>
            {readOnly ? "ปิด" : "ยกเลิก"}
          </button>
          {!readOnly && (
            <button type="submit" form="position-form" className={btnPrimary} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
              บันทึก
            </button>
          )}
        </>
      }
    >
      <form id="position-form" onSubmit={submit} noValidate>
        <fieldset disabled={readOnly} className="min-w-0 space-y-4">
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
          <Field label="กลุ่มบริษัท *" error={errors.company_key} hint="ใช้กับตัวกรองบนหน้าเว็บ">
            <select value={f.company_key} onChange={(e) => set("company_key", e.target.value as CompanyKey)} className={inputCls}>
              {companyOptions.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="ชื่อบริษัทที่แสดง *" error={errors.company_name}>
            {text("company_name", 200, "บริษัท … จำกัด")}
          </Field>
          <Field label="ประเภทการจ้าง" error={errors.employment_type}>{text("employment_type", 80, "งานประจำ")}</Field>
          <Field label="ประสบการณ์" error={errors.experience}>{text("experience", 80, "1 - 5 ปี")}</Field>
          <Field label="วุฒิการศึกษา" error={errors.education}>{text("education", 120, "ปริญญาตรีขึ้นไป")}</Field>
          <Field label="เงินเดือน" error={errors.salary}>{text("salary", 160)}</Field>
          <Field label="สถานที่ปฏิบัติงาน" error={errors.location}>{text("location", 240)}</Field>
          <Field label="เวลาทำงาน" error={errors.work_hours}>{text("work_hours", 160)}</Field>
          <Field label="จำนวนที่รับ (อัตรา)" error={errors.headcount} hint="เว้นว่างได้ถ้าไม่ระบุ">
            <input value={f.headcount} onChange={(e) => set("headcount", e.target.value.replace(/\D/g, ""))} inputMode="numeric" maxLength={3} placeholder="1" className={inputCls} />
          </Field>
        </div>

        <Field label="คำค้นแผนที่ (Google Maps)" error={errors.map_query} hint="ชื่อหรือที่อยู่สำหรับปักหมุดแผนที่ในหน้าตำแหน่งงาน">
          {text("map_query", 300)}
        </Field>
        <Field label="หน้าที่ความรับผิดชอบ" error={errors.responsibilities} hint="หนึ่งบรรทัดต่อหนึ่งข้อ">
          <textarea value={f.responsibilities} onChange={(e) => set("responsibilities", e.target.value)} rows={5} className={inputCls} />
        </Field>
        <Field label="คุณสมบัติผู้สมัคร" error={errors.qualifications} hint="หนึ่งบรรทัดต่อหนึ่งข้อ">
          <textarea value={f.qualifications} onChange={(e) => set("qualifications", e.target.value)} rows={5} className={inputCls} />
        </Field>
        <Field label="เกี่ยวกับบริษัท / รายละเอียดเพิ่มเติม" error={errors.about}>
          <textarea value={f.about} onChange={(e) => set("about", e.target.value)} rows={4} maxLength={4000} className={inputCls} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="วันที่ประกาศ" error={errors.posted_at}>
            <input type="date" value={f.posted_at} onChange={(e) => set("posted_at", e.target.value)} className={inputCls} />
          </Field>
          <Field label="ลำดับการแสดง" error={errors.sort_order} hint="เลขน้อยแสดงก่อน">
            <input inputMode="numeric" value={f.sort_order} onChange={(e) => set("sort_order", e.target.value)} className={inputCls} />
          </Field>
        </div>

        <div className="space-y-2 rounded-2xl border border-[#D4AF37]/25 bg-white p-4">
          <label className="flex items-center gap-3 text-[15px]">
            <input type="checkbox" checked={f.urgent} onChange={(e) => set("urgent", e.target.checked)} className="h-4 w-4 accent-[#D4AF37]" />
            ติดป้าย “ด่วน”
          </label>
          <label className="flex items-center gap-3 text-[15px]">
            <input type="checkbox" checked={f.published} onChange={(e) => set("published", e.target.checked)} className="h-4 w-4 accent-[#D4AF37]" />
            เปิดรับสมัคร (แสดงบนหน้าเว็บไซต์)
          </label>
        </div>
        </fieldset>
      </form>
    </Drawer>
  );
}
