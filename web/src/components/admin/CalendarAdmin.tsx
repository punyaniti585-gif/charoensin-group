"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Eye, Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { errorText, getSupabase } from "@/lib/admin/supabase";
import { announcementSchema, fieldErrors } from "@/lib/admin/schemas";
import { formatDate, formatDateTime, type CalendarRow } from "@/lib/admin/types";
import { useAdmin } from "./AdminShell";
import { Badge, Card, ConfirmDialog, Drawer, EmptyState, ErrorNote, Field, PageHeader, TableSkeleton, btnDanger, btnGhost, btnPrimary, inputCls, tableCls, useLoad, errorSummary, revealFirstError, useToast } from "./ui";

/* /admin/calendar — announcements on the 3D desk calendar of /news.
   Table: calendar_announcements (002). Staff access comes from migration 004;
   until it is applied the list fails with a permission error. */

export default function CalendarAdmin() {
  const { readOnly } = useAdmin();
  const load = useCallback(async () => {
    const { data, error } = await getSupabase().from("calendar_announcements").select("*").order("date", { ascending: false }).order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as CalendarRow[];
  }, []);

  const { data, error, loading, reload, setData } = useLoad(load);
  const toast = useToast();
  const [editing, setEditing] = useState<CalendarRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<CalendarRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  /** Row-level delete. `.select()` returns the deleted rows — none back means row level security refused it. */
  const remove = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    const { data: gone, error: err } = await getSupabase().from("calendar_announcements").delete().eq("id", deleting.id).select("id");
    setDeleteBusy(false);
    const target = deleting;
    setDeleting(null);
    if (err) return toast(false, errorText(err));
    if (!gone || gone.length === 0) return toast(false, "ลบไม่สำเร็จ — บัญชีนี้ไม่มีสิทธิ์ลบ หรือรายการถูกลบไปแล้ว");
    setData((list) => list.filter((r) => r.id !== target.id));
    toast(true, `ลบประกาศ “${target.title}” แล้ว`);
  };

  const sortRows = (list: CalendarRow[]) => [...list].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));

  return (
    <>
      <PageHeader
        title="ปฏิทินประกาศ"
        description="ประกาศที่แสดงบนปฏิทินตั้งโต๊ะ 3 มิติ ในหน้าข่าวสาร — เฉพาะรายการที่ “เผยแพร่” เท่านั้นที่ผู้เข้าชมเห็น"
        actions={
          !readOnly && (
            <button type="button" className={btnPrimary} onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" aria-hidden /> เพิ่มประกาศ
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
          <TableSkeleton columns={4} rows={4} />
        ) : !data ? null : data.length === 0 ? (
          <EmptyState title="ยังไม่มีประกาศ" hint="กด “เพิ่มประกาศ” เพื่อสร้างประกาศแรกบนปฏิทิน" />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>วันที่</th>
                  <th className={tableCls.th}>ประกาศ</th>
                  <th className={tableCls.th}>สถานะ</th>
                  <th className={tableCls.th}>แก้ไขล่าสุด</th>
                  <th className={tableCls.th}>
                    <span className="sr-only">จัดการ</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.id}>
                    <td className={`${tableCls.td} whitespace-nowrap`}>{formatDate(r.date)}</td>
                    <td className={tableCls.td}>
                      <p>{r.title}</p>
                      {r.body && <p className="line-clamp-2 text-sm text-[#0F172A]/55">{r.body}</p>}
                      {r.link && <p className="break-all text-[13px] text-[#243B82]">{r.link}</p>}
                    </td>
                    <td className={tableCls.td}>
                      <Badge tone={r.published ? "green" : "gray"}>{r.published ? "เผยแพร่" : "ฉบับร่าง"}</Badge>
                    </td>
                    <td className={`${tableCls.td} whitespace-nowrap text-sm text-[#0F172A]/60`}>{formatDateTime(r.updated_at)}</td>
                    <td className={`${tableCls.td} text-right`}>
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={() => setEditing(r)}>
                          {readOnly ? <Eye className="h-4 w-4" aria-hidden /> : <Pencil className="h-4 w-4" aria-hidden />} {readOnly ? "ดู" : "แก้ไข"}
                        </button>
                        {!readOnly && (
                          <button type="button" className={`${btnDanger} px-3 py-1.5 text-sm`} onClick={() => setDeleting(r)} aria-label={`ลบประกาศ ${r.title}`}>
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

      <p className="mt-3 text-sm text-[#0F172A]/50">
        หมายเหตุ: หน้าข่าวสารอ่านประกาศที่ “เผยแพร่” จากฐานข้อมูลโดยตรง และอัปเดตเองภายในประมาณ 1 นาที ไม่ต้อง build เว็บไซต์ใหม่
      </p>

      {deleting && (
        <ConfirmDialog title="ลบประกาศนี้ถาวร?" busy={deleteBusy} onConfirm={remove} onCancel={() => setDeleting(null)}>
          ประกาศ “{deleting.title}” วันที่ {formatDate(deleting.date)} จะถูกลบออกจากฐานข้อมูลและปฏิทินบนเว็บไซต์ กู้คืนไม่ได้
        </ConfirmDialog>
      )}

      {editing && (
        <AnnouncementForm
          key={editing === "new" ? "new" : editing.id}
          row={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(row) => {
            setData((list) => sortRows(list.some((r) => r.id === row.id) ? list.map((r) => (r.id === row.id ? row : r)) : [row, ...list]));
            setEditing(null);
            toast(true, `บันทึกประกาศ “${row.title}” แล้ว`);
          }}
          onDeleted={(id) => {
            setData((list) => list.filter((r) => r.id !== id));
            setEditing(null);
            toast(true, "ลบประกาศแล้ว");
          }}
        />
      )}
    </>
  );
}

function AnnouncementForm({ row, onClose, onSaved, onDeleted }: { row: CalendarRow | null; onClose: () => void; onSaved: (row: CalendarRow) => void; onDeleted: (id: string) => void }) {
  const [f, setF] = useState({
    date: row?.date ?? new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }),
    title: row?.title ?? "",
    body: row?.body ?? "",
    link: row?.link ?? "",
    published: row?.published ?? false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const toast = useToast();
  const { readOnly } = useAdmin();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => setF((s) => ({ ...s, [key]: value }));

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (readOnly) return;
    // announcementSchema sanitises and applies the same limits as the CHECK constraints in 002
    const parsed = announcementSchema.safeParse(f);
    if (!parsed.success) {
      const errs = fieldErrors(parsed.error);
      setErrors(errs);
      toast(false, errorSummary(errs, { date: "วันที่ของประกาศ", title: "หัวข้อ", body: "รายละเอียด", link: "ลิงก์อ่านต่อ", published: "เผยแพร่" }));
      revealFirstError("announcement-form");
      return;
    }
    setErrors({});
    const payload = parsed.data;
    setBusy("save");
    const table = getSupabase().from("calendar_announcements");
    const { data, error } = row ? await table.update(payload).eq("id", row.id).select().single() : await table.insert(payload).select().single();
    setBusy(null);
    if (error) return toast(false, errorText(error));
    onSaved(data as CalendarRow);
  };

  const remove = async () => {
    if (!row) return;
    setBusy("delete");
    // `.select()` returns the deleted rows — none back means RLS refused the delete
    const { data, error } = await getSupabase().from("calendar_announcements").delete().eq("id", row.id).select("id");
    setBusy(null);
    setConfirmDelete(false);
    if (error) return toast(false, errorText(error));
    if (!data || data.length === 0) return toast(false, "ลบไม่สำเร็จ — บัญชีนี้ไม่มีสิทธิ์ลบ หรือรายการถูกลบไปแล้ว");
    onDeleted(row.id);
  };

  return (
    <Drawer
      title={readOnly ? "รายละเอียดประกาศ" : row ? "แก้ไขประกาศ" : "เพิ่มประกาศ"}
      subtitle={row ? formatDate(row.date) : undefined}
      onClose={onClose}
      footer={
        <>
          {row && !readOnly && (
            <button type="button" className={`${btnDanger} mr-auto`} onClick={() => setConfirmDelete(true)} disabled={busy !== null}>
              <Trash2 className="h-4 w-4" aria-hidden /> ลบ
            </button>
          )}
          <button type="button" className={btnGhost} onClick={onClose}>
            {readOnly ? "ปิด" : "ยกเลิก"}
          </button>
          {!readOnly && (
            <button type="submit" form="announcement-form" className={btnPrimary} disabled={busy !== null}>
              {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
              บันทึก
            </button>
          )}
        </>
      }
    >
      <form id="announcement-form" onSubmit={submit} noValidate>
        <fieldset disabled={readOnly} className="min-w-0 space-y-4">
        <Field label="วันที่ของประกาศ *" error={errors.date} hint="วันที่ที่ประกาศนี้จะปรากฏบนปฏิทิน">
          <input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} className={inputCls} />
        </Field>
        <Field label="หัวข้อ *" error={errors.title}>
          <input value={f.title} onChange={(e) => set("title", e.target.value)} maxLength={200} className={inputCls} />
        </Field>
        <Field label="รายละเอียด" error={errors.body} hint={`${f.body.length} / 2,000 ตัวอักษร`}>
          <textarea value={f.body} onChange={(e) => set("body", e.target.value)} rows={6} maxLength={2000} className={inputCls} />
        </Field>
        <Field label="ลิงก์อ่านต่อ (ถ้ามี)" error={errors.link} hint="เช่น /news/ชื่อข่าว/ หรือ https://…">
          <input value={f.link} onChange={(e) => set("link", e.target.value)} maxLength={500} className={inputCls} />
        </Field>
        <label className="flex items-center gap-3 rounded-2xl border border-[#D4AF37]/25 bg-white p-4 text-[15px]">
          <input type="checkbox" checked={f.published} onChange={(e) => set("published", e.target.checked)} className="h-4 w-4 accent-[#D4AF37]" />
          เผยแพร่ (แสดงบนหน้าเว็บไซต์)
        </label>
        </fieldset>
      </form>
      {row && confirmDelete && (
        <ConfirmDialog title="ลบประกาศนี้ถาวร?" busy={busy === "delete"} onConfirm={remove} onCancel={() => setConfirmDelete(false)}>
          ประกาศ “{row.title}” ({formatDate(row.date)}) จะถูกลบออกจากปฏิทินและกู้คืนไม่ได้
        </ConfirmDialog>
      )}
    </Drawer>
  );
}
