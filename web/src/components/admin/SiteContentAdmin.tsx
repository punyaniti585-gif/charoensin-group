"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import { Loader2, Pencil, Save } from "lucide-react";
import { errorText, getSupabase } from "@/lib/admin/supabase";
import { siteTextSchema } from "@/lib/admin/schemas";
import { businessSections, homeSections, type Entity, type MediaDef, type Section, type TextDef } from "@/lib/admin/site-fields";
import type { SiteContentRow, SiteMediaRow } from "@/lib/admin/types";
import { isVideoType, uploadAsset } from "@/lib/admin/upload";
import { ASSET_BUCKET, assetUrl } from "@/lib/live";
import { useAdmin } from "./AdminShell";
import MediaPicker, { type MediaValue } from "./MediaPicker";
import { Badge, Card, Drawer, ErrorNote, Field, PageHeader, TableSkeleton, Tabs, btnGhost, btnPrimary, inputCls, useLoad, useToast } from "./ui";

/* /admin/site-content — texts, pictures, logos and clips of the home page and
   /businesses. Texts are site_contents rows, files go to the public
   "site-assets" bucket with a site_media row per slot (migrations 001, 005,
   006). An empty field means "use what is built into the website": the row
   is kept but unpublished, so staff who may not delete can still revert. */

type Tab = "home" | "businesses";
type Lang = "th" | "en";

interface Data {
  contents: SiteContentRow[];
  media: SiteMediaRow[];
}

const textId = (d: Pick<TextDef, "page" | "key">, lang: Lang) => `${d.page}:${d.key}:${lang}`;
const langsOf = (d: TextDef): Lang[] => (d.shared ? ["th"] : ["th", "en"]);

export default function SiteContentAdmin() {
  const load = useCallback(async (): Promise<Data> => {
    const supabase = getSupabase();
    const [contents, media] = await Promise.all([
      supabase.from("site_contents").select("id, page, key, lang, value, published, updated_at").in("page", ["home", "businesses"]).in("lang", ["th", "en"]),
      supabase.from("site_media").select("id, slot, bucket, path, mime_type, published, updated_at").eq("bucket", ASSET_BUCKET),
    ]);
    if (contents.error) throw contents.error;
    if (media.error) throw media.error;
    return { contents: (contents.data ?? []) as SiteContentRow[], media: (media.data ?? []) as SiteMediaRow[] };
  }, []);

  const { data, error, loading, reload, setData } = useLoad(load);
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("home");
  const [editing, setEditing] = useState<Entity | null>(null);

  const sections = useMemo<Record<Tab, Section[]>>(() => ({ home: homeSections(), businesses: businessSections() }), []);

  // Only published, non-empty rows count as an edit
  const texts = useMemo(() => new Map((data?.contents ?? []).filter((r) => r.published && r.value.trim()).map((r) => [textId(r as { page: TextDef["page"]; key: string }, r.lang as Lang), r])), [data]);
  const media = useMemo(() => new Map((data?.media ?? []).filter((r) => r.published).map((r) => [r.slot, r])), [data]);

  const editCount = (e: Entity) => e.texts.reduce((n, d) => n + langsOf(d).filter((l) => texts.has(textId(d, l))).length, 0) + e.media.filter((m) => media.has(m.slot)).length;

  return (
    <>
      <PageHeader
        title="จัดการหน้าเว็บไซต์"
        description="แก้ไขข้อความ รูปภาพ โลโก้ และคลิปของหน้าแรกและหน้าธุรกิจของเรา — ช่องที่เว้นว่างจะใช้ค่าเดิมของเว็บไซต์"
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
          {sections[tab].map((section) => (
            <Card key={section.title} className="overflow-hidden">
              <div className="border-b border-[#D4AF37]/25 bg-[#FBF8F0] px-5 py-3">
                <h2 className="font-kanit text-[17px] font-semibold text-[#0F172A]">{section.title}</h2>
                {section.note && <p className="text-sm text-[#0F172A]/55">{section.note}</p>}
              </div>
              <ul className="divide-y divide-[#F1E9D6]">
                {section.entities.map((e) => {
                  const n = editCount(e);
                  const thumb = e.media.map((m) => media.get(m.slot)).find((r) => r && !isVideoType(r.mime_type));
                  const src = thumb ? assetUrl(thumb.path) : e.thumb;
                  return (
                    <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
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
                      <button type="button" className={`${btnGhost} px-3 py-1.5 text-sm`} onClick={() => setEditing(e)}>
                        <Pencil className="h-4 w-4" aria-hidden /> แก้ไข
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}

      <p className="mt-4 text-sm text-[#0F172A]/50">
        หมายเหตุ: หน้าเว็บไซต์อ่านค่าที่บันทึกจากฐานข้อมูลโดยตรง ไม่ต้อง build ใหม่ ข้อความภาษาไทยแสดงกับผู้เข้าชมภาษาไทย ข้อความ English แสดงกับผู้เข้าชมภาษาอังกฤษ
        ส่วนภาษาจีนและญี่ปุ่นยังใช้คำแปลเดิมของเว็บไซต์ ไฟล์ที่อัปโหลดเปิดดูได้แบบสาธารณะ จึงไม่ควรอัปโหลดเอกสารภายใน
      </p>

      {editing && (
        <EntityForm
          key={editing.id}
          entity={editing}
          texts={texts}
          media={media}
          onClose={() => setEditing(null)}
          onSaved={(contents, mediaRows) => {
            setData((d) => ({
              contents: [...d.contents.filter((r) => !contents.some((x) => x.id === r.id)), ...contents],
              media: [...d.media.filter((r) => !mediaRows.some((x) => x.id === r.id)), ...mediaRows],
            }));
            setEditing(null);
            toast(true, `บันทึก “${editing.title}” แล้ว`);
          }}
        />
      )}
    </>
  );
}

type MediaState = MediaValue & { reset: boolean };

function EntityForm({
  entity,
  texts,
  media,
  onClose,
  onSaved,
}: {
  entity: Entity;
  texts: Map<string, SiteContentRow>;
  media: Map<string, SiteMediaRow>;
  onClose: () => void;
  onSaved: (contents: SiteContentRow[], media: SiteMediaRow[]) => void;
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
        const before = texts.get(id)?.value ?? "";
        if (parsed.data === before) continue;
        // "" = back to the built-in text: the row stays, unpublished
        contentRows.push({ page: d.page, key: d.key, lang, value: parsed.data, published: parsed.data !== "", updated_by: userId });
      }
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
        } else if (state.reset && row) {
          mediaRows.push({ slot: m.slot, bucket: ASSET_BUCKET, path: row.path, mime_type: row.mime_type, published: false, uploaded_by: userId });
        }
      }
      let savedContents: SiteContentRow[] = [];
      let savedMedia: SiteMediaRow[] = [];
      if (contentRows.length > 0) {
        const { data, error } = await supabase.from("site_contents").upsert(contentRows, { onConflict: "page,key,lang" }).select("id, page, key, lang, value, published, updated_at");
        if (error) throw error;
        savedContents = (data ?? []) as SiteContentRow[];
      }
      if (mediaRows.length > 0) {
        const { data, error } = await supabase.from("site_media").upsert(mediaRows, { onConflict: "slot" }).select("id, slot, bucket, path, mime_type, published, updated_at");
        if (error) throw error;
        savedMedia = (data ?? []) as SiteMediaRow[];
      }
      onSaved(savedContents, savedMedia);
    } catch (e) {
      toast(false, e instanceof Error && !("code" in e) ? e.message : errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      title={entity.title}
      subtitle="เว้นช่องว่างเพื่อใช้ค่าเดิมของเว็บไซต์"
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
          return (
            <MediaPicker
              key={m.slot}
              label={m.label}
              kinds={m.kinds}
              wide={m.kinds.includes("video") || !m.slot.endsWith("/logo")}
              value={state}
              note={state.reset ? "จะกลับไปใช้ค่าเดิมของเว็บไซต์เมื่อกดบันทึก" : m.note}
              onChange={(next) => setFiles((s) => ({ ...s, [m.slot]: { ...next, reset: false } }))}
              onReset={saved || state.file ? () => setFiles((s) => ({ ...s, [m.slot]: { ...builtIn(m), reset: saved } })) : undefined}
            />
          );
        })}

        {entity.texts.map((d) => (
          <fieldset key={d.key} className="space-y-2 rounded-2xl border border-[#D4AF37]/25 bg-white p-4">
            <legend className="px-1 font-kanit text-[15px] font-semibold text-[#0F172A]">{d.label}</legend>
            {langsOf(d).map((lang) => {
              const id = textId(d, lang);
              const placeholder = (lang === "th" ? d.th : d.en) || "ใช้ค่าเดิมของเว็บไซต์";
              const common = {
                value: values[id] ?? "",
                placeholder,
                maxLength: d.max,
                className: inputCls,
                onChange: (e: { target: { value: string } }) => setValues((s) => ({ ...s, [id]: e.target.value })),
              };
              return (
                <Field key={id} label={d.shared ? "ค่าที่ใช้ทุกภาษา" : lang === "th" ? "ไทย" : "English"} error={errors[id]}>
                  {d.multiline ? <textarea rows={5} {...common} /> : <input inputMode={d.numeric ? "numeric" : undefined} {...common} />}
                </Field>
              );
            })}
          </fieldset>
        ))}
        <p className="text-[13px] text-[#0F172A]/50">ข้อความสีจางในช่องคือค่าที่เว็บไซต์ใช้อยู่ตอนนี้ — พิมพ์ทับเพื่อเปลี่ยน หรือเว้นว่างเพื่อใช้ค่านั้นต่อไป</p>
      </form>
    </Drawer>
  );
}
