"use client";

import { useCallback, useMemo, useState } from "react";
import { Download, FileSpreadsheet, FileText, Loader2, Save, Search } from "lucide-react";
import { logAccess } from "@/lib/admin/audit";
import { downloadCsv } from "@/lib/admin/csv";
import { errorText, getSupabase } from "@/lib/admin/supabase";
import { PUBLIC_NOTE_MAX, fieldErrors, handlingSchema, publicNoteSchema } from "@/lib/admin/schemas";
import { APPLICATION_STATUSES, RESUME_BUCKET, formatDateTime, statusOf, type JobApplicationRow } from "@/lib/admin/types";
import { refreshBadges, useAdmin } from "./AdminShell";
import { Badge, Card, Detail, Drawer, EmptyState, ErrorNote, Field, PageHeader, TableSkeleton, btnGhost, btnPrimary, inputCls, tableCls, errorSummary, revealFirstError, useLoad, useToast } from "./ui";

const applicationSchema = handlingSchema(
  APPLICATION_STATUSES.map((s) => s.value),
  4000,
);

interface Loaded {
  applications: JobApplicationRow[];
  positions: { slug: string; title: string }[];
}

/** /admin/careers — job_applications: search, filter, detail, resume, status */
/** How long a resume link stays valid. Short on purpose — the file is personal data. */
const RESUME_LINK_SECONDS = 60;

export default function ApplicationsPanel() {
  const load = useCallback(async (): Promise<Loaded> => {
    const supabase = getSupabase();
    const [apps, pos] = await Promise.all([
      supabase.from("job_applications").select("*").order("created_at", { ascending: false }).limit(1000),
      supabase.from("job_positions").select("slug, title").order("sort_order", { ascending: true }),
    ]);
    if (apps.error) throw apps.error;
    if (pos.error) throw pos.error;
    return { applications: (apps.data ?? []) as JobApplicationRow[], positions: (pos.data ?? []) as Loaded["positions"] };
  }, []);

  const { data, error, loading, reload, setData } = useLoad(load);
  const [position, setPosition] = useState("all");
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  /** Positions from the table, plus any slug that only survives on old applications */
  const positionOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of data?.positions ?? []) map.set(p.slug, p.title);
    for (const a of data?.applications ?? []) if (!map.has(a.position_slug)) map.set(a.position_slug, a.position_title);
    return [...map].map(([slug, title]) => ({ slug, title }));
  }, [data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.applications ?? []).filter(
      (a) =>
        (position === "all" || a.position_slug === position) &&
        (status === "all" || a.status === status) &&
        (!q || [a.full_name, a.email, a.phone, a.application_no].some((v) => v.toLowerCase().includes(q))),
    );
  }, [data, position, status, query]);

  const open = data?.applications.find((a) => a.id === openId) ?? null;
  const onSaved = (row: JobApplicationRow) => {
    setData((d) => ({ ...d, applications: d.applications.map((a) => (a.id === row.id ? row : a)) }));
    refreshBadges();
  };

  /** Exactly the rows on screen: the current search and both filters */
  const exportCsv = () => {
    logAccess("applications_export", { count: rows.length });
    downloadCsv(
      "job-applications",
      ["เลขที่ใบสมัคร", "วันที่สมัคร", "สถานะ", "ชื่อ-นามสกุล", "อีเมล", "โทรศัพท์", "ตำแหน่ง", "บริษัท", "แนะนำตัว", "เรซูเม่", "บันทึกภายใน"],
      rows.map((a) => [
        a.application_no,
        formatDateTime(a.created_at),
        statusOf(APPLICATION_STATUSES, a.status).label,
        a.full_name,
        a.email,
        { phone: a.phone },
        a.position_title,
        a.company,
        a.message,
        a.attachment_path ? "มีไฟล์แนบ" : "ไม่มี",
        a.internal_note,
      ]),
    );
  };

  return (
    <>
      <PageHeader
        title="ใบสมัครงาน"
        description="ค้นหาและกรองใบสมัคร เปิดดูรายละเอียดและเรซูเม่ แล้วอัปเดตสถานะผู้สมัคร"
        actions={
          <button type="button" className={btnGhost} onClick={exportCsv} disabled={rows.length === 0} title="ส่งออกเฉพาะรายการที่ตรงกับตัวกรองและคำค้นหาขณะนี้">
            <FileSpreadsheet className="h-4 w-4" aria-hidden /> ส่งออก CSV{rows.length > 0 ? ` (${rows.length})` : ""}
          </button>
        }
      />
      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_180px]">
          <label className="relative block">
            <span className="sr-only">ค้นหา</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F172A]/40" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหาชื่อ อีเมล เบอร์โทร หรือเลขที่ใบสมัคร" className={`${inputCls} pl-9`} />
          </label>
          <select aria-label="กรองตามตำแหน่ง" value={position} onChange={(e) => setPosition(e.target.value)} className={inputCls}>
            <option value="all">ทุกตำแหน่ง</option>
            {positionOptions.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.title}
              </option>
            ))}
          </select>
          <select aria-label="กรองตามสถานะ" value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
            <option value="all">ทุกสถานะ</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {error && (
        <div className="mb-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton columns={6} />
        ) : !data ? null : rows.length === 0 ? (
          <EmptyState
            title={data.applications.length === 0 ? "ยังไม่มีใบสมัคร" : "ไม่พบใบสมัครตามเงื่อนไขที่เลือก"}
            hint={data.applications.length === 0 ? "ใบสมัครจากหน้าร่วมงานกับเราจะแสดงที่นี่" : "ลองเปลี่ยนตัวกรองหรือคำค้นหา"}
          />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>เลขที่ใบสมัคร</th>
                  <th className={tableCls.th}>ผู้สมัคร</th>
                  <th className={tableCls.th}>ตำแหน่ง</th>
                  <th className={tableCls.th}>วันที่สมัคร</th>
                  <th className={tableCls.th}>เรซูเม่</th>
                  <th className={tableCls.th}>สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => {
                  const s = statusOf(APPLICATION_STATUSES, a.status);
                  return (
                    <tr
                      key={a.id}
                      tabIndex={0}
                      className={tableCls.row}
                      onClick={() => setOpenId(a.id)}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpenId(a.id))}
                    >
                      <td className={`${tableCls.td} whitespace-nowrap font-garamond text-[16px]`}>{a.application_no}</td>
                      <td className={tableCls.td}>
                        <p>{a.full_name}</p>
                        <p className="text-sm text-[#0F172A]/55">{a.email}</p>
                      </td>
                      <td className={tableCls.td}>
                        <p>{a.position_title}</p>
                        <p className="text-sm text-[#0F172A]/55">{a.company}</p>
                      </td>
                      <td className={`${tableCls.td} whitespace-nowrap text-sm`}>{formatDateTime(a.created_at)}</td>
                      <td className={tableCls.td}>{a.attachment_path ? <FileText className="h-4 w-4 text-[#B08D1E]" aria-label="มีไฟล์แนบ" /> : <span className="text-[#0F172A]/35">—</span>}</td>
                      <td className={tableCls.td}>
                        <Badge tone={s.tone}>{s.label}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {data && rows.length > 0 && (
        <p className="mt-3 text-sm text-[#0F172A]/50">
          แสดง {rows.length} จาก {data.applications.length} รายการ
        </p>
      )}

      {open && <ApplicationDrawer key={open.id} row={open} onClose={() => setOpenId(null)} onSaved={onSaved} />}
    </>
  );
}

function ApplicationDrawer({ row, onClose, onSaved }: { row: JobApplicationRow; onClose: () => void; onSaved: (row: JobApplicationRow) => void }) {
  const { userId } = useAdmin();
  const toast = useToast();
  const [status, setStatus] = useState(row.status);
  const [note, setNote] = useState(row.internal_note ?? "");
  const [publicNote, setPublicNote] = useState(row.public_note ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [fileBusy, setFileBusy] = useState<"view" | "download" | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [blockedUrl, setBlockedUrl] = useState<string | null>(null);

  const publicDirty = publicNote.trim() !== (row.public_note ?? "");
  const dirty = status !== row.status || note.trim() !== (row.internal_note ?? "") || publicDirty;
  const known = APPLICATION_STATUSES.some((s) => s.value === status);

  /** Only status, handled_by and internal_note are updatable (column-level grant in 003) */
  const save = async () => {
    const parsed = applicationSchema.safeParse({ status, internal_note: note });
    const reply = publicNoteSchema.safeParse(publicNote);
    if (!parsed.success || !reply.success) {
      const errs = { ...(parsed.success ? {} : fieldErrors(parsed.error)), ...(reply.success ? {} : { public_note: reply.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" }) };
      setErrors(errs);
      toast(false, errorSummary(errs, { status: "สถานะผู้สมัคร", internal_note: "บันทึกภายใน", public_note: "ข้อความถึงผู้สมัคร" }));
      revealFirstError("application-handling");
      return;
    }
    setErrors({});
    setSaving(true);
    // public_note is sent only when it changed, so saving a status still works before migration 011 is run
    const { data, error } = await getSupabase()
      .from("job_applications")
      .update({ ...parsed.data, ...(publicDirty ? { public_note: reply.data } : {}), handled_by: userId })
      .eq("id", row.id)
      .select()
      .single();
    setSaving(false);
    if (error) return toast(false, errorText(error));
    onSaved(data as JobApplicationRow);
    toast(true, `บันทึกสถานะใบสมัคร ${row.application_no} แล้ว`);
  };

  /** The bucket is private: staff get a short-lived signed URL (policy "resumes: staff read"). */
  const openResume = async (mode: "view" | "download") => {
    if (!row.attachment_path) return;
    setFileError(null);
    setBlockedUrl(null);
    setFileBusy(mode);
    // Open the tab now, inside the click, so the browser does not block it as a pop-up
    const tab = mode === "view" ? window.open("", "_blank") : null;
    const { data, error } = await getSupabase()
      .storage.from(RESUME_BUCKET)
      .createSignedUrl(row.attachment_path, RESUME_LINK_SECONDS, mode === "download" ? { download: row.attachment_name || true } : undefined);
    setFileBusy(null);
    if (error || !data?.signedUrl) {
      tab?.close();
      console.error("[admin] resume", error);
      return setFileError("เปิดไฟล์ไม่ได้ — ไฟล์อาจถูกลบแล้ว หรือบัญชีนี้ไม่มีสิทธิ์อ่านไฟล์");
    }
    logAccess(mode === "view" ? "resume_view" : "resume_download", { ref: row.application_no });
    if (mode === "download") return window.location.assign(data.signedUrl);
    if (tab) {
      tab.opener = null;
      tab.location.href = data.signedUrl;
    } else {
      // Pop-up blocked: offer the link instead of navigating this page away
      setBlockedUrl(data.signedUrl);
    }
  };

  return (
    <Drawer
      title={row.full_name}
      subtitle={`${row.application_no} · ${row.position_title}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>
            ปิด
          </button>
          <button type="button" className={btnPrimary} onClick={save} disabled={!dirty || saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
            บันทึก
          </button>
        </>
      }
    >
      <dl className="divide-y divide-[#F1E9D6]">
        <Detail label="ตำแหน่ง">{row.position_title}</Detail>
        <Detail label="บริษัท">{row.company}</Detail>
        <Detail label="อีเมล">
          <a href={`mailto:${row.email}`} className="text-[#243B82] underline underline-offset-4">
            {row.email}
          </a>
        </Detail>
        <Detail label="โทรศัพท์">
          <a href={`tel:${row.phone}`} className="text-[#243B82] underline underline-offset-4">
            {row.phone}
          </a>
        </Detail>
        <Detail label="วันที่สมัคร">{formatDateTime(row.created_at)}</Detail>
        <Detail label="ภาษาหน้าเว็บ">{row.lang ?? "—"}</Detail>
        <Detail label="แนะนำตัว">{row.message ? <p className="whitespace-pre-wrap">{row.message}</p> : <span className="text-[#0F172A]/40">ไม่ได้ระบุ</span>}</Detail>
        <Detail label="เรซูเม่">
          {row.attachment_path ? (
            <div>
              <p className="mb-2 break-all text-sm text-[#0F172A]/65">{row.attachment_name || row.attachment_path}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={btnGhost} onClick={() => openResume("view")} disabled={fileBusy !== null}>
                  {fileBusy === "view" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <FileText className="h-4 w-4" aria-hidden />}
                  เปิดดู
                </button>
                <button type="button" className={btnGhost} onClick={() => openResume("download")} disabled={fileBusy !== null}>
                  {fileBusy === "download" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
                  ดาวน์โหลด
                </button>
              </div>
              <p className="mt-2 text-[13px] text-[#0F172A]/50">ลิงก์มีอายุ {RESUME_LINK_SECONDS} วินาที และสร้างใหม่ทุกครั้งที่กด</p>
              {blockedUrl && (
                <p className="mt-2 text-sm">
                  เบราว์เซอร์บล็อกหน้าต่างใหม่ —{" "}
                  <a href={blockedUrl} target="_blank" rel="noopener noreferrer" className="text-[#243B82] underline underline-offset-4">
                    คลิกที่นี่เพื่อเปิดไฟล์
                  </a>
                </p>
              )}
              {fileError && <p className="mt-2 text-sm text-[#A3271B]">{fileError}</p>}
            </div>
          ) : (
            <span className="text-[#0F172A]/40">ไม่ได้แนบไฟล์</span>
          )}
        </Detail>
      </dl>

      <div id="application-handling" className="mt-6 space-y-4 rounded-2xl border border-[#D4AF37]/25 bg-white p-4">
        <Field label="สถานะผู้สมัคร" error={errors.status}>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
            {!known && <option value={status}>{status} (ค่าเดิมในฐานข้อมูล)</option>}
            {APPLICATION_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="บันทึกภายใน" error={errors.internal_note} hint="เห็นเฉพาะเจ้าหน้าที่ ไม่แสดงต่อผู้สมัคร (ไม่เกิน 4,000 ตัวอักษร)">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={4000} rows={4} className={inputCls} />
        </Field>
        <Field label="ข้อความถึงผู้สมัคร (สาธารณะ)" error={errors.public_note} hint="แสดงบนหน้า “ติดตามสถานะ” ให้ผู้ที่มีเลขอ้างอิงเห็น — ห้ามใส่ข้อมูลส่วนบุคคลหรือบันทึกภายใน (ไม่เกิน 1,000 ตัวอักษร)">
          <textarea value={publicNote} onChange={(e) => setPublicNote(e.target.value)} maxLength={PUBLIC_NOTE_MAX} rows={3} className={inputCls} />
        </Field>
        <p className="text-[13px] text-[#0F172A]/50">แก้ไขล่าสุด {formatDateTime(row.updated_at)}</p>
      </div>
    </Drawer>
  );
}
