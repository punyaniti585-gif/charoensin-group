import { heroCopy } from "@/components/home/hero-data";
import { businessGroups } from "@/data/businesses-data";
import { manifestoStats } from "@/data/home-data";
import { ventures } from "@/data/ventures-data";
import { getHomeCopy } from "@/i18n";
import { translateMenuLabel } from "@/i18n/menu";
import { FOUNDED_LABEL, SLOT, type SitePage } from "@/lib/site-content";
import type { AssetFolder, AssetKind } from "./upload";

/* ==========================================================================
   /admin/site-content — what can be edited, and where it is stored.
   --------------------------------------------------------------------------
   Every text is one site_contents row per language (page + key), every file
   one site_media row (slot). The public pages read the same keys and slots
   through src/lib/site-content.ts, so a field added here needs a reader
   there. `th` / `en` are the values built into the website today, shown as
   the placeholder of an empty field.
   ========================================================================== */

export interface TextDef {
  page: SitePage;
  key: string;
  label: string;
  max: number;
  multiline?: boolean;
  /** digits only */
  numeric?: boolean;
  /** one value for every language (stored under lang 'th') */
  shared?: boolean;
  /** a Buddhist-era year (implies numeric + shared) */
  year?: boolean;
  /** pick one of these instead of typing ("" = the website's own value) */
  choices?: { value: string; label: string }[];
  /** the value must look like this (checked when not empty); implies one value for every language */
  format?: "url" | "email" | "phone";
  /** the Thai value may not be left empty (items added in the back office have no built-in text) */
  required?: boolean;
  th: string;
  en: string;
}

export interface MediaDef {
  slot: string;
  label: string;
  kinds: AssetKind[];
  folder: AssetFolder;
  /** What the website shows when nothing is uploaded */
  builtIn: string | null;
  builtInVideo?: boolean;
  note?: string;
  /** a file must be uploaded (items added in the back office have no built-in picture) */
  required?: boolean;
  /** site_contents key (same page as the entity, lang 'th') that keeps the uploaded file's size, e.g. "4.2 MB" */
  sizeKey?: { page: SitePage; key: string };
}

export interface Entity {
  id: string;
  title: string;
  subtitle?: string;
  thumb?: string | null;
  texts: TextDef[];
  media: MediaDef[];
}

/** A section whose entities are a list the back office can add to, remove from and reorder */
export interface ListDef {
  page: SitePage;
  /** site_contents key (lang 'th') holding the JSON array of ids */
  key: string;
  /** ids in the order shown now */
  ids: string[];
  /** true when a saved list replaces the built-in one */
  edited: boolean;
  addLabel: string;
  /** builds the (empty) form of a new item */
  create: (id: string) => Entity;
}

export interface Section {
  title: string;
  /** Short label for the jump bar (the title when omitted) */
  short?: string;
  note?: string;
  entities: Entity[];
  list?: ListDef;
}

/** English text the site already has for a Thai phrase ("" when there is none) */
const en = (th: string | undefined) => {
  if (!th) return "";
  const hit = translateMenuLabel(th, "en");
  return hit === th ? "" : hit;
};

export function homeSections(): Section[] {
  const th = getHomeCopy("th").manifesto;
  const eng = getHomeCopy("en").manifesto;
  const text = (key: string, label: string, max: number, thValue: string, enValue: string, more: Partial<TextDef> = {}): TextDef => ({ page: "home", key, label, max, th: thValue, en: enValue, ...more });

  return [
    {
      title: "Hero",
      note: "ภาพหรือคลิปพื้นหลังของจอแรกบนหน้าแรก",
      entities: [
        {
          id: "home-hero",
          title: "พื้นหลัง Hero",
          subtitle: "ภาพหรือวิดีโอ (วิดีโอเล่นวนแบบปิดเสียง)",
          thumb: heroCopy.frameImage,
          texts: [],
          media: [{ slot: SLOT.homeHero, label: "ภาพหรือวิดีโอพื้นหลัง", kinds: ["image", "video"], folder: "home", builtIn: heroCopy.frameImage, note: "แนะนำภาพแนวนอนกว้างอย่างน้อย 1920px หรือคลิปสั้นไม่เกิน 50 MB" }],
        },
      ],
    },
    {
      title: "เกี่ยวกับกลุ่มเจริญสิน",
      entities: [
        {
          id: "home-about",
          title: "หัวข้อและข้อความแนะนำ",
          subtitle: th.title,
          texts: [
            text("about.title", "หัวข้อ", 120, th.title, eng.title),
            text("about.vision", "ข้อความแนะนำ ย่อหน้าที่ 1", 1200, th.vision, eng.vision, { multiline: true }),
            text("about.story", "ข้อความแนะนำ ย่อหน้าที่ 2", 800, th.story, eng.story, { multiline: true }),
          ],
          media: [],
        },
        {
          id: "home-stats",
          title: "ตัวเลขสถิติ 3 ช่อง",
          subtitle: th.strengths.map((s) => `${s.value} ${s.label}`).join(" · "),
          texts: th.strengths.flatMap((s, i) => [
            text(`about.stat.${i + 1}.value`, `ช่องที่ ${i + 1} — ตัวเลข`, 6, s.value, s.value, { numeric: true, shared: true }),
            text(`about.stat.${i + 1}.label`, `ช่องที่ ${i + 1} — คำอธิบาย`, 60, s.label, eng.strengths[i]?.label ?? ""),
          ]),
          media: [],
        },
      ],
    },
    {
      title: "รูปสไลด์ 4 ภาพ",
      note: "การ์ดรูปด้านซ้ายของส่วน “เกี่ยวกับกลุ่มเจริญสิน” ที่สลับภาพพร้อมตัวเลข",
      entities: manifestoStats.map((s, i) => ({
        id: `home-slide-${i + 1}`,
        title: `สไลด์ ${String(i + 1).padStart(2, "0")}`,
        subtitle: `${s.value} ${s.unit} · ${s.label}`,
        thumb: s.image,
        texts: [
          text(`slide.${i + 1}.value`, "ตัวเลข", 12, s.value, s.value, { numeric: true, shared: true }),
          text(`slide.${i + 1}.unit`, "หน่วย", 30, s.unit, eng.stats[i]?.unit ?? ""),
          text(`slide.${i + 1}.label`, "หัวข้อ", 60, s.label, eng.stats[i]?.label ?? ""),
          text(`slide.${i + 1}.note`, "คำอธิบาย", 120, s.note, eng.stats[i]?.note ?? ""),
        ],
        media: [{ slot: SLOT.homeSlide(i + 1), label: "รูปสไลด์", kinds: ["image"], folder: "home", builtIn: s.image }],
      })),
    },
  ];
}

export function businessSections(): Section[] {
  const text = (key: string, label: string, max: number, thValue: string | undefined, enValue: string, more: Partial<TextDef> = {}): TextDef => ({
    page: "businesses",
    key,
    label,
    max,
    th: thValue ?? "",
    en: enValue,
    ...more,
  });

  const groups: Section[] = businessGroups.map((g) => ({
    title: `${g.number} · ${g.nameTh}`,
    short: g.nameTh,
    entities: [
      {
        id: `group-${g.id}`,
        title: `กลุ่มธุรกิจ: ${g.nameTh}`,
        subtitle: "รูปปก ชื่อกลุ่ม คำโปรย และคำอธิบาย",
        thumb: g.image,
        texts: [
          text(`group.${g.id}.name`, "ชื่อกลุ่มธุรกิจ", 120, g.nameTh, g.nameEn),
          text(`group.${g.id}.tagline`, "คำโปรย", 200, g.tagline, en(g.tagline)),
          text(`group.${g.id}.description`, "คำอธิบาย", 1200, g.description, en(g.description), { multiline: true }),
        ],
        media: [{ slot: SLOT.groupCover(g.id), label: "รูปปกกลุ่มธุรกิจ", kinds: ["image"], folder: "businesses", builtIn: g.image }],
      },
      ...g.companies.map((c) => {
        const founded = c.facts?.find((f) => f.label === FOUNDED_LABEL)?.value ?? "";
        return {
          id: `company-${c.id}`,
          title: c.nameTh,
          subtitle: c.nameEn ?? c.shortName,
          thumb: c.logo,
          texts: [
            text(`company.${c.id}.name`, "ชื่อบริษัท", 200, c.nameTh, c.nameEn ?? ""),
            text(`company.${c.id}.founded`, "ปีที่ก่อตั้ง (ตัวเลข เช่น 2548)", 4, founded, founded, { numeric: true, shared: true }),
            text(`company.${c.id}.tagline`, "คำโปรย", 200, c.tagline, en(c.tagline)),
            text(`company.${c.id}.description`, "คำอธิบายบริษัท", 2000, c.description, en(c.description), { multiline: true }),
          ],
          media: [
            { slot: SLOT.companyLogo(c.id), label: "โลโก้", kinds: ["image"] as AssetKind[], folder: "businesses" as AssetFolder, builtIn: c.logo, note: "PNG หรือ WebP พื้นหลังโปร่งใส ไม่เกิน 5 MB (ไม่รับ SVG)" },
            { slot: SLOT.companyCover(c.id), label: "รูปปกบริษัท", kinds: ["image"] as AssetKind[], folder: "businesses" as AssetFolder, builtIn: c.image ?? g.image },
          ],
        };
      }),
    ],
  }));

  const clips: Section = {
    title: "คลิปวิดีโอพรีเซนต์",
    short: "คลิปวิดีโอ",
    note: "คลิปในส่วน Ventures ของหน้าแรก และส่วนวิดีโอของหน้าข่าวสาร",
    entities: ventures.map((v) => ({
      id: `venture-${v.id}`,
      title: v.nameTh,
      subtitle: v.video ? (v.video.type === "youtube" ? "ปัจจุบัน: วิดีโอจาก YouTube" : "ปัจจุบัน: ไฟล์วิดีโอของเว็บไซต์") : "ปัจจุบัน: ยังไม่มีคลิป",
      thumb: v.mediaImage ?? v.heroImage,
      texts: [],
      media: [
        {
          slot: SLOT.ventureVideo(v.id),
          label: "คลิปวิดีโอ",
          kinds: ["video"] as AssetKind[],
          folder: "ventures" as AssetFolder,
          builtIn: v.video?.type === "mp4" ? v.video.url : null,
          builtInVideo: true,
          note: "MP4 หรือ WebM ไม่เกิน 50 MB — คลิปที่อัปโหลดจะแทนคลิปเดิมของเว็บไซต์",
        },
      ],
    })),
  };

  return [...groups, clips];
}
