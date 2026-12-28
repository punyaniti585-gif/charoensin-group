import { heroCopy, heroPillars } from "@/components/home/hero-data";
import { businessGroups, businessHero, businessManifesto, businessStats } from "@/data/businesses-data";
import { growthMilestones, manifestoStats } from "@/data/home-data";
import { ventures } from "@/data/ventures-data";
import { getHomeCopy } from "@/i18n";
import { translateMenuLabel } from "@/i18n/menu";
import { HOME_LIST, HOME_SLOT, PHILOSOPHY_BUILTIN } from "@/lib/home-content";
import { FOUNDED_LABEL, GALLERY_SLOTS, LINES_MAX, SLOT, type SitePage } from "@/lib/site-content";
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
  /** Where this section shows on the website (opened by "ดูหน้าเว็บส่วนนี้") */
  href?: string;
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

/** Saved state the home tab needs: the philosophy list (null = built-in) and a lookup of saved texts */
export interface HomeState {
  philosophy: string[] | null;
  saved: (key: string, lang: "th" | "en") => string;
}

const COUNTRY_CODES = Object.keys(getHomeCopy("th").global.map.countries);

export function homeSections(state: HomeState): Section[] {
  const TH = getHomeCopy("th");
  const EN = getHomeCopy("en");
  const th = TH.manifesto;
  const eng = EN.manifesto;
  const text = (key: string, label: string, max: number, thValue: string, enValue: string, more: Partial<TextDef> = {}): TextDef => ({ page: "home", key, label, max, th: thValue, en: enValue, ...more });

  const philosophyEntity = (id: string, position: number): Entity => {
    const b = PHILOSOPHY_BUILTIN.find((p) => p.id === id);
    const k = (f: string) => `philosophy.${id}.${f}`;
    const title = state.saved(k("title"), "th") || b?.title || "";
    return {
      id: `home-philosophy-${id}`,
      title: title ? `${String(position + 1).padStart(2, "0")} · ${title}` : "ค่านิยมข้อใหม่",
      subtitle: b ? b.enTitle : "เพิ่มโดยแอดมิน",
      thumb: b?.image ?? null,
      texts: [
        text(k("title"), "หัวข้อ", 60, b?.title ?? "", b ? (EN.philosophy.items[b.index]?.title ?? "") : "", { required: !b }),
        text(k("enTitle"), "หัวข้อภาษาอังกฤษ (ตัวพิมพ์เล็กเหนือหัวข้อ แสดงทุกภาษา)", 60, b?.enTitle ?? "", b?.enTitle ?? "", { shared: true }),
        text(k("desc"), "คำอธิบาย", 400, b?.desc ?? "", b ? (EN.philosophy.items[b.index]?.desc ?? "") : "", { multiline: true, required: !b }),
      ],
      media: [
        {
          slot: HOME_SLOT.philosophy(id),
          label: "รูปประกอบ",
          kinds: ["image"],
          folder: "home",
          builtIn: b?.image ?? null,
          required: !b,
          note: "แนะนำ 1200 x 1000 px (แนวนอน 6:5) JPG หรือ WebP ไม่เกิน 5 MB — ข้อความสีขาวจะทับด้านล่างของรูป",
        },
      ],
    };
  };
  const philosophyIds = state.philosophy ?? PHILOSOPHY_BUILTIN.map((p) => p.id);

  return [
    {
      title: "Hero (จอแรก)",
      short: "Hero",
      href: "/",
      note: "จอแรกของหน้าแรก: ภาพหรือคลิปพื้นหลัง ตัวอักษรใหญ่ และการ์ด 5 กลุ่มธุรกิจ",
      entities: [
        {
          id: "home-hero",
          title: "พื้นหลัง Hero",
          subtitle: "ภาพหรือวิดีโอ (วิดีโอเล่นวนแบบปิดเสียง)",
          thumb: heroCopy.frameImage,
          texts: [],
          media: [{ slot: SLOT.homeHero, label: "ภาพหรือวิดีโอพื้นหลัง", kinds: ["image", "video"], folder: "home", builtIn: heroCopy.frameImage, note: "แนะนำ 1920 x 1080 px (16:9) JPG หรือ WebP ไม่เกิน 5 MB หรือคลิป MP4 / WebM ไม่เกิน 50 MB" }],
        },
        {
          id: "home-hero-text",
          thumb: heroCopy.frameImage,
          title: "ข้อความ Hero",
          subtitle: `${TH.hero.display} · ${TH.hero.title}`,
          texts: [
            text("hero.script", "ข้อความตัวเอียงเหนือชื่อ (แสดงทุกภาษา)", 80, TH.hero.script, TH.hero.script, { shared: true }),
            text("hero.display", "ชื่อตัวอักษรใหญ่", 16, TH.hero.display, EN.hero.display),
            text("hero.eyebrow", "ข้อความเล็กเหนือหัวข้อการ์ด", 40, TH.hero.eyebrow, EN.hero.eyebrow),
            text("hero.title", "หัวข้อเหนือการ์ด 5 กลุ่มธุรกิจ", 80, TH.hero.title, EN.hero.title),
            text("hero.tagline", "คำโปรยใต้หัวข้อ", 120, TH.hero.tagline, EN.hero.tagline),
            text("hero.contact", "ข้อความปุ่มติดต่อ (มุมขวาบน)", 30, TH.hero.contact, EN.hero.contact),
          ],
          media: [],
        },
        {
          id: "home-hero-pillars",
          title: "การ์ด 5 กลุ่มธุรกิจ",
          subtitle: "ชื่อและคำโปรยบนการ์ด — รูปของการ์ดใช้รูปปกกลุ่มธุรกิจ (แก้ในแท็บ “กลุ่มธุรกิจและโลโก้”)",
          thumb: heroPillars[0]?.image,
          texts: heroPillars.flatMap((p) => [
            text(`hero.pillar.${p.id}.name`, `การ์ด ${p.number} — ชื่อ`, 60, p.nameTh, EN.hero.pillars[p.id]?.name ?? ""),
            text(`hero.pillar.${p.id}.tagline`, `การ์ด ${p.number} — คำโปรย`, 80, p.tagline, EN.hero.pillars[p.id]?.tagline ?? ""),
          ]),
          media: [],
        },
      ],
    },
    {
      title: "เกี่ยวกับกลุ่มเจริญสิน",
      short: "เกี่ยวกับกลุ่ม",
      href: "/#manifesto-title",
      entities: [
        {
          id: "home-about",
          thumb: manifestoStats[0]?.image,
          title: "หัวข้อและข้อความแนะนำ",
          subtitle: th.title,
          texts: [
            text("about.tag", "ข้อความเล็กเหนือหัวข้อ (แสดงทุกภาษา)", 60, th.tag, th.tag, { shared: true }),
            text("about.title", "หัวข้อ", 120, th.title, eng.title),
            text("about.vision", "ข้อความแนะนำ ย่อหน้าที่ 1", 1200, th.vision, eng.vision, { multiline: true }),
            text("about.story", "ข้อความแนะนำ ย่อหน้าที่ 2", 800, th.story, eng.story, { multiline: true }),
            text("about.cta", "ข้อความบนปุ่ม", 40, th.cta, eng.cta),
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
      short: "รูปสไลด์",
      href: "/#manifesto-title",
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
        media: [{ slot: SLOT.homeSlide(i + 1), label: "รูปสไลด์", kinds: ["image"], folder: "home", builtIn: s.image, note: "แนะนำ 1200 x 1500 px (แนวตั้ง 4:5) JPG หรือ WebP ไม่เกิน 5 MB" }],
      })),
    },
    {
      title: "ฐานธุรกิจและการเติบโต",
      short: "ฐานธุรกิจ",
      href: "/#global-title",
      note: "ส่วนแผนที่ตลาดส่งออก และกราฟภาพรวมการเติบโต 3 ปี",
      entities: [
        {
          id: "home-global",
          title: "หัวข้อของส่วนแผนที่",
          subtitle: TH.global.title,
          texts: [
            text("global.eyebrow", "ข้อความเล็กเหนือหัวข้อ", 80, TH.global.eyebrow, EN.global.eyebrow),
            text("global.title", "หัวข้อ", 100, TH.global.title, EN.global.title),
            text("global.lead", "ข้อความนำ", 160, TH.global.lead, EN.global.lead),
            text("global.sub", "ข้อความรอง", 300, TH.global.sub, EN.global.sub, { multiline: true }),
          ],
          media: [],
        },
        {
          id: "home-countries",
          title: `ประเทศและภูมิภาคบนแผนที่ ${COUNTRY_CODES.length} รายการ`,
          subtitle: COUNTRY_CODES.map((c) => TH.global.map.countries[c].name).join(" · "),
          texts: COUNTRY_CODES.flatMap((c) => [
            text(`global.country.${c}.name`, `${TH.global.map.countries[c].name} — ชื่อประเทศ`, 40, TH.global.map.countries[c].name, EN.global.map.countries[c]?.name ?? ""),
            text(`global.country.${c}.desc`, `${TH.global.map.countries[c].name} — คำอธิบาย`, 120, TH.global.map.countries[c].desc, EN.global.map.countries[c]?.desc ?? ""),
          ]),
          media: [],
        },
        {
          id: "home-growth",
          title: "ภาพรวมการเติบโต 3 ปี",
          subtitle: growthMilestones.map((m) => `${m.year}: ${m.value}%+`).join(" · "),
          texts: [
            text("global.growthTitle", "หัวข้อ", 100, TH.global.growthTitle, EN.global.growthTitle),
            text("global.growthSub", "คำโปรย", 160, TH.global.growthSub, EN.global.growthSub),
            ...growthMilestones.flatMap((m, i) => [
              text(`global.milestone.${i + 1}.year`, `ปีที่ ${i + 1} — ปี พ.ศ.`, 4, m.year, m.year, { year: true }),
              text(`global.milestone.${i + 1}.value`, `ปีที่ ${i + 1} — ตัวเลขการเติบโต (%)`, 4, String(m.value), String(m.value), { numeric: true, shared: true }),
              text(`global.milestone.${i + 1}.desc`, `ปีที่ ${i + 1} — คำอธิบาย`, 200, m.desc, EN.global.milestones[i]?.desc ?? ""),
            ]),
          ],
          media: [],
        },
      ],
    },
    {
      title: "ค่านิยมองค์กร — หัวข้อ",
      short: "ค่านิยม (หัวข้อ)",
      href: "/#philosophy-title",
      entities: [
        {
          id: "home-philosophy-heading",
          thumb: PHILOSOPHY_BUILTIN[0]?.image,
          title: "หัวข้อของส่วนค่านิยมองค์กร",
          subtitle: TH.philosophy.title,
          texts: [
            text("philosophy.eyebrow", "ข้อความเล็กเหนือหัวข้อ", 60, TH.philosophy.eyebrow, EN.philosophy.eyebrow),
            text("philosophy.title", "หัวข้อ", 80, TH.philosophy.title, EN.philosophy.title),
            text("philosophy.lead", "ข้อความนำ", 400, TH.philosophy.lead, EN.philosophy.lead, { multiline: true }),
          ],
          media: [],
        },
      ],
    },
    {
      title: "ค่านิยมองค์กร — รายการ",
      short: "ปรัชญา (รายการ)",
      href: "/#philosophy-title",
      note: "เพิ่ม ลบ หรือเลื่อนลำดับได้ — เลขลำดับ (01, 02 …) เรียงตามตำแหน่งในรายการ แนะนำ 3–5 ข้อ",
      entities: philosophyIds.map((id, i) => philosophyEntity(id, i)),
      list: {
        page: "home",
        key: HOME_LIST.philosophy,
        ids: philosophyIds,
        edited: state.philosophy !== null,
        addLabel: "เพิ่มปรัชญา",
        create: (id) => philosophyEntity(id, philosophyIds.length),
      },
    },
    {
      title: "ธุรกิจที่ขับเคลื่อนอนาคต และข่าวสาร",
      short: "Ventures และข่าว",
      href: "/#ventures-title",
      note: "หัวข้อของสองส่วนท้ายหน้าแรก — คลิปของแต่ละธุรกิจแก้ในแท็บ “กลุ่มธุรกิจและโลโก้” ส่วนข่าวจัดการที่เมนู “ข่าวประชาสัมพันธ์”",
      entities: [
        {
          id: "home-ventures",
          thumb: ventures[0]?.mediaImage ?? ventures[0]?.heroImage,
          title: "หัวข้อของส่วนธุรกิจที่ขับเคลื่อนอนาคต",
          subtitle: TH.ventures.title,
          texts: [
            text("ventures.eyebrow", "ข้อความเล็กเหนือหัวข้อ", 60, TH.ventures.eyebrow, EN.ventures.eyebrow),
            text("ventures.title", "หัวข้อ", 80, TH.ventures.title, EN.ventures.title),
            text("ventures.lead", "ข้อความนำ", 300, TH.ventures.lead, EN.ventures.lead, { multiline: true }),
          ],
          media: [],
        },
        {
          id: "home-news",
          title: "หัวข้อของส่วนข่าวสารและกิจกรรม",
          subtitle: TH.news.title,
          texts: [
            text("news.eyebrow", "ข้อความเล็กเหนือหัวข้อ", 60, TH.news.eyebrow, EN.news.eyebrow),
            text("news.title", "หัวข้อ", 80, TH.news.title, EN.news.title),
            text("news.sub", "ข้อความนำ", 300, TH.news.sub, EN.news.sub, { multiline: true }),
            text("news.cta", "ข้อความบนปุ่มดูทั้งหมด", 60, TH.news.cta, EN.news.cta),
          ],
          media: [],
        },
      ],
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

  const image = (slot: string, label: string, builtIn: string, note: string): MediaDef => ({ slot, label, kinds: ["image"], folder: "businesses", builtIn, note });

  const overview: Section = {
    title: "Hero และภาพรวมของหน้า",
    short: "Hero และภาพรวม",
    href: "/businesses/",
    note: "จอแรกของหน้า /businesses/ การ์ดรูป 5 ใบ แถบตัวเลข 4 ช่อง และข้อความใต้แถบตัวเลข",
    entities: [
      {
        id: "biz-hero",
        title: "พาดหัว Hero",
        subtitle: businessHero.title,
        texts: [
          text("hero.eyebrow", "ข้อความเล็กเหนือพาดหัว", 60, businessHero.eyebrow, businessHero.eyebrow),
          text("hero.title", "พาดหัว", 60, businessHero.title, en(businessHero.title)),
          text("hero.subtitle", "คำโปรย", 300, businessHero.subtitle, en(businessHero.subtitle), { multiline: true }),
        ],
        media: [],
      },
      ...businessHero.tiles.map((t, i) => ({
        id: `biz-tile-${i + 1}`,
        title: `การ์ด Hero ${t.number} · ${t.group}`,
        subtitle: t.label,
        thumb: t.src,
        texts: [
          text(`hero.tile.${i + 1}.group`, "ชื่อกลุ่มบนการ์ด", 40, t.group, en(t.group)),
          text(`hero.tile.${i + 1}.label`, "ชื่อบริษัทบนการ์ด", 60, t.label, en(t.label)),
        ],
        media: [image(SLOT.businessTile(i + 1), "รูปบนการ์ด", t.src, "แนะนำ 900 x 1200 px (แนวตั้ง 3:4) JPG หรือ WebP ไม่เกิน 5 MB")],
      })),
      ...businessStats.map((s, i) => ({
        id: `biz-stat-${i + 1}`,
        title: `ตัวเลขช่องที่ ${i + 1} · ${s.title}`,
        subtitle: `${s.value.toLocaleString("en-US")}${s.suffix ?? ""} ${s.unit}`,
        thumb: s.image,
        texts: [
          text(`stat.${i + 1}.title`, "หัวข้อ", 40, s.title, en(s.title)),
          text(`stat.${i + 1}.value`, "ตัวเลข", 7, String(s.value), String(s.value), { numeric: true, shared: true }),
          text(`stat.${i + 1}.suffix`, "อักษรต่อท้ายตัวเลข (เช่น +)", 3, s.suffix ?? "", s.suffix ?? "", { shared: true }),
          text(`stat.${i + 1}.unit`, "หน่วย", 30, s.unit, en(s.unit)),
          text(`stat.${i + 1}.note`, "หมายเหตุใต้หน่วย (เว้นว่างได้)", 60, s.note ?? "", en(s.note)),
        ],
        media: [image(SLOT.businessStat(i + 1), "รูปที่แสดงเมื่อชี้ที่ช่อง", s.image, "แนะนำ 1200 x 900 px (แนวนอน 4:3) JPG หรือ WebP ไม่เกิน 5 MB")],
      })),
      {
        id: "biz-manifesto",
        title: "ข้อความใต้แถบตัวเลข",
        subtitle: `${businessManifesto.lead} ${businessManifesto.words.join(" · ")}`,
        texts: [
          text("manifesto.lead", "ประโยคนำ", 100, businessManifesto.lead, en(businessManifesto.lead)),
          ...businessManifesto.words.map((w, i) => text(`manifesto.word.${i + 1}`, `คำตัวใหญ่ คำที่ ${i + 1}`, 40, w, en(w))),
          text("manifesto.body", "ข้อความอธิบาย", 400, businessManifesto.body, en(businessManifesto.body), { multiline: true }),
        ],
        media: [],
      },
      {
        id: "biz-index",
        title: "หัวข้อของรายการกลุ่มธุรกิจ",
        subtitle: "กลุ่มธุรกิจในเครือ",
        texts: [text("index.eyebrow", "ข้อความเล็กเหนือหัวข้อ", 40, "Business Groups", "Business Groups"), text("index.title", "หัวข้อ", 60, "กลุ่มธุรกิจในเครือ", en("กลุ่มธุรกิจในเครือ"))],
        media: [],
      },
    ],
  };

  const STATUS_CHOICES = [
    { value: "", label: "ค่าเดิมของเว็บไซต์" },
    { value: "ready", label: "พร้อมแสดง — แสดงแท็บบริษัท คำอธิบาย และรูป" },
    { value: "pending", label: "รอข้อมูล — แสดงเฉพาะโลโก้และชื่อในรายการ" },
    { value: "hidden", label: "ซ่อนจากเว็บไซต์ — ไม่แสดงในเมนูและหน้าธุรกิจของเรา" },
  ];

  const groups: Section[] = businessGroups.map((g) => ({
    title: `${g.number} · ${g.nameTh}`,
    short: g.nameTh,
    href: `/businesses/#${g.id}`,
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
          text(`group.${g.id}.highlights`, `ป้ายจุดเด่น — บรรทัดละ 1 ป้าย (เพิ่มหรือลบบรรทัดได้ สูงสุด ${LINES_MAX})`, 400, g.highlights.join("\n"), g.highlights.map(en).filter(Boolean).join("\n"), { multiline: true }),
        ],
        media: [{ slot: SLOT.groupCover(g.id), label: "รูปปกกลุ่มธุรกิจ", kinds: ["image"], folder: "businesses", builtIn: g.image, note: "แนะนำ 1600 x 1200 px (แนวนอน 4:3) JPG หรือ WebP ไม่เกิน 5 MB — ใช้บนการ์ดหน้าแรกด้วย" }],
      },
      ...g.companies.map((c) => {
        const founded = c.facts?.find((f) => f.label === FOUNDED_LABEL)?.value ?? "";
        const facts = (c.facts ?? []).map((f) => `${f.value} | ${f.label}`).join("\n");
        const factsEn = (c.facts ?? []).map((f) => `${en(f.value) || f.value} | ${en(f.label) || f.label}`).join("\n");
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
            text(`company.${c.id}.shortName`, "ชื่อย่อ (บนแท็บเลือกบริษัท)", 40, c.shortName, en(c.shortName)),
            text(`company.${c.id}.strengths`, `จุดแข็ง — บรรทัดละ 1 ข้อ (เพิ่มหรือลบบรรทัดได้ สูงสุด ${LINES_MAX})`, 800, (c.strengths ?? []).join("\n"), (c.strengths ?? []).map(en).filter(Boolean).join("\n"), { multiline: true }),
            text(`company.${c.id}.website`, "เว็บไซต์บริษัท", 300, c.website ?? "", c.website ?? "", { format: "url" }),
            text(`company.${c.id}.facts`, "ตัวเลขข้อมูล — บรรทัดละ 1 รายการ รูปแบบ “ค่า | คำอธิบาย” เช่น 25 | โครงการ (สูงสุด 4)", 300, facts, factsEn, { multiline: true }),
            text(`company.${c.id}.status`, `สถานะข้อมูลบริษัท (ค่าเดิม: ${c.status === "ready" ? "พร้อมแสดง" : "รอข้อมูล"})`, 10, "", "", { choices: STATUS_CHOICES }),
            ...Array.from({ length: GALLERY_SLOTS }, (_, i) => text(`company.${c.id}.gallery.${i + 1}.alt`, `แกลเลอรี รูปที่ ${i + 1} — คำบรรยาย`, 120, c.gallery?.[i]?.alt ?? "", en(c.gallery?.[i]?.alt))),
          ],
          media: [
            { slot: SLOT.companyLogo(c.id), label: "โลโก้", kinds: ["image"] as AssetKind[], folder: "businesses" as AssetFolder, builtIn: c.logo, note: "โลโก้พื้นหลังโปร่งใส PNG หรือ WebP แนะนำ 600 x 600 px ไม่เกิน 5 MB (ไม่รับ SVG)" },
            { slot: SLOT.companyCover(c.id), label: "รูปปกบริษัท", kinds: ["image"] as AssetKind[], folder: "businesses" as AssetFolder, builtIn: c.image ?? g.image, note: "แนะนำ 1600 x 1200 px (แนวนอน 4:3) JPG หรือ WebP ไม่เกิน 5 MB" },
            ...Array.from({ length: GALLERY_SLOTS }, (_, i): MediaDef => ({
              slot: SLOT.companyGallery(c.id, i + 1),
              label: `แกลเลอรี รูปที่ ${i + 1}`,
              kinds: ["image"],
              folder: "businesses",
              builtIn: c.gallery?.[i]?.src ?? null,
              note: "แนะนำ 1600 x 1200 px (แนวนอน 4:3) JPG หรือ WebP ไม่เกิน 5 MB — เว้นว่างได้",
            })),
          ],
        };
      }),
    ],
  }));

  const clips: Section = {
    title: "คลิปวิดีโอพรีเซนต์",
    short: "คลิปวิดีโอ",
    href: "/#ventures-title",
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
          note: "MP4 หรือ WebM แนะนำ 1920 x 1080 px (16:9) ไม่เกิน 50 MB — คลิปที่อัปโหลดจะแทนคลิปเดิมของเว็บไซต์",
        },
      ],
    })),
  };

  return [overview, ...groups, clips];
}
