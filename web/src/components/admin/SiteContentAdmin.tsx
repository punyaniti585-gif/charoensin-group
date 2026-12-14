"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import { z } from "zod";
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { errorText, getSupabase } from "@/lib/admin/supabase";
import { idListSchema, siteTextSchema } from "@/lib/admin/schemas";
import { aboutSections } from "@/lib/admin/about-fields";
import { downloadsSections } from "@/lib/admin/downloads-fields";
import { foundationSections } from "@/lib/admin/foundation-fields";
import { globalSections } from "@/lib/admin/global-fields";
import { businessSections, homeSections, type Entity, type ListDef, type MediaDef, type Section, type TextDef } from "@/lib/admin/site-fields";
import type { SiteContentRow, SiteMediaRow } from "@/lib/admin/types";
import { formatBytes, isPdfType, isVideoType, uploadAsset } from "@/lib/admin/upload";
import { ABOUT_LIST, LIST_MAX, parseIdList, validYear, type AboutListName } from "@/lib/about-content";
import { downloadCategories } from "@/data/downloads-data";
import { DOWNLOADS_LIST } from "@/lib/downloads-content";
import { EMAIL_RE, HTTPS_RE, PHONE_RE } from "@/lib/global-content";
import { ASSET_BUCKET, assetUrl } from "@/lib/live";
import { useAdmin } from "./AdminShell";
import MediaPicker, { type MediaValue } from "./MediaPicker";
import SectionJumpBar from "./SectionJumpBar";
import { Badge, Card, ConfirmDialog, Drawer, ErrorNote, Field, PageHeader, TableSkeleton, Tabs, btnGhost, btnPrimary, inputCls, useLoad, useToast } from "./ui";

/* /admin/site-content — texts, pictures, logos and clips of the home page,
   /businesses and /about. Texts are site_contents rows, files go to the public
   "site-assets" bucket with a site_media row per slot (migrations 001, 005,
   006, 007). An empty field means "use what is built into the website": the
   row is kept but unpublished, so staff who may not delete can still revert.
   The /about timeline, directors and advisors are lists: their order and
   membership are one JSON row each, saved the moment an item is added, moved
   or removed. */

type Tab = "home" | "businesses" | "about" | "foundation" | "downloads" | "global";

const PAGES = ["home", "businesses", "about", "foundation", "downloads", "global"];
/** Zod check for fields with a fixed shape (link, e-mail, phone); the public pages re-check before use */
const FORMAT: Record<NonNullable<TextDef["format"]>, z.ZodString> = {
  url: z.string().regex(HTTPS_RE, "กรอกลิงก์ที่ขึ้นต้นด้วย https://"),
  email: z.string().regex(EMAIL_RE, "รูปแบบอีเมลไม่ถูกต้อง"),
  phone: z.string().regex(PHONE_RE, "กรอกเฉพาะตัวเลข เว้นวรรค ขีด วงเล็บ หรือ + นำหน้า"),
};
type Lang = "th" | "en";

interface Data {
  contents: SiteContentRow[];
  media: SiteMediaRow[];
}

const CONTENT_COLUMNS = "id, page, key, lang, value, published, updated_at";
const textId = (d: Pick<TextDef, "page" | "key">, lang: Lang) => `${d.page}:${d.key}:${lang}`;
const langsOf = (d: TextDef): Lang[] => (d.shared || d.year || d.choices || d.format ? ["th"] : ["th", "en"]);
const mediaErrorId = (slot: string) => `media:${slot}`;
/** New list item: a short random id (letter first, so it can never look like a built-in one) */
const newItemId = () => `n${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;

export default function SiteContentAdmin() {
  const load = useCallback(async (): Promise<Data> => {
    const supabase = getSupabase();
    const [contents, media] = await Promise.all([
      supabase.from("site_contents").select(CONTENT_COLUMNS).in("page", PAGES).in("lang", ["th", "en"]),
      supabase.from("site_media").select("id, slot, bucket, path, mime_type, published, updated_at").eq("bucket", ASSET_BUCKET),
    ]);
    if (contents.error) throw contents.error;
    if (media.error) throw media.error;
    return { contents: (contents.data ?? []) as SiteContentRow[], media: (media.data ?? []) as SiteMediaRow[] };
  }, []);

  const { data, error, loading, reload, setData } = useLoad(load);
  const { userId } = useAdmin();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("home");
  const [editing, setEditing] = useState<Entity | null>(null);
  /** Set while the open form is a new list item: saved to this list once the form is saved */
  const [adding, setAdding] = useState<{ list: ListDef; id: string } | null>(null);
  const [removing, setRemoving] = useState<{ list: ListDef; id: string; title: string } | null>(null);
  const [resetting, setResetting] = useState<ListDef | null>(null);
  const [listBusy, setListBusy] = useState(false);

  // Only published, non-empty rows count as an edit
  const texts = useMemo(() => new Map((data?.contents ?? []).filter((r) => r.published && r.value.trim()).map((r) => [textId(r as { page: TextDef["page"]; key: string }, r.lang as Lang), r])), [data]);
  const media = useMemo(() => new Map((data?.media ?? []).filter((r) => r.published).map((r) => [r.slot, r])), [data]);

  const sections = useMemo<Record<Tab, Section[]>>(() => {
    const listOf = (name: AboutListName) => parseIdList(texts.get(`about:${ABOUT_LIST[name]}:th`)?.value);
    return {
      home: homeSections(),
      businesses: businessSections(),
      about: aboutSections({
        lists: { timeline: listOf("timeline"), directors: listOf("directors"), advisors: listOf("advisors") },
        saved: (key, lang) => texts.get(`about:${key}:${lang}`)?.value ?? "",
      }),
      foundation: foundationSections(),
      downloads: downloadsSections({
        lists: Object.fromEntries(downloadCategories.map((c) => [c.id, parseIdList(texts.get(`downloads:${DOWNLOADS_LIST(c.id)}:th`)?.value)])),
        saved: (key, lang) => texts.get(`downloads:${key}:${lang}`)?.value ?? "",
      }),
      global: globalSections(),
    };
  }, [texts]);

  /** Sticky jump bar: one pill per section card of the open tab */
  const jumpTargets = useMemo(() => sections[tab].map((section, i) => ({ id: `section-${i + 1}`, label: section.short ?? section.title })), [sections, tab]);

  const editCount = (e: Entity) => e.texts.reduce((n, d) => n + langsOf(d).filter((l) => texts.has(textId(d, l))).length, 0) + e.media.filter((m) => media.has(m.slot)).length;

  const mergeContents = (rows: SiteContentRow[]) => setData((d) => ({ ...d, contents: [...d.contents.filter((r) => !rows.some((x) => x.id === r.id)), ...rows] }));

  /** Save a list's order and membership; null = back to the built-in list (the row stays, unpublished) */
  const saveList = async (list: ListDef, ids: string[] | null): Promise<boolean> => {
    const parsed = idListSchema.safeParse(ids ?? list.ids);
    if (!parsed.success) {
      toast(false, parsed.error.issues[0]?.message ?? "รายการไม่ถูกต้อง");
      return false;
    }
    setListBusy(true);
    try {
      const { data: rows, error: failed } = await getSupabase()
        .from("site_contents")
        .upsert([{ page: list.page, key: list.key, lang: "th", value: JSON.stringify(parsed.data), published: ids !== null, updated_by: userId }], { onConflict: "page,key,lang" })
        .select(CONTENT_COLUMNS);
      if (failed) throw failed;
      mergeContents((rows ?? []) as SiteContentRow[]);
      return true;
    } catch (e) {
      toast(false, errorText(e));
      return false;
    } finally {
      setListBusy(false);
    }
  };

  const move = async (list: ListDef, index: number, by: -1 | 1) => {
    const to = index + by;
    if (to < 0 || to >= list.ids.length) return;
    const ids = [...list.ids];
    [ids[index], ids[to]] = [ids[to], ids[index]];
    if (await saveList(list, ids)) toast(true, "บันทึกลำดับใหม่แล้ว");
  };

  const closeForm = () => {
    setEditing(null);
    setAdding(null);
  };

  return (
    <>
      <PageHeader
        title="จัดการหน้าเว็บไซต์"
        description="แก้ไขข้อความ รูปภาพ โลโก้ คลิป และเอกสารของทุกหน้าในเว็บไซต์ — ช่องที่เว้นว่างจะใช้ค่าเดิมของเว็บไซต์"
      />

      {error && (
        <div className="mb-4">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      )}

      <Tabs<Tab>
        tabs={[
          { value: "home", label: "หน้าแรก (Hero และ About)" },
          { value: "businesses", label: "กลุ่มธุรกิจและโลโก้" },
          { value: "about", label: "เกี่ยวกับเรา (/about/)" },
          { value: "foundation", label: "มูลนิธิ (/foundation/)" },
          { value: "downloads", label: "ดาวน์โหลดเอกสาร (/downloads/)" },
          { value: "global", label: "ข้อมูลติดต่อและส่วนกลาง" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {loading ? (
        <Card className="overflow-hidden">
          <TableSkeleton columns={3} rows={6} />
        </Card>
      ) : !data ? null : (
        <div className="space-y-5">
          {/* Jump list — the longer tabs have many sections */}
          {jumpTargets.length > 3 && <SectionJumpBar key={tab} targets={jumpTargets} />}

          {sections[tab].map((section, sectionIndex) => {
            const list = section.list;
            return (
              <Card key={section.title} className="scroll-mt-36 overflow-hidden lg:scroll-mt-20" id={`section-${sectionIndex + 1}`}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[#D4AF37]/25 bg-[#FBF8F0] px-5 py-3">
                  <div className="min-w-0 flex-1 basis-64">
                    <h2 className="font-kanit text-[17px] font-semibold text-[#0F172A]">{section.title}</h2>
                    {section.note && <p className="text-sm text-[#0F172A]/55">{section.note}</p>}
                  </div>
                  {list && (
                    <div className="flex flex-wrap items-center gap-2">
                      {list.edited && (
                        <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} disabled={listBusy} onClick={() => setResetting(list)}>
                          <RotateCcw className="h-4 w-4" aria-hidden /> ใช้รายการเดิมของเว็บไซต์
                        </button>
                      )}
                      <button
                        type="button"
                        className={`${btnPrimary} px-3 py-1.5 text-sm`}
                        disabled={listBusy || list.ids.length >= LIST_MAX}
                        onClick={() => {
                          const id = newItemId();
                          setAdding({ list, id });
                          setEditing(list.create(id));
                        }}
                      >
                        <Plus className="h-4 w-4" aria-hidden /> {list.addLabel}
                      </button>
                    </div>
                  )}
                </div>
                <ul className="divide-y divide-[#F1E9D6]">
                  {section.entities.map((e, index) => {
                    const n = editCount(e);
                    const thumb = e.media.map((m) => media.get(m.slot)).find((r) => r && !isVideoType(r.mime_type) && !isPdfType(r.mime_type));
                    const src = thumb ? assetUrl(thumb.path) : e.thumb;
                    return (
                      <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                        {list && <span className="w-6 shrink-0 text-center font-kanit text-sm text-[#0F172A]/40">{index + 1}</span>}
                        <span className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#D4AF37]/25 bg-[#F4F1EA]">
                          {src && (
                            // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail (site file or storage URL)
                            <img src={src} alt="" loading="lazy" className="h-full w-full object-contain" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1 basis-48">
                          <p className="truncate text-[#0F172A]">{e.title}</p>
                          {e.subtitle && <p className="truncate text-sm text-[#0F172A]/55">{e.subtitle}</p>}
                        </div>
                        <Badge tone={n > 0 ? "gold" : "gray"}>{n > 0 ? `แก้ไขแล้ว ${n} รายการ` : "ค่าเดิมของเว็บไซต์"}</Badge>
                        {list && (
                          <span className="flex items-center gap-1">
                            <button type="button" className={`${btnGhost} px-2 py-1.5`} aria-label={`เลื่อน “${e.title}” ขึ้น`} title="เลื่อนขึ้น" disabled={listBusy || index === 0} onClick={() => move(list, index, -1)}>
                              <ArrowUp className="h-4 w-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              className={`${btnGhost} px-2 py-1.5`}
                              aria-label={`เลื่อน “${e.title}” ลง`}
                              title="เลื่อนลง"
                              disabled={listBusy || index === list.ids.length - 1}
                              onClick={() => move(list, index, 1)}
                            >
                              <ArrowDown className="h-4 w-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              className={`${btnGhost} px-2 py-1.5 text-[#A3271B]`}
                              aria-label={`นำ “${e.title}” ออกจากรายการ`}
                              title="นำออกจากรายการ"
                              disabled={listBusy || list.ids.length <= 1}
                              onClick={() => setRemoving({ list, id: list.ids[index], title: e.title })}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden />
                            </button>
                          </span>
                        )}
                        <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={() => setEditing(e)}>
                          <Pencil className="h-4 w-4" aria-hidden /> แก้ไข
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            );
          })}
        </div>
      )}

      <p className="mt-4 text-sm text-[#0F172A]/50">
        หมายเหตุ: หน้าเว็บไซต์อ่านค่าที่บันทึกจากฐานข้อมูลโดยตรง ไม่ต้อง build ใหม่ ข้อความภาษาไทยแสดงกับผู้เข้าชมภาษาไทย ข้อความ English แสดงกับผู้เข้าชมภาษาอังกฤษ
        ส่วนภาษาจีนและญี่ปุ่นยังใช้คำแปลเดิมของเว็บไซต์ (รายการที่เพิ่มใหม่จะแสดงเป็นภาษาอังกฤษ หรือภาษาไทยถ้าไม่ได้กรอกภาษาอังกฤษ) ไฟล์ที่อัปโหลดเปิดดูได้แบบสาธารณะ
        จึงไม่ควรอัปโหลดเอกสารภายใน
      </p>

      {editing && (
        <EntityForm
          key={editing.id}
          entity={editing}
          isNew={adding !== null}
          texts={texts}
          media={media}
          onClose={closeForm}
          onSaved={async (contents, mediaRows) => {
            setData((d) => ({
              contents: [...d.contents.filter((r) => !contents.some((x) => x.id === r.id)), ...contents],
              media: [...d.media.filter((r) => !mediaRows.some((x) => x.id === r.id)), ...mediaRows],
            }));
            // A new item only shows on the website once it is in its list
            if (adding && !(await saveList(adding.list, [...adding.list.ids, adding.id]))) return;
            closeForm();
            toast(true, adding ? "เพิ่มรายการใหม่แล้ว" : `บันทึก “${editing.title}” แล้ว`);
          }}
        />
      )}

      {removing && (
        <ConfirmDialog
          title="นำรายการนี้ออก?"
          confirmLabel="นำออก"
          busy={listBusy}
          onCancel={() => setRemoving(null)}
          onConfirm={async () => {
            const ok = await saveList(
              removing.list,
              removing.list.ids.filter((id) => id !== removing.id),
            );
            setRemoving(null);
            if (ok) toast(true, `นำ “${removing.title}” ออกจากหน้าเว็บไซต์แล้ว`);
          }}
        >
          “{removing.title}” จะไม่แสดงบนหน้าเว็บไซต์อีก รายการที่มีอยู่เดิมของเว็บไซต์นำกลับมาได้ด้วยปุ่ม “ใช้รายการเดิมของเว็บไซต์”
        </ConfirmDialog>
      )}

      {resetting && (
        <ConfirmDialog
          title="กลับไปใช้รายการเดิมของเว็บไซต์?"
          confirmLabel="ใช้รายการเดิม"
          busy={listBusy}
          onCancel={() => setResetting(null)}
          onConfirm={async () => {
            const ok = await saveList(resetting, null);
            setResetting(null);
            if (ok) toast(true, "กลับไปใช้รายการเดิมของเว็บไซต์แล้ว");
          }}
        >
          ลำดับและรายการจะกลับเป็นแบบที่มากับเว็บไซต์ รายการที่เพิ่มเองจะไม่แสดง ส่วนข้อความและรูปที่แก้ไว้ในรายการเดิมยังคงอยู่
        </ConfirmDialog>
      )}
    </>
  );
}

type MediaState = MediaValue & { reset: boolean };

function EntityForm({
  entity,
  isNew,
  texts,
  media,
  onClose,
  onSaved,
}: {
  entity: Entity;
  isNew: boolean;
  texts: Map<string, SiteContentRow>;
  media: Map<string, SiteMediaRow>;
  onClose: () => void;
  onSaved: (contents: SiteContentRow[], media: SiteMediaRow[]) => void | Promise<void>;
}) {
  const { userId } = useAdmin();
  const toast = useToast();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(entity.texts.flatMap((d) => langsOf(d).map((l) => [textId(d, l), texts.get(textId(d, l))?.value ?? ""]))),
  );
  const builtIn = (m: MediaDef): MediaState => ({ url: m.builtIn, video: Boolean(m.builtIn && m.builtInVideo), file: null, reset: false });
  const [files, setFiles] = useState<Record<string, MediaState>>(() =>
    Object.fromEntries(
      entity.media.map((m) => {
        const row = media.get(m.slot);
        return [m.slot, row ? { url: assetUrl(row.path), video: isVideoType(row.mime_type), file: null, reset: false } : builtIn(m)];
      }),
    ),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    // Plain text only: siteTextSchema drops tags, angle brackets and control characters
    const found: Record<string, string> = {};
    const contentRows: { page: string; key: string; lang: Lang; value: string; published: boolean; updated_by: string }[] = [];
    for (const d of entity.texts) {
      for (const lang of langsOf(d)) {
        const id = textId(d, lang);
        const parsed = siteTextSchema(d.max, Boolean(d.multiline), Boolean(d.numeric)).safeParse(values[id] ?? "");
        if (!parsed.success) {
          found[id] = parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง";
          continue;
        }
        const value = parsed.data;
        if (d.required && lang === "th" && value === "") {
          found[id] = "จำเป็นต้องกรอก";
          continue;
        }
        if (d.year && value !== "" && !(/^\d{4}$/.test(value) && validYear(Number(value)))) {
          found[id] = "กรอกปี พ.ศ. 4 หลัก เช่น 2518";
          continue;
        }
        if (d.format && value !== "") {
          const shaped = FORMAT[d.format].safeParse(value);
          if (!shaped.success) {
            found[id] = shaped.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง";
            continue;
          }
        }
        if (d.choices && !d.choices.some((c) => c.value === value)) {
          found[id] = "เลือกจากรายการ";
          continue;
        }
        const before = texts.get(id)?.value ?? "";
        if (value === before) continue;
        // "" = back to the built-in text: the row stays, unpublished
        contentRows.push({ page: d.page, key: d.key, lang, value, published: value !== "", updated_by: userId });
      }
    }
    for (const m of entity.media) {
      const state = files[m.slot];
      if (m.required && !state.file && (state.reset || !media.has(m.slot))) found[mediaErrorId(m.slot)] = "กรุณาเลือกรูป";
    }
    if (Object.keys(found).length > 0) {
      setErrors(found);
      toast(false, "กรุณาตรวจสอบข้อมูลในช่องที่มีข้อความสีแดง");
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const supabase = getSupabase();
      const mediaRows: { slot: string; bucket: string; path: string; mime_type: string | null; published: boolean; uploaded_by: string }[] = [];
      for (const m of entity.media) {
        const state = files[m.slot];
        const row = media.get(m.slot);
        if (state.file) {
          const up = await uploadAsset(state.file, m.folder, m.kinds);
          mediaRows.push({ slot: m.slot, bucket: ASSET_BUCKET, path: up.path, mime_type: up.mime, published: true, uploaded_by: userId });
          // The size shown next to a document ("4.2 MB") is recorded with the file
          if (m.sizeKey) contentRows.push({ ...m.sizeKey, lang: "th", value: formatBytes(state.file.size), published: true, updated_by: userId });
        } else if (state.reset && row) {
          mediaRows.push({ slot: m.slot, bucket: ASSET_BUCKET, path: row.path, mime_type: row.mime_type, published: false, uploaded_by: userId });
          if (m.sizeKey && texts.has(textId(m.sizeKey, "th"))) contentRows.push({ ...m.sizeKey, lang: "th", value: "", published: false, updated_by: userId });
        }
      }
      let savedContents: SiteContentRow[] = [];
      let savedMedia: SiteMediaRow[] = [];
      if (contentRows.length > 0) {
        const { data, error } = await supabase.from("site_contents").upsert(contentRows, { onConflict: "page,key,lang" }).select(CONTENT_COLUMNS);
        if (error) throw error;
        savedContents = (data ?? []) as SiteContentRow[];
      }
      if (mediaRows.length > 0) {
        const { data, error } = await supabase.from("site_media").upsert(mediaRows, { onConflict: "slot" }).select("id, slot, bucket, path, mime_type, published, updated_at");
        if (error) throw error;
        savedMedia = (data ?? []) as SiteMediaRow[];
      }
      await onSaved(savedContents, savedMedia);
    } catch (e) {
      toast(false, e instanceof Error && !("code" in e) ? e.message : errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      title={entity.title}
      subtitle={isNew ? "กรอกข้อมูลของรายการใหม่ แล้วกดบันทึก — รายการจะขึ้นหน้าเว็บไซต์ทันที" : "เว้นช่องว่างเพื่อใช้ค่าเดิมของเว็บไซต์"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>
            ยกเลิก
          </button>
          <button type="submit" form="site-content-form" className={btnPrimary} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
            บันทึกและเผยแพร่
          </button>
        </>
      }
    >
      <form id="site-content-form" onSubmit={submit} className="space-y-5" noValidate>
        {entity.media.map((m) => {
          const state = files[m.slot];
          const saved = media.has(m.slot);
          const failed = errors[mediaErrorId(m.slot)];
          return (
            <div key={m.slot}>
              <MediaPicker
                label={m.label}
                kinds={m.kinds}
                wide={m.kinds.includes("video") || !(m.slot.endsWith("/logo") || m.slot.startsWith("about/person/"))}
                value={state}
                note={state.reset ? (m.builtIn === null ? "ไฟล์จะถูกนำออกจากหน้าเว็บไซต์เมื่อกดบันทึก" : "จะกลับไปใช้ค่าเดิมของเว็บไซต์เมื่อกดบันทึก") : m.note}
                onChange={(next) => setFiles((s) => ({ ...s, [m.slot]: { ...next, reset: false } }))}
                resetLabel={m.builtIn === null ? "นำไฟล์ออก" : undefined}
                onReset={(m.builtIn !== null || !m.required) && (saved || state.file) ? () => setFiles((s) => ({ ...s, [m.slot]: { ...builtIn(m), reset: saved } })) : undefined}
              />
              {failed && <p className="mt-1 text-[13px] text-[#A3271B]">{failed}</p>}
            </div>
          );
        })}

        {entity.texts.map((d) => (
          <fieldset key={d.key} className="space-y-2 rounded-2xl border border-[#D4AF37]/25 bg-white p-4">
            <legend className="px-1 font-kanit text-[15px] font-semibold text-[#0F172A]">
              {d.label}
              {d.required && <span className="text-[#A3271B]"> *</span>}
            </legend>
            {langsOf(d).map((lang) => {
              const id = textId(d, lang);
              const setValue = (e: { target: { value: string } }) => setValues((s) => ({ ...s, [id]: e.target.value }));
              const label = d.choices ? "เลือกรูปแบบ" : d.shared || d.year || d.format ? "ค่าที่ใช้ทุกภาษา" : lang === "th" ? "ไทย" : "English";
              if (d.choices) {
                return (
                  <Field key={id} label={label} error={errors[id]}>
                    <select value={values[id] ?? ""} className={inputCls} onChange={setValue}>
                      {d.choices.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                );
              }
              const common = {
                value: values[id] ?? "",
                placeholder: (lang === "th" ? d.th : d.en) || (d.required && lang === "th" ? "จำเป็นต้องกรอก" : d.required ? "เว้นว่างได้ — จะแสดงข้อความภาษาไทยแทน" : d.th ? "ใช้ค่าเดิมของเว็บไซต์" : "เว้นว่างได้"),
                maxLength: d.max,
                className: inputCls,
                onChange: setValue,
              };
              return (
                <Field key={id} label={label} error={errors[id]}>
                  {d.multiline ? <textarea rows={5} {...common} /> : <input inputMode={d.numeric ? "numeric" : undefined} {...common} />}
                </Field>
              );
            })}
          </fieldset>
        ))}
        <p className="text-[13px] text-[#0F172A]/50">
          {isNew ? "ช่องที่มีเครื่องหมาย * จำเป็นต้องกรอก ช่อง English เว้นว่างได้" : "ข้อความสีจางในช่องคือค่าที่เว็บไซต์ใช้อยู่ตอนนี้ — พิมพ์ทับเพื่อเปลี่ยน หรือเว้นว่างเพื่อใช้ค่านั้นต่อไป"}
        </p>
      </form>
    </Drawer>
  );
}
