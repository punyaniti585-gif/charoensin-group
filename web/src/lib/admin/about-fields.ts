import { aboutHeroData, coreValuesData, visionAndMissionData } from "@/data/about-data";
import { getAboutCopy } from "@/i18n";
import { translateMenuLabel } from "@/i18n/menu";
import {
  ABOUT_HERO_IMAGE,
  ABOUT_LIST,
  ABOUT_SLOT,
  MISSION_KICKER,
  PEOPLE_BUILTIN,
  PRESENT_ID,
  PRESENT_IMAGE,
  TIMELINE_BUILTIN,
  VISION_IMAGE,
  type AboutListName,
} from "@/lib/about-content";
import type { Entity, MediaDef, Section, TextDef } from "./site-fields";

/* ==========================================================================
   /admin/site-content, tab "เกี่ยวกับเรา (/about/)" — what can be edited.
   --------------------------------------------------------------------------
   Same storage as the other tabs (site_contents page 'about' + site_media),
   read back by src/lib/about-content.ts: a key or slot added here needs a
   reader there. The timeline, the directors and the advisors are lists: the
   order and membership are one JSON row each (ABOUT_LIST), and an item added
   here gets a fresh id and no built-in text, so its Thai fields are required.
   ========================================================================== */

/** Saved lists (null = the built-in list) and a lookup of what is saved now */
export interface AboutState {
  lists: Record<AboutListName, string[] | null>;
  /** published value of a text ("" when none) */
  saved: (key: string, lang: "th" | "en") => string;
}

const CUTOUT_NOTE = "แนะนำ 800 x 1000 px (แนวตั้ง 4:5) PNG หรือ WebP พื้นหลังโปร่งใส (ตัดพื้นหลังแล้ว) ไม่เกิน 5 MB — รูปพื้นทึบจะแสดงเป็นกรอบสี่เหลี่ยม";

const text = (key: string, label: string, max: number, th: string, en: string, more: Partial<TextDef> = {}): TextDef => ({ page: "about", key, label, max, th, en, ...more });
const image = (slot: string, label: string, builtIn: string | null, more: Partial<MediaDef> = {}): MediaDef => ({ slot, label, kinds: ["image"], folder: "about", builtIn, ...more });

const TH = getAboutCopy("th");
const EN = getAboutCopy("en");

/** English text the site has for a Thai phrase ("" when there is none) */
const enOf = (th: string) => {
  const hit = translateMenuLabel(th, "en");
  return hit === th ? "" : hit;
};

/* ---------------- Timeline items ---------------- */

function timelineEntity(id: string, state: AboutState): Entity {
  const i = TIMELINE_BUILTIN.findIndex((r) => r.id === id);
  const b = i >= 0 ? TIMELINE_BUILTIN[i] : null;
  const k = (field: string) => `timeline.item.${id}.${field}`;
  const year = state.saved(k("year"), "th") || (b ? String(b.be) : "");
  const title = state.saved(k("title"), "th") || (b ? (TH.timeline.steps[i]?.title ?? "") : "");
  return {
    id: `timeline-${id}`,
    title: title ? `พ.ศ. ${year} · ${title}` : "รายการใหม่",
    subtitle: b ? undefined : "เพิ่มโดยแอดมิน",
    thumb: b?.src || null,
    texts: [
      text(k("year"), "ปี พ.ศ. (เช่น 2518)", 4, b ? String(b.be) : "", b ? String(b.be) : "", { numeric: true, shared: true, year: true, required: !b }),
      text(k("title"), "หัวข้อ", 80, b ? (TH.timeline.steps[i]?.title ?? "") : "", b ? (EN.timeline.steps[i]?.title ?? "") : "", { required: !b }),
      text(k("description"), "คำอธิบาย", 700, b ? (TH.timeline.steps[i]?.description ?? "") : "", b ? (EN.timeline.steps[i]?.description ?? "") : "", { multiline: true }),
      text(k("style"), "รูปแบบการแสดงรูป", 5, "", "", {
        shared: true,
        choices: [
          { value: "", label: b ? `ค่าเดิมของเว็บไซต์ (${b.isLogo ? "โลโก้" : "รูปถ่าย"})` : "รูปถ่ายเต็มกรอบ" },
          { value: "photo", label: "รูปถ่ายเต็มกรอบ" },
          { value: "logo", label: "โลโก้บนพื้นสีอ่อน" },
        ],
      }),
    ],
    media: [image(ABOUT_SLOT.timeline(id), "รูปหรือโลโก้ของรายการนี้", b?.src || null, { required: !b, note: "รูปถ่ายแนะนำ 1200 x 900 px (แนวนอน 4:3) หรือโลโก้พื้นหลังโปร่งใส PNG / WebP แนะนำ 800 x 800 px ไม่เกิน 5 MB" })],
  };
}

/* ---------------- People ---------------- */

type PersonCopy = { name: string; role: string; bio?: string; desc?: string };
const personCopy = (id: string, dict: typeof TH): PersonCopy | null => {
  const B = dict.board;
  if (id === "chairman") return B.chairman;
  const [group, n] = [id.replace(/-\d+$/, ""), Number(id.split("-").pop()) - 1];
  return (group === "vice" ? B.vice[n] : group === "director" ? B.directors[n] : group === "advisor" ? B.advisors[n] : null) ?? null;
};
const builtInPhoto = (id: string) => [...PEOPLE_BUILTIN.chairman, ...PEOPLE_BUILTIN.vice, ...PEOPLE_BUILTIN.directors, ...PEOPLE_BUILTIN.advisors].find((p) => p.id === id)?.image ?? null;

function personEntity(id: string, state: AboutState): Entity {
  const photo = builtInPhoto(id);
  const th = photo ? personCopy(id, TH) : null;
  const en = photo ? personCopy(id, EN) : null;
  const k = (field: string) => `person.${id}.${field}`;
  const name = state.saved(k("name"), "th") || th?.name || "";
  return {
    id: `person-${id}`,
    title: name || "บุคคลใหม่",
    subtitle: state.saved(k("role"), "th") || th?.role || (photo ? undefined : "เพิ่มโดยแอดมิน"),
    thumb: photo,
    texts: [
      text(k("name"), "ชื่อ-นามสกุล", 120, th?.name ?? "", en?.name ?? "", { required: !photo }),
      text(k("role"), "ตำแหน่ง", 120, th?.role ?? "", en?.role ?? "", { required: !photo }),
      text(k("bio"), "ประวัติย่อ (แสดงเมื่อคลิกที่รูป)", 1200, th?.bio || th?.desc || "", en?.bio || en?.desc || "", { multiline: true }),
    ],
    media: [image(ABOUT_SLOT.person(id), "รูปถ่าย", photo, { required: !photo, note: CUTOUT_NOTE })],
  };
}

/* ---------------- Values and principles (lists; built-in items are numbered "1"…"n") ---------------- */

const numberedIds = (count: number) => Array.from({ length: count }, (_, i) => ({ id: String(i + 1) }));

function valueEntity(id: string, state: AboutState): Entity {
  const i = Number(id) - 1;
  const b = TH.values.items[i];
  const k = (f: string) => `values.item.${id}.${f}`;
  const title = state.saved(k("title"), "th") || b?.title || "";
  return {
    id: `about-value-${id}`,
    title: title || "ค่านิยมข้อใหม่",
    subtitle: b ? b.titleEn : "เพิ่มโดยแอดมิน",
    texts: [
      text(k("title"), "ชื่อค่านิยม", 60, b?.title ?? "", b ? (EN.values.items[i]?.title ?? "") : "", { required: !b }),
      text(k("titleEn"), "คำภาษาอังกฤษกำกับ (เช่น Integrity)", 40, b?.titleEn ?? "", b?.titleEn ?? "", { shared: true }),
      text(k("description"), "คำอธิบาย", 500, b?.description ?? "", b ? (EN.values.items[i]?.description ?? "") : "", { multiline: true, required: !b }),
    ],
    media: [],
  };
}

function principleEntity(id: string, state: AboutState): Entity {
  const i = Number(id) - 1;
  const b = TH.conduct.principles[i];
  const k = (f: string) => `conduct.principle.${id}.${f}`;
  const title = state.saved(k("title"), "th") || b?.title || "";
  return {
    id: `about-principle-${id}`,
    title: title || "หลักจรรยาบรรณข้อใหม่",
    subtitle: b ? undefined : "เพิ่มโดยแอดมิน",
    texts: [
      text(k("title"), "หัวข้อ", 80, b?.title ?? "", b ? (EN.conduct.principles[i]?.title ?? "") : "", { required: !b }),
      text(k("text"), "คำอธิบาย", 400, b?.text ?? "", b ? (EN.conduct.principles[i]?.text ?? "") : "", { multiline: true, required: !b }),
    ],
    media: [],
  };
}

/* ---------------- Sections ---------------- */

export function aboutSections(state: AboutState): Section[] {
  const list = (name: AboutListName, builtIn: { id: string }[], addLabel: string, make: (id: string, s: AboutState) => Entity) => {
    const ids = state.lists[name] ?? builtIn.map((b) => b.id);
    return {
      entities: ids.map((id) => make(id, state)),
      list: { page: "about" as const, key: ABOUT_LIST[name], ids, edited: state.lists[name] !== null, addLabel, create: (id: string) => make(id, state) },
    };
  };
  const { vision } = visionAndMissionData;
  const cm = visionAndMissionData.chairmanMessage;
  const present = "5 กลุ่มธุรกิจเจริญสินในวันนี้";

  return [
    {
      title: "Hero และรูปปก",
      href: "/about/",
      note: "จอแรกของหน้า /about/ — รูปอาคารสำนักงานและพาดหัว",
      entities: [
        {
          id: "about-hero",
          title: "รูปปกและพาดหัว",
          subtitle: aboutHeroData.headline,
          thumb: ABOUT_HERO_IMAGE,
          texts: [
            text("hero.headline", "พาดหัว", 80, aboutHeroData.headline, enOf(aboutHeroData.headline)),
            text("hero.subheadline", "คำโปรยรอง", 160, aboutHeroData.subheadline, enOf(aboutHeroData.subheadline)),
          ],
          media: [image(ABOUT_SLOT.hero, "รูปอาคารสำนักงาน (รูปปก)", ABOUT_HERO_IMAGE, { note: "แนะนำ 1920 x 1080 px (แนวนอน 16:9) JPG หรือ WebP ไม่เกิน 5 MB — แยกจากรูป Hero ของหน้าแรก" })],
        },
      ],
    },
    {
      title: "ประวัติความเป็นมา",
      href: "/about/#history",
      note: "หัวข้อของส่วนไทม์ไลน์ และรายการปิดท้าย “ปัจจุบัน” ที่อยู่ท้ายไทม์ไลน์เสมอ",
      entities: [
        {
          id: "about-timeline-heading",
          title: "หัวข้อของส่วนไทม์ไลน์",
          subtitle: TH.timeline.title,
          texts: [text("timeline.kicker", "ข้อความเหนือหัวข้อ", 60, TH.timeline.kicker, EN.timeline.kicker), text("timeline.title", "หัวข้อ", 120, TH.timeline.title, EN.timeline.title)],
          media: [],
        },
        {
          id: "about-timeline-present",
          title: "รายการปิดท้าย: ปัจจุบัน",
          subtitle: present,
          thumb: PRESENT_IMAGE,
          texts: [
            text("timeline.present.title", "หัวข้อ", 80, present, enOf(present)),
            text("timeline.present.description", "คำอธิบาย", 700, "", "", { multiline: true }),
          ],
          media: [image(ABOUT_SLOT.timeline(PRESENT_ID), "รูปของรายการปัจจุบัน", PRESENT_IMAGE, { note: "แนะนำ 1200 x 900 px (แนวนอน 4:3) JPG หรือ WebP ไม่เกิน 5 MB" })],
        },
      ],
    },
    {
      title: "ไทม์ไลน์เส้นทางการเติบโต",
      href: "/about/#history",
      short: "ไทม์ไลน์ 80 ปี",
      note: "เพิ่ม ลบ หรือเลื่อนลำดับได้ — หน้าเว็บแสดงตามลำดับในรายการนี้ ปีกรอกเป็น พ.ศ. (ภาษาอื่นแปลงเป็น ค.ศ. ให้เอง)",
      ...list("timeline", TIMELINE_BUILTIN, "เพิ่มรายการในไทม์ไลน์", timelineEntity),
    },
    {
      title: "วิสัยทัศน์",
      href: "/about/#vision",
      entities: [
        {
          id: "about-vision",
          title: "วิสัยทัศน์",
          subtitle: TH.vision.lead,
          thumb: vision.image,
          texts: [text("vision.kicker", "ข้อความเล็กเหนือหัวข้อ", 60, TH.vision.kicker, EN.vision.kicker), text("vision.title", "หัวข้อ", 60, TH.vision.title, EN.vision.title), text("vision.lead", "ข้อความวิสัยทัศน์", 600, TH.vision.lead, EN.vision.lead, { multiline: true })],
          media: [image(ABOUT_SLOT.vision, "รูปประกอบวิสัยทัศน์", VISION_IMAGE, { note: CUTOUT_NOTE })],
        },
      ],
    },
    {
      title: "พันธกิจ",
      href: "/about/#mission",
      note: "6 ข้อตามกราฟิกวงกลม — แก้ข้อความได้ จำนวนข้อคงที่",
      entities: [
        {
          id: "about-mission",
          title: "พันธกิจ 6 ข้อ",
          subtitle: TH.mission.items[0],
          texts: [
            text("mission.kicker", "ข้อความเล็กเหนือหัวข้อ", 40, MISSION_KICKER, MISSION_KICKER),
            text("mission.title", "หัวข้อ", 60, TH.mission.title, EN.mission.title),
            ...TH.mission.items.map((m, i) => text(`mission.item.${i + 1}`, `ข้อที่ ${i + 1}`, 300, m, EN.mission.items[i] ?? "", { multiline: true })),
          ],
          media: [],
        },
      ],
    },
    {
      title: "ค่านิยมองค์กรและจรรยาบรรณ",
      href: "/about/#values",
      short: "ค่านิยมและจรรยาบรรณ",
      note: "หัวข้อ รูป และข้อความของส่วนค่านิยมและจรรยาบรรณ — รายการแต่ละข้ออยู่ในสองส่วนถัดไป",
      entities: [
        {
          id: "about-values-heading",
          title: "หัวข้อค่านิยมและภาพประวัติศาสตร์",
          subtitle: TH.values.title,
          thumb: coreValuesData.oldPhoto,
          texts: [
            text("values.kicker", "ข้อความเล็กเหนือหัวข้อ", 60, TH.values.kicker, EN.values.kicker),
            text("values.title", "หัวข้อ", 120, TH.values.title, EN.values.title),
            text("values.subtitle", "คำอธิบายใต้หัวข้อ", 400, TH.values.subtitle, EN.values.subtitle, { multiline: true }),
            text("values.intro", "กล่องข้อความนำ (แท็บปรัชญาสำหรับพนักงาน)", 400, TH.values.intro, EN.values.intro, { multiline: true }),
            text("values.photoCaption", "คำบรรยายภาพประวัติศาสตร์", 200, TH.values.photoCaption, EN.values.photoCaption),
          ],
          media: [image(ABOUT_SLOT.valuesPhoto, "ภาพประวัติศาสตร์", coreValuesData.oldPhoto, { note: "แนะนำ 1200 x 1500 px (แนวตั้ง 4:5) JPG หรือ WebP ไม่เกิน 5 MB" })],
        },
        {
          id: "about-conduct",
          title: "จรรยาบรรณธุรกิจ",
          subtitle: TH.conduct.title,
          thumb: coreValuesData.codeOfConduct.image,
          texts: [
            text("conduct.eyebrow", "ข้อความเหนือหัวข้อ", 80, TH.conduct.eyebrow, EN.conduct.eyebrow),
            text("conduct.title", "หัวข้อ", 120, TH.conduct.title, EN.conduct.title),
            text("conduct.description", "คำอธิบาย", 800, TH.conduct.description, EN.conduct.description, { multiline: true }),
            text("conduct.linkText", "ข้อความบนลิงก์อ่านฉบับเต็ม", 80, TH.conduct.linkText, EN.conduct.linkText),
          ],
          media: [image(ABOUT_SLOT.conduct, "รูปประกอบจรรยาบรรณ", coreValuesData.codeOfConduct.image, { note: "แนะนำ 1200 x 900 px (แนวนอน 4:3) JPG หรือ WebP ไม่เกิน 5 MB" })],
        },
      ],
    },
    {
      title: "ค่านิยมองค์กร — รายการ (สำหรับพนักงาน)",
      short: "ค่านิยม (รายการ)",
      href: "/about/#values",
      note: "เพิ่ม ลบ หรือเลื่อนลำดับได้ — การ์ดจัดเป็น 2 คอลัมน์ แนะนำจำนวนคู่",
      ...list("values", numberedIds(TH.values.items.length), "เพิ่มค่านิยม", valueEntity),
    },
    {
      title: "หลักจรรยาบรรณ — รายการ (สำหรับคู่ค้า)",
      short: "จรรยาบรรณ (รายการ)",
      href: "/about/#values",
      note: "เพิ่ม ลบ หรือเลื่อนลำดับได้",
      ...list("principles", numberedIds(TH.conduct.principles.length), "เพิ่มหลักจรรยาบรรณ", principleEntity),
    },
    {
      title: "สาส์นจากประธานกิตติมศักดิ์",
      href: "/about/#chairman",
      short: "สาส์นจากประธานฯ",
      entities: [
        {
          id: "about-chairman-message",
          title: TH.chairman.title,
          subtitle: `${TH.chairman.name} · ${TH.chairman.role}`,
          thumb: cm.image,
          texts: [
            text("chairman.title", "หัวข้อ", 120, TH.chairman.title, EN.chairman.title),
            text("chairman.name", "ชื่อ", 120, TH.chairman.name, EN.chairman.name),
            text("chairman.role", "ตำแหน่ง", 120, TH.chairman.role, EN.chairman.role),
            ...TH.chairman.paragraphs.map((p, i) => text(`chairman.paragraph.${i + 1}`, `ย่อหน้าที่ ${i + 1}`, 1500, p, EN.chairman.paragraphs[i] ?? "", { multiline: true })),
          ],
          media: [image(ABOUT_SLOT.chairmanPhoto, "รูปถ่าย", cm.image, { note: CUTOUT_NOTE }), image(ABOUT_SLOT.chairmanSignature, "ลายเซ็น", cm.signature, { note: "ลายเซ็นพื้นหลังโปร่งใส PNG หรือ WebP แนะนำ 600 x 240 px ไม่เกิน 5 MB" })],
        },
      ],
    },
    {
      title: "คณะกรรมการ: หัวข้อ ประธาน และรองประธาน",
      href: "/about/#board",
      short: "ประธาน / รองประธาน",
      note: "ประธาน 1 ท่าน และรองประธาน 3 ท่าน — แก้ข้อมูลและรูปได้ จำนวนคงที่ตามการจัดวางของหน้า",
      entities: [
        {
          id: "about-board-heading",
          title: "หัวข้อของส่วนคณะกรรมการ",
          subtitle: TH.board.title,
          texts: [
            text("board.kicker", "ข้อความเล็กเหนือหัวข้อ", 60, TH.board.kicker, EN.board.kicker),
            text("board.title", "หัวข้อ", 120, TH.board.title, EN.board.title),
            text("board.boardLabel", "ชื่อแท็บคณะกรรมการ", 40, TH.board.boardLabel, EN.board.boardLabel),
            text("board.advisorsLabel", "ชื่อแท็บคณะที่ปรึกษา", 40, TH.board.advisorsLabel, EN.board.advisorsLabel),
            text("board.subtitle", "คำอธิบายใต้หัวข้อ", 400, TH.board.subtitle, EN.board.subtitle, { multiline: true }),
            text("board.advisorsDescription", "คำอธิบายคณะที่ปรึกษา", 600, TH.board.advisorsDescription, EN.board.advisorsDescription, { multiline: true }),
          ],
          media: [],
        },
        ...[...PEOPLE_BUILTIN.chairman, ...PEOPLE_BUILTIN.vice].map((p) => personEntity(p.id, state)),
      ],
    },
    {
      title: "กรรมการบริษัท",
      href: "/about/#board",
      note: "เพิ่ม ลบ หรือเลื่อนลำดับได้",
      ...list("directors", PEOPLE_BUILTIN.directors, "เพิ่มกรรมการ", personEntity),
    },
    {
      title: "คณะที่ปรึกษา",
      href: "/about/#board",
      note: "เพิ่ม ลบ หรือเลื่อนลำดับได้",
      ...list("advisors", PEOPLE_BUILTIN.advisors, "เพิ่มที่ปรึกษา", personEntity),
    },
  ];
}
