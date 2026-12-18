"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { FileSpreadsheet, Loader2, Lock, Save, Search } from "lucide-react";
import { logAccess } from "@/lib/admin/audit";
import { downloadCsv } from "@/lib/admin/csv";
import { errorText, getSupabase } from "@/lib/admin/supabase";
import {
  COMPLAINT_STATUSES,
  COMPLAINT_TYPE_LABEL,
  CONTACT_SUBJECT_LABEL,
  SUBMISSION_STATUSES,
  formatDate,
  formatDateTime,
  statusOf,
  type ComplaintRow,
  type ContactRow,
  type StatusOption,
} from "@/lib/admin/types";
import { PUBLIC_NOTE_MAX, fieldErrors, handlingSchema, publicNoteSchema } from "@/lib/admin/schemas";
import { refreshBadges, useAdmin } from "./AdminShell";
import { Badge, Card, Detail, Drawer, EmptyState, ErrorNote, Field, PageHeader, TableSkeleton, Tabs, btnGhost, btnPrimary, inputCls, tableCls, useLoad, errorSummary, revealFirstError, useToast } from "./ui";

/* /admin/inbox — contact_submissions (admin + assistant) and
   complaint_submissions (admin ONLY — see the RLS policies in 001). The
   complaints tab does not even send a query for other roles; if it did, the
   database would return no rows. */

type Tab = "contacts" | "complaints";

const initialTab = (): Tab =>
  typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "complaints" ? "complaints" : "contacts";

export default function InboxAdmin() {
  const { isAdmin } = useAdmin();
  const [tab, setTab] = useState<Tab>(initialTab);

  return (
    <>
      <PageHeader title="กล่องข้อความ" description="ข้อความจากแบบฟอร์มติดต่อเรา และเรื่องร้องเรียนจากช่องทางแจ้งเบาะแส" />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "contacts", label: "ติดต่อทั่วไป" },
          { value: "complaints", label: "เรื่องร้องเรียน" },
        ]}
      />
      {tab === "contacts" ? (
        <ContactsPanel />
      ) : isAdmin ? (
        <ComplaintsPanel />
      ) : (
        <Card className="px-6 py-12 text-center">
          <Lock className="mx-auto h-9 w-9 text-[#D4AF37]" aria-hidden />
          <p className="mt-3 font-kanit text-lg">เรื่องร้องเรียนเปิดดูได้เฉพาะผู้ดูแลระบบ</p>
          <p className="mx-auto mt-1 max-w-md text-[15px] text-[#0F172A]/60">ข้อมูลส่วนนี้เป็นความลับเพื่อคุ้มครองผู้แจ้งเบาะแส บัญชีของคุณไม่มีสิทธิ์เข้าถึง หากจำเป็นต้องใช้งานกรุณาติดต่อผู้ดูแลระบบ</p>
        </Card>
      )}
    </>
  );
}

/* ---------------- Shared list + handling form ---------------- */

interface Handled {
  id: string;
  status: string;
  internal_note: string | null;
  public_note?: string | null;
  updated_at: string;
}

function StatusFilter<T extends string>({
  value,
  onChange,
  options,
  total,
  shown,
  query,
  onQuery,
  placeholder,
  onExport,
}: {
  value: string;
  onChange: (v: string) => void;
  options: StatusOption<T>[];
  total: number;
  shown: number;
  query: string;
  onQuery: (v: string) => void;
  placeholder: string;
  /** Left out where the list must not leave the system (whistleblowing reports) */
  onExport?: () => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <label className="relative block min-w-[220px] flex-1 sm:max-w-[360px]">
        <span className="sr-only">ค้นหา</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F172A]/40" aria-hidden />
        <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder={placeholder} className={`${inputCls} pl-9`} />
      </label>
      <select aria-label="กรองตามสถานะ" value={value} onChange={(e) => onChange(e.target.value)} className={`${inputCls} w-auto min-w-[180px]`}>
        <option value="all">ทุกสถานะ</option>
        {options.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <span className="text-sm text-[#0F172A]/50">
        แสดง {shown} จาก {total} รายการ
      </span>
      {onExport && (
        <button type="button" className={`${btnGhost} ml-auto`} onClick={onExport} disabled={shown === 0} title="ส่งออกเฉพาะรายการที่ตรงกับตัวกรองและคำค้นหาขณะนี้">
          <FileSpreadsheet className="h-4 w-4" aria-hidden /> ส่งออก CSV{shown > 0 ? ` (${shown})` : ""}
        </button>
      )}
    </div>
  );
}

/** Status + internal note; only status, handled_by and internal_note are updatable (column grants in 001) */
function HandlingForm<T extends string, R extends Handled>({
  table,
  row,
  options,
  noteMax,
  onSaved,
  onClose,
  title,
  subtitle,
  children,
}: {
  table: "contact_submissions" | "complaint_submissions";
  row: R;
  options: StatusOption<T>[];
  noteMax: number;
  onSaved: (row: R) => void;
  onClose: () => void;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { userId } = useAdmin();
  const toast = useToast();
  const [status, setStatus] = useState(row.status);
  const [note, setNote] = useState(row.internal_note ?? "");
  const [publicNote, setPublicNote] = useState(row.public_note ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  /** A status this form does not list (older data) stays visible instead of silently showing the first choice */
  const known = options.some((o) => o.value === status);
  const [saving, setSaving] = useState(false);
  const publicDirty = publicNote.trim() !== (row.public_note ?? "");
  const dirty = status !== row.status || note.trim() !== (row.internal_note ?? "") || publicDirty;

  const save = async () => {
    const parsed = handlingSchema(
      options.map((o) => o.value),
      noteMax,
    ).safeParse({ status, internal_note: note });
    const reply = publicNoteSchema.safeParse(publicNote);
    if (!parsed.success || !reply.success) {
      const errs = { ...(parsed.success ? {} : fieldErrors(parsed.error)), ...(reply.success ? {} : { public_note: reply.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" }) };
      setErrors(errs);
      toast(false, errorSummary(errs, { status: "สถานะ", internal_note: "บันทึกภายใน", public_note: "ข้อความตอบกลับ" }));
      revealFirstError("inbox-handling");
      return;
    }
    setErrors({});
    setSaving(true);
    // public_note is sent only when it changed, so saving a status still works before migration 011 is run
    const { data, error } = await getSupabase()
      .from(table)
      .update({ ...parsed.data, ...(publicDirty ? { public_note: reply.data } : {}), handled_by: userId })
      .eq("id", row.id)
      .select()
      .single();
    setSaving(false);
    if (error) return toast(false, errorText(error));
    onSaved(data as R);
    refreshBadges();
    toast(true, `บันทึกสถานะ ${subtitle.split(" · ")[0]} แล้ว`);
  };

  return (
    <Drawer
      title={title}
      subtitle={subtitle}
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
      <dl className="divide-y divide-[#F1E9D6]">{children}</dl>
      <div id="inbox-handling" className="mt-6 space-y-4 rounded-2xl border border-[#D4AF37]/25 bg-white p-4">
        <Field label="สถานะ" error={errors.status}>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
            {!known && <option value={status}>{status} (ค่าเดิมในฐานข้อมูล — เลือกใหม่)</option>}
            {options.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="บันทึกภายใน" error={errors.internal_note} hint={`เห็นเฉพาะเจ้าหน้าที่ (ไม่เกิน ${noteMax.toLocaleString()} ตัวอักษร)`}>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={noteMax} rows={4} className={inputCls} />
        </Field>
        <Field label="ข้อความตอบกลับ (สาธารณะ)" error={errors.public_note} hint="แสดงบนหน้า “ติดตามสถานะ” ให้ผู้ที่มีเลขอ้างอิงเห็น — ห้ามใส่ข้อมูลส่วนบุคคลหรือบันทึกภายใน (ไม่เกิน 1,000 ตัวอักษร)">
          <textarea value={publicNote} onChange={(e) => setPublicNote(e.target.value)} maxLength={PUBLIC_NOTE_MAX} rows={3} className={inputCls} />
        </Field>
        <p className="text-[13px] text-[#0F172A]/50">แก้ไขล่าสุด {formatDateTime(row.updated_at)}</p>
      </div>
    </Drawer>
  );
}

/** Case-insensitive "contains" over the fields a list can be searched by */
const matches = (query: string, fields: (string | null)[]) => {
  const q = query.trim().toLowerCase();
  return !q || fields.some((v) => (v ?? "").toLowerCase().includes(q));
};

const rowKeys = (open: () => void) => ({
  tabIndex: 0,
  className: tableCls.row,
  onClick: open,
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  },
});

/* ---------------- Contact messages ---------------- */

function ContactsPanel() {
  const load = useCallback(async () => {
    const { data, error } = await getSupabase().from("contact_submissions").select("*").order("created_at", { ascending: false }).limit(1000);
    if (error) throw error;
    return (data ?? []) as ContactRow[];
  }, []);
  const { data, error, loading, reload, setData } = useLoad(load);
  const [status, setStatus] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const [query, setQuery] = useState("");

  const rows = useMemo(
    () => (data ?? []).filter((r) => (status === "all" || r.status === status) && matches(query, [r.full_name, r.company, r.email, r.phone, r.ticket_no, r.message])),
    [data, status, query],
  );
  const open = data?.find((r) => r.id === openId) ?? null;

  /** Exactly the rows on screen: the current search and status filter */
  const exportCsv = () => {
    logAccess("contacts_export", { count: rows.length });
    downloadCsv(
      "contact-messages",
      ["เลขอ้างอิง", "วันที่ส่ง", "สถานะ", "ชื่อ-นามสกุล", "บริษัท", "อีเมล", "โทรศัพท์", "เรื่อง", "ข้อความ", "บันทึกภายใน"],
      rows.map((r) => [
        r.ticket_no,
        formatDateTime(r.created_at),
        statusOf(SUBMISSION_STATUSES, r.status).label,
        r.full_name,
        r.company,
        r.email,
        { phone: r.phone },
        CONTACT_SUBJECT_LABEL[r.subject] ?? r.subject,
        r.message,
        r.internal_note,
      ]),
    );
  };

  return (
    <>
      <StatusFilter
        value={status}
        onChange={setStatus}
        options={SUBMISSION_STATUSES}
        total={data?.length ?? 0}
        shown={rows.length}
        query={query}
        onQuery={setQuery}
        placeholder="ค้นหาชื่อ บริษัท อีเมล เบอร์โทร หรือเลขอ้างอิง"
        onExport={exportCsv}
      />
      {error && (
        <div className="mb-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      )}
      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton columns={5} />
        ) : !data ? null : rows.length === 0 ? (
          <EmptyState title={data.length === 0 ? "ยังไม่มีข้อความ" : "ไม่พบข้อความตามเงื่อนไขที่เลือก"} hint={data.length === 0 ? "ข้อความจากหน้าติดต่อเราจะแสดงที่นี่" : undefined} />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>เลขอ้างอิง</th>
                  <th className={tableCls.th}>ผู้ติดต่อ</th>
                  <th className={tableCls.th}>เรื่อง</th>
                  <th className={tableCls.th}>วันที่ส่ง</th>
                  <th className={tableCls.th}>สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const s = statusOf(SUBMISSION_STATUSES, r.status);
                  return (
                    <tr key={r.id} {...rowKeys(() => setOpenId(r.id))}>
                      <td className={`${tableCls.td} whitespace-nowrap font-garamond text-[16px]`}>{r.ticket_no}</td>
                      <td className={tableCls.td}>
                        <p className={r.status === "new" ? "font-semibold" : undefined}>{r.full_name}</p>
                        <p className="text-sm text-[#0F172A]/55">{r.company || r.email}</p>
                      </td>
                      <td className={tableCls.td}>
                        <p>{CONTACT_SUBJECT_LABEL[r.subject] ?? r.subject}</p>
                        <p className="line-clamp-1 max-w-[320px] text-sm text-[#0F172A]/55">{r.message}</p>
                      </td>
                      <td className={`${tableCls.td} whitespace-nowrap text-sm`}>{formatDateTime(r.created_at)}</td>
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

      {open && (
        <HandlingForm
          key={open.id}
          table="contact_submissions"
          row={open}
          options={SUBMISSION_STATUSES}
          noteMax={4000}
          title={open.full_name}
          subtitle={`${open.ticket_no} · ${CONTACT_SUBJECT_LABEL[open.subject] ?? open.subject}`}
          onClose={() => setOpenId(null)}
          onSaved={(row) => setData((list) => list.map((r) => (r.id === row.id ? row : r)))}
        >
          <Detail label="เรื่อง">{CONTACT_SUBJECT_LABEL[open.subject] ?? open.subject}</Detail>
          <Detail label="บริษัท">{open.company || "—"}</Detail>
          <Detail label="อีเมล">
            <a href={`mailto:${open.email}`} className="text-[#243B82] underline underline-offset-4">
              {open.email}
            </a>
          </Detail>
          <Detail label="โทรศัพท์">
            <a href={`tel:${open.phone}`} className="text-[#243B82] underline underline-offset-4">
              {open.phone}
            </a>
          </Detail>
          <Detail label="วันที่ส่ง">{formatDateTime(open.created_at)}</Detail>
          <Detail label="ภาษาหน้าเว็บ">{open.lang ?? "—"}</Detail>
          <Detail label="ข้อความ">
            <p className="whitespace-pre-wrap">{open.message}</p>
          </Detail>
        </HandlingForm>
      )}
    </>
  );
}

/* ---------------- Whistleblowing reports (admin only) ---------------- */

function ComplaintsPanel() {
  const load = useCallback(async () => {
    const { data, error } = await getSupabase().from("complaint_submissions").select("*").order("created_at", { ascending: false }).limit(1000);
    if (error) throw error;
    return (data ?? []) as ComplaintRow[];
  }, []);
  const { data, error, loading, reload, setData } = useLoad(load);
  const [status, setStatus] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  /** Opening a report is written to the access log (migration 016) */
  const openReport = (r: ComplaintRow) => {
    setOpenId(r.id);
    logAccess("complaint_view", { ref: r.ticket_no });
  };

  const [query, setQuery] = useState("");

  const rows = useMemo(
    () =>
      (data ?? []).filter(
        (r) => (status === "all" || r.status === status) && matches(query, [r.ticket_no, COMPLAINT_TYPE_LABEL[r.complaint_type] ?? r.complaint_type, r.related_company, r.is_anonymous ? null : r.reporter_name, r.details]),
      ),
    [data, status, query],
  );
  const open = data?.find((r) => r.id === openId) ?? null;

  return (
    <>
      <p className="mb-4 flex items-start gap-2 rounded-xl border border-[#EBD68C] bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B500C]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        ข้อมูลลับ — เปิดดูได้เฉพาะผู้ดูแลระบบ กรุณาอย่าคัดลอกหรือส่งต่อข้อมูลผู้แจ้งเบาะแสออกนอกระบบ
      </p>
      {/* No CSV export here on purpose: reporters' identities must not leave the system */}
      <StatusFilter
        value={status}
        onChange={setStatus}
        options={COMPLAINT_STATUSES}
        total={data?.length ?? 0}
        shown={rows.length}
        query={query}
        onQuery={setQuery}
        placeholder="ค้นหาเลขอ้างอิง ประเภท บริษัท หรือรายละเอียด"
      />
      {error && (
        <div className="mb-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      )}
      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton columns={5} />
        ) : !data ? null : rows.length === 0 ? (
          <EmptyState title={data.length === 0 ? "ยังไม่มีเรื่องร้องเรียน" : "ไม่พบเรื่องร้องเรียนตามเงื่อนไขที่เลือก"} />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>เลขอ้างอิง</th>
                  <th className={tableCls.th}>ประเภท</th>
                  <th className={tableCls.th}>ผู้แจ้ง</th>
                  <th className={tableCls.th}>วันที่แจ้ง</th>
                  <th className={tableCls.th}>สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const s = statusOf(COMPLAINT_STATUSES, r.status);
                  return (
                    <tr key={r.id} {...rowKeys(() => openReport(r))}>
                      <td className={`${tableCls.td} whitespace-nowrap font-garamond text-[16px]`}>{r.ticket_no}</td>
                      <td className={tableCls.td}>
                        <p className={r.status === "new" ? "font-semibold" : undefined}>{COMPLAINT_TYPE_LABEL[r.complaint_type] ?? r.complaint_type}</p>
                        <p className="text-sm text-[#0F172A]/55">{r.related_company || "ไม่ระบุบริษัท"}</p>
                      </td>
                      <td className={tableCls.td}>{r.is_anonymous ? <Badge tone="gray">ไม่ระบุตัวตน</Badge> : r.reporter_name}</td>
                      <td className={`${tableCls.td} whitespace-nowrap text-sm`}>{formatDateTime(r.created_at)}</td>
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

      {open && (
        <HandlingForm
          key={open.id}
          table="complaint_submissions"
          row={open}
          options={COMPLAINT_STATUSES}
          noteMax={8000}
          title={COMPLAINT_TYPE_LABEL[open.complaint_type] ?? open.complaint_type}
          subtitle={open.ticket_no}
          onClose={() => setOpenId(null)}
          onSaved={(row) => setData((list) => list.map((r) => (r.id === row.id ? row : r)))}
        >
          <Detail label="ประเภท">{COMPLAINT_TYPE_LABEL[open.complaint_type] ?? open.complaint_type}</Detail>
          <Detail label="บริษัทที่เกี่ยวข้อง">{open.related_company || "—"}</Detail>
          <Detail label="ผู้แจ้ง">{open.is_anonymous ? "ไม่ประสงค์ระบุตัวตน" : open.reporter_name}</Detail>
          {!open.is_anonymous && (
            <>
              <Detail label="อีเมล">{open.reporter_email || "—"}</Detail>
              <Detail label="โทรศัพท์">{open.reporter_phone || "—"}</Detail>
            </>
          )}
          <Detail label="วันที่เกิดเหตุ">{formatDate(open.event_date)}</Detail>
          <Detail label="สถานที่">{open.event_place || "—"}</Detail>
          <Detail label="วันที่แจ้ง">{formatDateTime(open.created_at)}</Detail>
          <Detail label="รายละเอียด">
            <p className="whitespace-pre-wrap">{open.details}</p>
          </Detail>
        </HandlingForm>
      )}
    </>
  );
}
