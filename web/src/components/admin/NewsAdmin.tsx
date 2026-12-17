"use client";

import { useCallback, useState, type FormEvent } from "react";
import { ExternalLink, Eye, Loader2, Pencil, Plus, Save, Star, Trash2 } from "lucide-react";
import { newsHref } from "@/data/news-data";
import { assetUrl } from "@/lib/live";
import { errorText, getSupabase } from "@/lib/admin/supabase";
import { fieldErrors, newsEditSchema, newsSchema } from "@/lib/admin/schemas";
import { NEWS_CATEGORY_OPTIONS, formatDate, formatDateTime, type NewsCategoryKey, type NewsRow } from "@/lib/admin/types";
import { uploadAsset } from "@/lib/admin/upload";
import { useAdmin } from "./AdminShell";
import MediaPicker, { type MediaValue } from "./MediaPicker";
import { Badge, Card, ConfirmDialog, Drawer, EmptyState, ErrorNote, Field, PageHeader, TableSkeleton, btnDanger, btnGhost, btnPrimary, inputCls, tableCls, useLoad, errorSummary, revealFirstError, useToast } from "./ui";

/* /admin/news — press releases shown on /news and the home page.
   Table: news_articles (migration 006). Cover photos go to the public
   "site-assets" bucket. Until 006 is applied the list fails with a
   "table not found" error. */

const categoryLabel = (key: string) => NEWS_CATEGORY_OPTIONS.find((c) => c.value === key)?.label ?? key;
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
const sortRows = (list: NewsRow[]) => [...list].sort((a, b) => b.published_at.localeCompare(a.published_at) || b.created_at.localeCompare(a.created_at));
/** Thai titles cannot become a URL, so a new story starts with a dated address the admin may change */
const suggestSlug = () => `news-${today().replace(/-/g, "")}-${Math.random().toString(36).slice(2, 6)}`;

export default function NewsAdmin() {
  const load = useCallback(async () => {
    const { data, error } = await getSupabase().from("news_articles").select("*").order("published_at", { ascending: false }).order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as NewsRow[];
  }, []);

  const { data, error, loading, reload, setData } = useLoad(load);
  const toast = useToast();
  const { isAdmin, readOnly } = useAdmin();
  const [editing, setEditing] = useState<NewsRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<NewsRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  /** Row-level delete. `.select()` returns the deleted rows — none back means row level security refused it. */
  const remove = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    const { data: gone, error: err } = await getSupabase().from("news_articles").delete().eq("id", deleting.id).select("id");
    setDeleteBusy(false);
    const target = deleting;
    setDeleting(null);
    if (err) return toast(false, errorText(err));
    if (!gone || gone.length === 0) return toast(false, "ลบไม่สำเร็จ — เฉพาะผู้ดูแลระบบเท่านั้นที่ลบข่าวได้ หรือรายการถูกลบไปแล้ว");
    setData((list) => list.filter((r) => r.id !== target.id));
    toast(true, `ลบข่าว “${target.title_th}” แล้ว`);
  };

  return (
    <>
      <PageHeader
        title="ข่าวประชาสัมพันธ์"
        description="ข่าวที่แสดงในหน้าข่าวสารและกิจกรรม และส่วนข่าวล่าสุดบนหน้าแรก — ผู้เข้าชมเห็นเฉพาะข่าวที่ “เผยแพร่”"
        actions={
          !readOnly && (
            <button type="button" className={btnPrimary} onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" aria-hidden /> เพิ่มข่าว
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
          <TableSkeleton columns={5} rows={5} />
        ) : !data ? null : data.length === 0 ? (
          <EmptyState title="ยังไม่มีข่าว" hint="กด “เพิ่มข่าว” เพื่อสร้างข่าวแรก" />
        ) : (
          <div className={tableCls.wrap}>
            <table className={tableCls.table}>
              <thead>
                <tr>
                  <th className={tableCls.th}>
                    <span className="sr-only">รูปปก</span>
                  </th>
                  <th className={tableCls.th}>ข่าว</th>
                  <th className={tableCls.th}>วันที่เผยแพร่</th>
                  <th className={tableCls.th}>สถานะ</th>
                  <th className={tableCls.th}>
                    <span className="sr-only">จัดการ</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.id}>
                    <td className={`${tableCls.td} w-[92px]`}>
                      <span className="block h-12 w-[72px] overflow-hidden rounded-lg border border-[#D4AF37]/25 bg-[#F4F1EA]">
                        {r.cover_image_url && (
                          // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail (site file or storage URL)
                          <img src={r.cover_image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
                        )}
                      </span>
                    </td>
                    <td className={tableCls.td}>
                      <p className="flex items-center gap-1.5">
                        {r.featured && <Star className="h-4 w-4 shrink-0 fill-[#D4AF37] text-[#D4AF37]" aria-label="ข่าวเด่น" />}
                        {r.title_th}
                      </p>
                      <p className="text-sm text-[#0F172A]/55">
                        {categoryLabel(r.category)} · /{r.slug}
                        {r.title_en ? " · มีภาษาอังกฤษ" : ""}
                      </p>
                    </td>
                    <td className={`${tableCls.td} whitespace-nowrap`}>
                      {formatDate(r.published_at)}
                      <span className="block text-[13px] text-[#0F172A]/50">แก้ไข {formatDateTime(r.updated_at)}</span>
                    </td>
                    <td className={tableCls.td}>
                      <Badge tone={r.published ? "green" : "gray"}>{r.published ? "เผยแพร่" : "ฉบับร่าง"}</Badge>
                    </td>
                    <td className={`${tableCls.td} text-right`}>
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={() => setEditing(r)}>
                          {readOnly ? <Eye className="h-4 w-4" aria-hidden /> : <Pencil className="h-4 w-4" aria-hidden />} {readOnly ? "ดู" : "แก้ไข"}
                        </button>
                        {/* Deleting news is admin-only in the database (policy in 006) */}
                        {isAdmin && (
                          <button type="button" className={`${btnDanger} px-3 py-1.5 text-sm`} onClick={() => setDeleting(r)} aria-label={`ลบข่าว ${r.title_th}`}>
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
        หมายเหตุ: หน้าเว็บไซต์อ่านข่าวที่ “เผยแพร่” จากฐานข้อมูลโดยตรง ไม่ต้อง build ใหม่ ข่าวที่มีดาวคือข่าวเด่นบนหน้าข่าวสาร (ใช้ข่าวเด่นที่วันที่ล่าสุด)
        หากไม่มีข่าวที่เผยแพร่เลย หน้าเว็บไซต์จะแสดงข่าวชุดเดิมที่อยู่ในโค้ด
      </p>

      {deleting && (
        <ConfirmDialog title="ลบข่าวนี้ถาวร?" busy={deleteBusy} onConfirm={remove} onCancel={() => setDeleting(null)}>
          ข่าว “{deleting.title_th}” จะถูกลบออกจากฐานข้อมูลและเว็บไซต์ กู้คืนไม่ได้ หากต้องการเพียงซ่อนชั่วคราว ให้เปลี่ยนเป็นฉบับร่างแทน
        </ConfirmDialog>
      )}

      {editing && (
        <NewsForm
          key={editing === "new" ? "new" : editing.id}
          row={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(row) => {
            setData((list) => sortRows(list.some((r) => r.id === row.id) ? list.map((r) => (r.id === row.id ? row : r)) : [row, ...list]));
            setEditing(null);
            toast(true, `บันทึกข่าว “${row.title_th}” แล้ว`);
          }}
          onDeleted={(id) => {
            setData((list) => list.filter((r) => r.id !== id));
            setEditing(null);
            toast(true, "ลบข่าวแล้ว");
          }}
        />
      )}
    </>
  );
}

const NEWS_LABELS: Record<string, string> = {
  slug: "ที่อยู่ของข่าว (slug)",
  category: "หมวดหมู่",
  title_th: "หัวข้อ (ไทย)",
  title_en: "หัวข้อ (English)",
  excerpt_th: "คำโปรย (ไทย)",
  excerpt_en: "คำโปรย (English)",
  content_th: "เนื้อหา (ไทย)",
  content_en: "เนื้อหา (English)",
  highlights: "ประเด็นสำคัญ (ไทย)",
  highlights_en: "ประเด็นสำคัญ (English)",
  cover_image_url: "รูปปก",
  external_url: "ลิงก์ต้นฉบับ",
  published_at: "วันที่เผยแพร่",
  published: "เผยแพร่",
  featured: "ข่าวเด่น",
};

function NewsForm({ row, onClose, onSaved, onDeleted }: { row: NewsRow | null; onClose: () => void; onSaved: (row: NewsRow) => void; onDeleted: (id: string) => void }) {
  const { userId, isAdmin, readOnly } = useAdmin();
  const toast = useToast();
  const [f, setF] = useState(() => ({
    slug: row?.slug ?? suggestSlug(),
    category: (row?.category ?? "announcements") as NewsCategoryKey,
    title_th: row?.title_th ?? "",
    title_en: row?.title_en ?? "",
    excerpt_th: row?.excerpt_th ?? "",
    excerpt_en: row?.excerpt_en ?? "",
    content_th: row?.content_th ?? "",
    content_en: row?.content_en ?? "",
    highlights: (row?.highlights ?? []).join("\n"),
    highlights_en: (row?.highlights_en ?? []).join("\n"),
    external_url: row?.external_url ?? "",
    published_at: row?.published_at ?? today(),
    published: row?.published ?? false,
    featured: row?.featured ?? false,
  }));
  const [cover, setCover] = useState<MediaValue>({ url: row?.cover_image_url ?? null, video: false, file: null });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => setF((s) => ({ ...s, [key]: value }));

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (readOnly) return;
    // newsSchema strips tags / control characters and applies the same limits as the CHECK constraints in 006
    // a picture picked from the media library is addressed by its storage path, like a fresh upload
    // The address (slug) of an existing story is never sent again, so it is not checked again either
    const input = { ...f, cover_image_url: cover.picked || cover.file ? "" : (cover.url ?? "") };
    const parsed = row ? newsEditSchema.safeParse(input) : newsSchema.safeParse(input);
    if (!parsed.success) {
      const errs = fieldErrors(parsed.error);
      setErrors(errs);
      toast(false, errorSummary(errs, NEWS_LABELS));
      revealFirstError("news-form");
      return;
    }
    setErrors({});
    setBusy("save");
    try {
      let coverUrl = parsed.data.cover_image_url;
      if (cover.file) coverUrl = (await uploadAsset(cover.file, "news", ["image"])).url;
      else if (cover.picked) coverUrl = assetUrl(cover.picked.path);
      const { slug, ...rest } = { slug: f.slug, ...parsed.data };
      const payload = { ...rest, cover_image_url: coverUrl, updated_by: userId };
      const table = getSupabase().from("news_articles");
      // The address (slug) is fixed once the story exists, so shared links keep working
      const { data, error } = row ? await table.update(payload).eq("id", row.id).select().single() : await table.insert({ ...payload, slug }).select().single();
      if (error) throw error;
      onSaved(data as NewsRow);
    } catch (e) {
      toast(false, e instanceof Error && !("code" in e) ? e.message : errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!row) return;
    setBusy("delete");
    // `.select()` returns the deleted rows — none back means RLS refused the delete
    const { data, error } = await getSupabase().from("news_articles").delete().eq("id", row.id).select("id");
    setBusy(null);
    setConfirmDelete(false);
    if (error) return toast(false, errorText(error));
    if (!data || data.length === 0) return toast(false, "ลบไม่สำเร็จ — เฉพาะผู้ดูแลระบบเท่านั้นที่ลบข่าวได้ หรือข่าวถูกลบไปแล้ว");
    onDeleted(row.id);
  };

  return (
    <Drawer
      title={readOnly ? "รายละเอียดข่าว" : row ? "แก้ไขข่าว" : "เพิ่มข่าว"}
      subtitle={row ? `/${row.slug}` : undefined}
      onClose={onClose}
      footer={
        <>
          {row && isAdmin && (
            <button type="button" className={`${btnDanger} mr-auto`} onClick={() => setConfirmDelete(true)} disabled={busy !== null}>
              <Trash2 className="h-4 w-4" aria-hidden /> ลบ
            </button>
          )}
          <button type="button" className={btnGhost} onClick={onClose}>
            {readOnly ? "ปิด" : "ยกเลิก"}
          </button>
          {!readOnly && (
            <button type="submit" form="news-form" className={btnPrimary} disabled={busy !== null}>
              {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
              บันทึก
            </button>
          )}
        </>
      }
    >
      <form id="news-form" onSubmit={submit} noValidate>
        <fieldset disabled={readOnly} className="min-w-0 space-y-4">
        <Field label="หัวข้อ (ไทย) *" error={errors.title_th}>
          <input value={f.title_th} onChange={(e) => set("title_th", e.target.value)} maxLength={200} className={inputCls} />
        </Field>
        <Field label="หัวข้อ (English)" error={errors.title_en} hint="เว้นว่างได้ — ผู้เข้าชมภาษาอื่นจะเห็นหัวข้อภาษาไทย">
          <input value={f.title_en} onChange={(e) => set("title_en", e.target.value)} maxLength={200} className={inputCls} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="หมวดหมู่ *" error={errors.category}>
            <select value={f.category} onChange={(e) => set("category", e.target.value as NewsCategoryKey)} className={inputCls}>
              {NEWS_CATEGORY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="วันที่เผยแพร่ *" error={errors.published_at}>
            <input type="date" value={f.published_at} onChange={(e) => set("published_at", e.target.value)} className={inputCls} />
          </Field>
        </div>

        {!row && (
          <Field label="ที่อยู่ของข่าว (slug) *" error={errors.slug} hint="ใช้ a–z, 0–9 และขีดกลาง เช่น csr-activity-2026 — เปลี่ยนภายหลังไม่ได้">
            <input value={f.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} maxLength={80} className={inputCls} spellCheck={false} />
          </Field>
        )}

        <div>
        <MediaPicker
          label="รูปปก"
          kinds={["image"]}
          value={cover}
          onChange={setCover}
          wide
          note={cover.url || cover.file ? undefined : "ยังไม่มีรูปปก — หน้าเว็บไซต์จะใช้รูปอาคารสำนักงานแทน"}
        />
          {errors.cover_image_url && (
            <p data-field-error className="mt-1 text-[13px] text-[#A3271B]">
              {errors.cover_image_url} — เลือกรูปใหม่จากเครื่องหรือจากคลังสื่อ แล้วบันทึกอีกครั้ง
            </p>
          )}
        </div>

        <Field label="คำโปรย (ไทย)" error={errors.excerpt_th} hint="ข้อความสั้นใต้หัวข้อ ไม่เกิน 400 ตัวอักษร">
          <textarea value={f.excerpt_th} onChange={(e) => set("excerpt_th", e.target.value)} rows={2} maxLength={400} className={inputCls} />
        </Field>
        <Field label="คำโปรย (English)" error={errors.excerpt_en}>
          <textarea value={f.excerpt_en} onChange={(e) => set("excerpt_en", e.target.value)} rows={2} maxLength={400} className={inputCls} />
        </Field>

        <Field label="เนื้อหา (ไทย)" error={errors.content_th} hint={`ข้อความล้วน เว้น 1 บรรทัดว่างเพื่อขึ้นย่อหน้าใหม่ · ${f.content_th.length.toLocaleString()} / 20,000`}>
          <textarea value={f.content_th} onChange={(e) => set("content_th", e.target.value)} rows={8} maxLength={20000} className={inputCls} />
        </Field>
        <Field label="เนื้อหา (English)" error={errors.content_en}>
          <textarea value={f.content_en} onChange={(e) => set("content_en", e.target.value)} rows={6} maxLength={20000} className={inputCls} />
        </Field>

        <Field label="ประเด็นสำคัญ (ไทย)" error={errors.highlights} hint="บรรทัดละ 1 ข้อ ไม่เกิน 8 ข้อ">
          <textarea value={f.highlights} onChange={(e) => set("highlights", e.target.value)} rows={3} className={inputCls} />
        </Field>
        <Field label="ประเด็นสำคัญ (English)" error={errors.highlights_en}>
          <textarea value={f.highlights_en} onChange={(e) => set("highlights_en", e.target.value)} rows={3} className={inputCls} />
        </Field>

        <Field label="ลิงก์ต้นฉบับ (ถ้ามี)" error={errors.external_url} hint="เช่น โพสต์ Facebook ของบริษัท — ต้องขึ้นต้นด้วย https://">
          <input value={f.external_url} onChange={(e) => set("external_url", e.target.value)} maxLength={500} className={inputCls} inputMode="url" />
        </Field>

        <div className="space-y-2 rounded-2xl border border-[#D4AF37]/25 bg-white p-4 text-[15px]">
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={f.published} onChange={(e) => set("published", e.target.checked)} className="h-4 w-4 accent-[#D4AF37]" />
            เผยแพร่ (แสดงบนหน้าเว็บไซต์)
          </label>
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={f.featured} onChange={(e) => set("featured", e.target.checked)} className="h-4 w-4 accent-[#D4AF37]" />
            ข่าวเด่น (ขึ้นเป็นข่าวแรกของหน้าข่าวสาร)
          </label>
        </div>

        {row?.published && (
          <a href={newsHref(row)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-[#243B82] underline-offset-4 hover:underline">
            <ExternalLink className="h-4 w-4" aria-hidden /> เปิดดูข่าวนี้บนเว็บไซต์
          </a>
        )}
        </fieldset>
      </form>
      {row && confirmDelete && (
        <ConfirmDialog title="ลบข่าวนี้ถาวร?" busy={busy === "delete"} onConfirm={remove} onCancel={() => setConfirmDelete(false)}>
          ข่าว “{row.title_th}” จะถูกลบออกจากเว็บไซต์และกู้คืนไม่ได้ หากต้องการซ่อนชั่วคราว ให้ยกเลิก “เผยแพร่” แทน
        </ConfirmDialog>
      )}
    </Drawer>
  );
}
