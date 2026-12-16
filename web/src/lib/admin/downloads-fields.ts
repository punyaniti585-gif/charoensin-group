import { downloadCategories, type DownloadCategory, type DownloadItem } from "@/data/downloads-data";
import { translateMenuLabel } from "@/i18n/menu";
import { DOC_SLOT, DOWNLOADS_LIST, docKey } from "@/lib/downloads-content";
import type { Entity, Section, TextDef } from "./site-fields";

/* ==========================================================================
   /admin/site-content, tab "ดาวน์โหลดเอกสาร (/downloads/)".
   --------------------------------------------------------------------------
   One section per category; each is a list the back office can add to,
   remove from and reorder (read back by src/lib/downloads-content.ts). The
   category of a document is the section it was added in. A PDF goes to
   site-assets/docs/ (PDF only, 45 MB, real content checked); its size is
   saved next to it for the "4.2 MB" label on the page.
   ========================================================================== */

/** Saved lists per category (null = the built-in list) and a lookup of what is saved now */
export interface DownloadsState {
  lists: Record<string, string[] | null>;
  saved: (key: string, lang: "th" | "en") => string;
}

const text = (key: string, label: string, max: number, th: string, en: string, more: Partial<TextDef> = {}): TextDef => ({ page: "downloads", key, label, max, th, en, ...more });

const enOf = (th: string) => {
  const hit = translateMenuLabel(th, "en");
  return hit === th ? "" : hit;
};

const BUILT_IN = new Map<string, DownloadItem>(downloadCategories.flatMap((c) => c.items.map((it) => [it.id, it] as const)));

function docEntity(id: string, state: DownloadsState): Entity {
  const b = BUILT_IN.get(id) ?? null;
  const builtInTitle = b ? b.title.replace("{y}", b.yearBE ? String(b.yearBE) : "").trim() : "";
  const title = state.saved(docKey(id, "title"), "th") || builtInTitle;
  const status = b ? (b.href ? (b.kind === "web" ? "ค่าเดิม: ลิงก์เอกสารออนไลน์" : "ค่าเดิม: มีไฟล์") : "ค่าเดิม: ยังไม่มีไฟล์ (แสดง “เร็วๆ นี้”)") : "เพิ่มโดยแอดมิน";
  return {
    id: `doc-${id}`,
    title: title || "เอกสารใหม่",
    subtitle: status,
    texts: [
      text(docKey(id, "title"), "ชื่อเอกสาร", 160, b?.title ?? "", b ? enOf(b.title) : "", { required: !b }),
      text(docKey(id, "desc"), "คำอธิบายสั้นๆ", 400, b?.desc ?? "", b ? enOf(b.desc) : "", { multiline: true }),
      text(docKey(id, "year"), "ปี พ.ศ. ของเอกสาร (เว้นว่างได้)", 4, b?.yearBE ? String(b.yearBE) : "", "", { numeric: true, shared: true, year: true }),
      text(docKey(id, "link"), "ลิงก์เอกสารออนไลน์ (ใช้เมื่อไม่ได้อัปโหลด PDF)", 500, b?.kind === "web" ? (b.href ?? "") : "", "", { format: "url" }),
    ],
    media: [
      {
        slot: DOC_SLOT(id),
        label: "ไฟล์ PDF",
        kinds: ["pdf"],
        folder: "docs",
        builtIn: null,
        note: "เฉพาะไฟล์ .pdf ไม่เกิน 45 MB — ไฟล์เปิดดูได้แบบสาธารณะ ห้ามอัปโหลดเอกสารภายใน",
        sizeKey: { page: "downloads", key: docKey(id, "size") },
      },
    ],
  };
}

/** Built-in page texts (the phrases the page translates) */
const PAGE = {
  title: "ดาวน์โหลดเอกสาร",
  subtitle: "เอกสารเผยแพร่ของกลุ่มบริษัทเจริญสิน",
  lead: "รวมเอกสารเผยแพร่ของกลุ่มบริษัทเจริญสิน ทั้งข้อมูลองค์กร รายงานประจำปี และนโยบายสำคัญ ในที่เดียว",
  moreTitle: "ต้องการเอกสารเพิ่มเติม?",
  moreBody: "ติดต่อฝ่ายสื่อสารองค์กรของกลุ่มบริษัทเจริญสิน เพื่อขอรับเอกสารที่ไม่มีในหน้านี้",
};

export function downloadsSections(state: DownloadsState): Section[] {
  const heading: Section = {
    title: "หัวข้อของหน้าและชื่อหมวด",
    short: "หัวข้อของหน้า",
    href: "/downloads/",
    entities: [
      {
        id: "downloads-heading",
        title: "พาดหัวของหน้าดาวน์โหลดเอกสาร",
        subtitle: PAGE.subtitle,
        texts: [
          text("page.eyebrow", "ข้อความเล็กเหนือพาดหัว", 40, "DOCUMENT CENTER", "DOCUMENT CENTER"),
          text("page.title", "พาดหัว", 80, PAGE.title, enOf(PAGE.title)),
          text("page.subtitle", "คำโปรย", 120, PAGE.subtitle, enOf(PAGE.subtitle)),
          text("page.lead", "ข้อความนำ", 400, PAGE.lead, enOf(PAGE.lead), { multiline: true }),
        ],
        media: [],
      },
      {
        id: "downloads-categories",
        title: "ชื่อหมวดเอกสาร 3 หมวด",
        subtitle: downloadCategories.map((c) => c.title).join(" · "),
        texts: downloadCategories.map((c, i) => text(`category.${c.id}.title`, `หมวดที่ ${i + 1}`, 80, c.title, enOf(c.title))),
        media: [],
      },
      {
        id: "downloads-more",
        title: "กล่อง “ต้องการเอกสารเพิ่มเติม?” ท้ายหน้า",
        subtitle: PAGE.moreTitle,
        texts: [text("more.title", "หัวข้อ", 80, PAGE.moreTitle, enOf(PAGE.moreTitle)), text("more.body", "ข้อความ", 300, PAGE.moreBody, enOf(PAGE.moreBody), { multiline: true })],
        media: [],
      },
    ],
  };
  const lists = downloadCategories.map((c: DownloadCategory): Section => {
    const ids = state.lists[c.id] ?? c.items.map((it) => it.id);
    return {
      title: c.title,
      href: `/downloads/#group-${c.id}`,
      note: "เพิ่ม ลบ หรือเลื่อนลำดับได้ — เอกสารที่ยังไม่มีไฟล์หรือลิงก์จะแสดงป้าย “เร็วๆ นี้” บนหน้าเว็บ",
      entities: ids.map((id) => docEntity(id, state)),
      list: {
        page: "downloads" as const,
        key: DOWNLOADS_LIST(c.id),
        ids,
        edited: state.lists[c.id] !== null,
        addLabel: "เพิ่มเอกสาร",
        create: (id: string) => docEntity(id, state),
      },
    };
  });
  return [heading, ...lists];
}
