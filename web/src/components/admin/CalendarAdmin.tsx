"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { errorText, getSupabase } from "@/lib/admin/supabase";
import { formatDate, formatDateTime, type CalendarRow } from "@/lib/admin/types";
import { Badge, Card, Drawer, EmptyState, ErrorNote, Field, PageHeader, Spinner, btnDanger, btnGhost, btnPrimary, inputCls, tableCls, useLoad } from "./ui";

/* /admin/calendar — announcements on the 3D desk calendar of /news.
   Table: calendar_announcements (002). Staff access comes from migration 004;
   until it is applied the list fails with a permission error. */

export default function CalendarAdmin() {
  const load = useCallback(async () => {
    const { data, error } = await getSupabase().from("calendar_announcements").select("*").order("date", { ascending: false }).order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as CalendarRow[];
  }, []);

  const { data, error, loading, reload, setData } = useLoad(load);
  const [editing, setEditing] = useState<CalendarRow | "new" | null>(null);

  const sortRows = (list: CalendarRow[]) => [...list].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));

  return (
    <>
      <PageHeader
        title="ปฏิทินประกาศ"
        description="ประกาศที่แสดงบนปฏิทินตั้งโต๊ะ 3 มิติ ในหน้าข่าวสาร — เฉพาะรายการที่ “เผยแพร่” เท่านั้นที่ผู้เข้าชมเห็น"
        actions={
          <button type="button" className={btnPrimary} onClick={() => setEditing("new")}>
            <Plus className="h-4 w-4" aria-hidden /> เพิ่มประกาศ
          </button>
        }
      />

      {error && (
        <div className="mb-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <Spinner />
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
                      {r.body && <p className="line-clamp-2 text-sm text-[#111e46]/55">{r.body}</p>}
                      {r.link && <p className="break-all text-[13px] text-[#243B82]">{r.link}</p>}
                    </td>
                    <td className={tableCls.td}>
                      <Badge tone={r.published ? "green" : "gray"}>{r.published ? "เผยแพร่" : "ฉบับร่าง"}</Badge>
                    </td>
                    <td className={`${tableCls.td} whitespace-nowrap text-sm text-[#111e46]/60`}>{formatDateTime(r.updated_at)}</td>
                    <td className={`${tableCls.td} text-right`}>
                      <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={() => setEditing(r)}>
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

      <p className="mt-3 text-sm text-[#111e46]/50">
        หมายเหตุ: หน้าข่าวสารจะอ่านประกาศจากฐานข้อมูลเมื่อ build เว็บไซต์ด้วย <code>NEXT_PUBLIC_CALENDAR_SOURCE=supabase</code> เท่านั้น
      </p>

      {editing && (
        <AnnouncementForm
          key={editing === "new" ? "new" : editing.id}
          row={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(row) => {
            setData((list) => sortRows(list.some((r) => r.id === row.id) ? list.map((r) => (r.id === row.id ? row : r)) : [row, ...list]));
            setEditing(null);
          }}
          onDeleted={(id) => {
            setData((list) => list.filter((r) => r.id !== id));
            setEditing(null);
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
  const [failure, setFailure] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => setF((s) => ({ ...s, [key]: value }));

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    // Same limits as the CHECK constraints in 002
    const e: Record<string, string> = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) e.date = "กรุณาเลือกวันที่";
    const title = f.title.trim();
    if (title.length < 1 || title.length > 200) e.title = "กรอกหัวข้อ 1–200 ตัวอักษร";
    if (f.body.length > 2000) e.body = "ไม่เกิน 2,000 ตัวอักษร";
    const link = f.link.trim();
    if (link.length > 500) e.link = "ไม่เกิน 500 ตัวอักษร";
    else if (link && !/^(\/|https:\/\/)/.test(link)) e.link = "ลิงก์ต้องขึ้นต้นด้วย / (หน้าในเว็บไซต์) หรือ https://";
    setErrors(e);
    setFailure(null);
    if (Object.keys(e).length > 0) return;

    const payload = { date: f.date, title, body: f.body.trim() || null, link: link || null, published: f.published };
    setBusy("save");
    const table = getSupabase().from("calendar_announcements");
    const { data, error } = row ? await table.update(payload).eq("id", row.id).select().single() : await table.insert(payload).select().single();
    setBusy(null);
    if (error) return setFailure(errorText(error));
    onSaved(data as CalendarRow);
  };

  const remove = async () => {
    if (!row) return;
    setBusy("delete");
    setFailure(null);
    // `.select()` returns the deleted rows — none back means RLS refused the delete
    const { data, error } = await getSupabase().from("calendar_announcements").delete().eq("id", row.id).select("id");
    setBusy(null);
    if (error) return setFailure(errorText(error));
    if (!data || data.length === 0) return setFailure("ลบไม่สำเร็จ — บัญชีนี้ไม่มีสิทธิ์ลบ หรือรายการถูกลบไปแล้ว");
    onDeleted(row.id);
  };

  return (
    <Drawer
      title={row ? "แก้ไขประกาศ" : "เพิ่มประกาศ"}
      subtitle={row ? formatDate(row.date) : undefined}
      onClose={onClose}
      footer={
        <>
          {row &&
            (confirmDelete ? (
              <span className="mr-auto flex flex-wrap items-center gap-2 text-sm text-[#A3271B]">
                ลบประกาศนี้ถาวร?
                <button type="button" className={`${btnDanger} px-3 py-1.5 text-sm`} onClick={remove} disabled={busy !== null}>
                  {busy === "delete" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                  ยืนยันลบ
                </button>
                <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={() => setConfirmDelete(false)} disabled={busy !== null}>
                  ไม่ลบ
                </button>
              </span>
            ) : (
              <button type="button" className={`${btnDanger} mr-auto`} onClick={() => setConfirmDelete(true)} disabled={busy !== null}>
                <Trash2 className="h-4 w-4" aria-hidden /> ลบ
              </button>
            ))}
          <button type="button" className={btnGhost} onClick={onClose}>
            ยกเลิก
          </button>
          <button type="submit" form="announcement-form" className={btnPrimary} disabled={busy !== null}>
            {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
            บันทึก
          </button>
        </>
      }
    >
      <form id="announcement-form" onSubmit={submit} className="space-y-4" noValidate>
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
        <label className="flex items-center gap-3 rounded-2xl border border-[#EADFC6] bg-white p-4 text-[15px]">
          <input type="checkbox" checked={f.published} onChange={(e) => set("published", e.target.checked)} className="h-4 w-4 accent-[#D4AF37]" />
          เผยแพร่ (แสดงบนหน้าเว็บไซต์)
        </label>
        {failure && <ErrorNote message={failure} />}
      </form>
    </Drawer>
  );
}
