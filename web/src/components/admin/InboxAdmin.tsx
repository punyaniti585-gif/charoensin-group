"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Loader2, Lock, Save } from "lucide-react";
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
import { handlingSchema } from "@/lib/admin/schemas";
import { useAdmin } from "./AdminShell";
import { Badge, Card, Detail, Drawer, EmptyState, ErrorNote, Field, PageHeader, TableSkeleton, Tabs, btnGhost, btnPrimary, inputCls, tableCls, useLoad, useToast } from "./ui";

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
  updated_at: string;
}

function StatusFilter<T extends string>({ value, onChange, options, total, shown }: { value: string; onChange: (v: string) => void; options: StatusOption<T>[]; total: number; shown: number }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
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
  const [saving, setSaving] = useState(false);
  const dirty = status !== row.status || note.trim() !== (row.internal_note ?? "");

  const save = async () => {
    const parsed = handlingSchema(
      options.map((o) => o.value),
      noteMax,
    ).safeParse({ status, internal_note: note });
    if (!parsed.success) return toast(false, parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง");
    setSaving(true);
    const { data, error } = await getSupabase()
      .from(table)
      .update({ ...parsed.data, handled_by: userId })
      .eq("id", row.id)
      .select()
      .single();
    setSaving(false);
    if (error) return toast(false, errorText(error));
    onSaved(data as R);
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
      <div className="mt-6 space-y-4 rounded-2xl border border-[#D4AF37]/25 bg-white p-4">
        <Field label="สถานะ">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
            {options.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="บันทึกภายใน" hint={`เห็นเฉพาะเจ้าหน้าที่ (ไม่เกิน ${noteMax.toLocaleString()} ตัวอักษร)`}>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={noteMax} rows={4} className={inputCls} />
        </Field>
        <p className="text-[13px] text-[#0F172A]/50">แก้ไขล่าสุด {formatDateTime(row.updated_at)}</p>
      </div>
    </Drawer>
  );
}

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

  const rows = useMemo(() => (data ?? []).filter((r) => status === "all" || r.status === status), [data, status]);
  const open = data?.find((r) => r.id === openId) ?? null;

  return (
    <>
      <StatusFilter value={status} onChange={setStatus} options={SUBMISSION_STATUSES} total={data?.length ?? 0} shown={rows.length} />
      {error && (
        <div className="mb-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      )}
      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton columns={5} />
        ) : !data ? null : rows.length === 0 ? (
          <EmptyState title={data.length === 0 ? "ยังไม่มีข้อความ" : "ไม่พบข้อความในสถานะนี้"} hint={data.length === 0 ? "ข้อความจากหน้าติดต่อเราจะแสดงที่นี่" : undefined} />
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

  const rows = useMemo(() => (data ?? []).filter((r) => status === "all" || r.status === status), [data, status]);
  const open = data?.find((r) => r.id === openId) ?? null;

  return (
    <>
      <p className="mb-4 flex items-start gap-2 rounded-xl border border-[#EBD68C] bg-[#FBF1CF] px-4 py-3 text-[15px] text-[#6B500C]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        ข้อมูลลับ — เปิดดูได้เฉพาะผู้ดูแลระบบ กรุณาอย่าคัดลอกหรือส่งต่อข้อมูลผู้แจ้งเบาะแสออกนอกระบบ
      </p>
      <StatusFilter value={status} onChange={setStatus} options={COMPLAINT_STATUSES} total={data?.length ?? 0} shown={rows.length} />
      {error && (
        <div className="mb-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      )}
      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton columns={5} />
        ) : !data ? null : rows.length === 0 ? (
          <EmptyState title={data.length === 0 ? "ยังไม่มีเรื่องร้องเรียน" : "ไม่พบเรื่องร้องเรียนในสถานะนี้"} />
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
                    <tr key={r.id} {...rowKeys(() => setOpenId(r.id))}>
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
