import { foundationImpact, foundationLogo } from "@/data/foundation-data";
import { foundationDict } from "@/i18n/foundation";
import { FOUNDATION_ITEM_LIST, FOUNDATION_SLOT, ITEM_BUILTIN, PROJECT_SLOTS } from "@/lib/foundation-content";
import type { Entity, MediaDef, Section, TextDef } from "./site-fields";

/* ==========================================================================
   /admin/site-content, tab "มูลนิธิ (/foundation/)" — what can be edited.
   --------------------------------------------------------------------------
   Same storage as the other tabs (site_contents page 'foundation' +
   site_media), read back by src/lib/foundation-content.ts: a key or slot
   added here needs a reader there. The page is designed around 4 pillars,
   edited in place; the showcase projects are a list (add / remove / reorder).
   ========================================================================== */

const TH = foundationDict.th;
const EN = foundationDict.en ?? {};

const text = (key: string, label: string, max: number, th: string | undefined, en: string | undefined, more: Partial<TextDef> = {}): TextDef => ({
  page: "foundation",
  key,
  label,
  max,
  th: th ?? "",
  en: en ?? "",
  ...more,
});
const image = (slot: string, label: string, builtIn: string | null, more: Partial<MediaDef> = {}): MediaDef => ({ slot, label, kinds: ["image"], folder: "foundation", builtIn, ...more });
const number = (key: string, label: string, value: number | string, max = 15): TextDef => text(key, label, max, String(value), String(value), { numeric: true, shared: true });

/** Saved state the foundation tab needs: the project list (null = built-in) and a lookup of saved texts */
export interface FoundationState {
  items: string[] | null;
  saved: (key: string, lang: "th" | "en") => string;
}

const PILLAR_CHOICES = [{ value: "", label: "ค่าเดิมของเว็บไซต์ (รายการใหม่ = เสาหลักที่ 1)" }, ...foundationImpact.pillars.map((p, i) => ({ value: String(i + 1), label: `เสาหลักที่ ${i + 1}: ${p.name}` }))];

export function foundationSections(state: FoundationState): Section[] {
  const eh = EN.hero ?? {};
  const eb = EN.book ?? {};
  const itemEntity = (id: string, position: number): Entity => {
    const b = ITEM_BUILTIN.find((x) => x.id === id);
    const k = (field: string) => `item.${id}.${field}`;
    const caption = state.saved(k("caption"), "th") || b?.caption || "";
    return {
      id: `foundation-item-${id}`,
      title: caption ? `โครงการที่ ${position + 1}: ${caption}` : "โครงการใหม่",
      subtitle: b ? `${b.place} · ${b.amount.toLocaleString("en-US")} บาท` : "เพิ่มโดยแอดมิน",
      thumb: b?.src ?? null,
      texts: [
        text(k("caption"), "ชื่อโครงการ", 120, b?.caption, b ? EN.gallery?.items?.[b.index]?.caption : "", { required: !b }),
        text(k("place"), "สถานที่ / หมวด", 120, b?.place, b ? EN.gallery?.items?.[b.index]?.place : ""),
        number(k("amount"), "ยอดสนับสนุน (บาท)", b?.amount ?? ""),
        text(k("pillar"), "อยู่ในเสาหลัก (ใช้เป็นป้ายและคำอธิบายในหน้าต่างรายละเอียด)", 1, "", "", { choices: PILLAR_CHOICES }),
      ],
      media: [image(FOUNDATION_SLOT.item(id), "รูปโครงการ", b?.src ?? null, { required: !b, note: "แนะนำ 1600 x 1200 px (แนวนอน 4:3) JPG หรือ WebP ไม่เกิน 5 MB — ใช้ในการ์ดโครงการและบอร์ดภาพกิจกรรม" })],
    };
  };
  const itemIds = state.items ?? ITEM_BUILTIN.map((b) => b.id);
  return [
    {
      title: "Hero และโลโก้มูลนิธิ",
      href: "/foundation/",
      short: "Hero และโลโก้",
      note: "จอแรกของหน้า /foundation/ — ชื่อมูลนิธิ พาดหัว และประโยคที่มีคำสีทองสลับ",
      entities: [
        {
          id: "foundation-hero",
          title: "พาดหัวและข้อความ Hero",
          subtitle: `${TH.hero.title.join(" ")} ${TH.hero.accent}`,
          texts: [
            text("hero.eyebrow", "ข้อความเหนือพาดหัว", 80, TH.hero.eyebrow, eh.eyebrow),
            text("book.cover.name", "ชื่อมูลนิธิ (บนปกหนังสือ)", 80, TH.book.cover.name, eb.cover?.name),
            text("book.cover.year", "ข้อความใต้ชื่อบนปกหนังสือ", 40, TH.book.cover.year, eb.cover?.year),
            text("hero.title.1", "พาดหัว คำที่ 1", 30, TH.hero.title[0], eh.title?.[0]),
            text("hero.title.2", "พาดหัว คำที่ 2", 30, TH.hero.title[1], eh.title?.[1]),
            text("hero.accent", "พาดหัว บรรทัดสีทอง", 60, TH.hero.accent, eh.accent),
            text("hero.quoteLead", "ประโยครอง (ส่วนต้น ก่อนคำสีทองที่สลับ)", 160, TH.hero.quoteLead, eh.quoteLead),
            ...TH.hero.quoteWords.map((w, i) => text(`hero.quoteWord.${i + 1}`, `คำสีทองที่สลับ คำที่ ${i + 1}`, 40, w, eh.quoteWords?.[i])),
            text("hero.cta", "ข้อความบนปุ่ม", 40, TH.hero.cta, eh.cta),
          ],
          media: [],
        },
        {
          id: "foundation-logo",
          title: "โลโก้มูลนิธิ",
          subtitle: "แสดงบนปกและหน้าสุดท้ายของหนังสือเส้นทางของมูลนิธิ",
          thumb: foundationLogo,
          texts: [],
          media: [image(FOUNDATION_SLOT.logo, "โลโก้มูลนิธิ", foundationLogo, { note: "แนะนำ 600 x 600 px (สี่เหลี่ยมจัตุรัส 1:1) JPG หรือ PNG ไม่เกิน 5 MB — แสดงในกรอบวงกลม" })],
        },
      ],
    },
    {
      title: "ตัวเลขผลงาน 4 ช่อง",
      href: "/foundation/",
      short: "ตัวเลขผลงาน",
      note: "ตัวเลขนับขึ้นใต้พาดหัวของ Hero",
      entities: [
        {
          id: "foundation-stats",
          title: "ตัวเลขผลงาน",
          subtitle: foundationImpact.stats.map((s, i) => `${s.value.toLocaleString("en-US")}${s.suffix} ${TH.impact.stats[i]}`).join(" · "),
          texts: foundationImpact.stats.flatMap((s, i) => [
            number(`stat.${i + 1}.value`, `ช่องที่ ${i + 1} — ตัวเลข`, s.value, 9),
            text(`stat.${i + 1}.suffix`, `ช่องที่ ${i + 1} — อักษรต่อท้าย (เช่น M+ หรือ +)`, 4, s.suffix, s.suffix, { shared: true }),
            text(`stat.${i + 1}.label`, `ช่องที่ ${i + 1} — คำอธิบาย`, 80, TH.impact.stats[i], EN.impact?.stats?.[i]),
          ]),
          media: [],
        },
      ],
    },
    {
      title: "เจตนารมณ์และเรื่องราวของมูลนิธิ",
      href: "/foundation/",
      short: "เจตนารมณ์และเรื่องราว",
      note: "เนื้อหาในหนังสือ “เส้นทางของเรา” ที่เปิดจากหน้า Hero",
      entities: [
        {
          id: "foundation-about",
          title: "เกี่ยวกับมูลนิธิและวัตถุประสงค์",
          subtitle: TH.about.title,
          texts: [
            text("about.title", "หัวข้อ", 120, TH.about.title, EN.about?.title),
            text("about.story", "เรื่องราวของมูลนิธิ", 800, TH.about.story, EN.about?.story, { multiline: true }),
            ...TH.about.objectives.map((o, i) => text(`about.objective.${i + 1}`, `วัตถุประสงค์ ข้อที่ ${i + 1}`, 120, o, EN.about?.objectives?.[i])),
          ],
          media: [],
        },
        {
          id: "foundation-intention",
          title: "เจตนารมณ์ของผู้ก่อตั้ง",
          subtitle: TH.book.intention.pending ? "ยังไม่มีข้อความจริง — หน้าเว็บแสดงข้อความรอเป็นตัวเอียงสีจาง" : TH.book.intention.quote,
          texts: [
            text("book.intention.eyebrow", "ข้อความเล็กเหนือหัวข้อ", 60, TH.book.intention.eyebrow, eb.intention?.eyebrow),
            text("book.intention.quote", "ข้อความเจตนารมณ์", 600, TH.book.intention.quote, eb.intention?.quote, { multiline: true }),
            text("book.intention.by", "ผู้กล่าว", 120, TH.book.intention.by, eb.intention?.by),
          ],
          media: [],
        },
        {
          id: "foundation-journey",
          title: "จุดเริ่มต้นและเส้นทางของเรา",
          subtitle: `${TH.book.journey.title}${TH.book.journey.accent}`,
          texts: [
            text("book.hint", "ข้อความชวนเปิดหนังสือ (ใต้หนังสือ)", 120, TH.book.hint, eb.hint),
            text("book.openLabel", "คำอ่านออกเสียงของปุ่มเปิดหนังสือ (สำหรับผู้ใช้โปรแกรมอ่านหน้าจอ)", 120, TH.book.openLabel, eb.openLabel),
            text("book.close", "ปุ่มปิดหนังสือ", 40, TH.book.close, eb.close),
            text("book.prev", "ปุ่มย้อนกลับ", 30, TH.book.prev, eb.prev),
            text("book.next", "ปุ่มหน้าถัดไป", 30, TH.book.next, eb.next),
            text("book.swipe", "คำแนะนำการปัดหน้า (มือถือ)", 80, TH.book.swipe, eb.swipe),
            text("book.cover.tag", "ข้อความเล็กบนปกหนังสือ", 40, TH.book.cover.tag, eb.cover?.tag),
            text("book.start.eyebrow", "จุดเริ่มต้น — ข้อความเล็กเหนือหัวข้อ", 60, TH.book.start.eyebrow, eb.start?.eyebrow),
            text("book.start.yearLabel", "จุดเริ่มต้น — คำนำหน้าปี (เช่น พ.ศ.)", 20, TH.book.start.yearLabel, eb.start?.yearLabel),
            text("book.start.year", "จุดเริ่มต้น — ปีที่ก่อตั้ง (แสดงทุกภาษา)", 4, TH.book.start.year, TH.book.start.year, { numeric: true, shared: true }),
            text("book.start.title", "จุดเริ่มต้น — หัวข้อ", 120, TH.book.start.title, eb.start?.title),
            text("book.start.body", "จุดเริ่มต้น — เนื้อหา", 800, TH.book.start.body, eb.start?.body, { multiline: true }),
            text("book.journey.eyebrow", "เส้นทางของเรา — ข้อความเล็กเหนือหัวข้อ", 60, TH.book.journey.eyebrow, eb.journey?.eyebrow),
            text("book.journey.title", "เส้นทางของเรา — หัวข้อ", 80, TH.book.journey.title, eb.journey?.title),
            text("book.journey.accent", "เส้นทางของเรา — หัวข้อ (ส่วนสีทอง)", 80, TH.book.journey.accent, eb.journey?.accent),
            text("book.journey.lead", "เส้นทางของเรา — ข้อความนำ", 200, TH.book.journey.lead, eb.journey?.lead),
            text("book.journey.body", "เส้นทางของเรา — เนื้อหา", 800, TH.book.journey.body, eb.journey?.body, { multiline: true }),
            ...TH.book.journey.milestones.flatMap((m, i) => [
              text(`book.journey.milestone.${i + 1}.when`, `เหตุการณ์สำคัญที่ ${i + 1} — ช่วงเวลา`, 20, m.when, eb.journey?.milestones?.[i]?.when),
              text(`book.journey.milestone.${i + 1}.what`, `เหตุการณ์สำคัญที่ ${i + 1} — รายละเอียด`, 120, m.what, eb.journey?.milestones?.[i]?.what),
            ]),
          ],
          media: [
            image(FOUNDATION_SLOT.bookStart, "รูปประกอบหนังสือ หน้า 1 (จุดเริ่มต้น)", ITEM_BUILTIN[3]?.src ?? null, {
              note: "แนะนำ 1600 x 1000 px (แนวนอน 16:10) JPG หรือ WebP ไม่เกิน 500 KB ถ้าไม่อัปโหลด จะใช้รูปโครงการลำดับที่ 4 ของส่วนผลงาน",
            }),
          ],
        },
        {
          id: "foundation-transparency",
          title: "ความโปร่งใส",
          subtitle: `${TH.book.transparency.title} ${TH.book.transparency.accent}`,
          texts: [
            text("book.transparency.eyebrow", "ข้อความเล็กเหนือหัวข้อ", 60, TH.book.transparency.eyebrow, eb.transparency?.eyebrow),
            text("book.transparency.title", "หัวข้อ", 80, TH.book.transparency.title, eb.transparency?.title),
            text("book.transparency.accent", "หัวข้อ (ส่วนสีทอง)", 80, TH.book.transparency.accent, eb.transparency?.accent),
            text("book.transparency.body", "เนื้อหา", 800, TH.book.transparency.body, eb.transparency?.body, { multiline: true }),
          ],
          media: [],
        },
        {
          id: "foundation-partners",
          title: "องค์กรที่ได้รับการสนับสนุน",
          subtitle: TH.about.partners.join(" · "),
          texts: [
            text("book.network.eyebrow", "หน้า “เครือข่ายความร่วมมือ” — ข้อความเล็กเหนือหัวข้อ", 60, TH.book.network.eyebrow, eb.network?.eyebrow),
            ...TH.about.partners.map((p, i) => text(`about.partner.${i + 1}`, `องค์กรที่ ${i + 1}`, 120, p, EN.about?.partners?.[i])),
          ],
          media: [],
        },
      ],
    },
    {
      title: "สี่เสาหลักแห่งการให้",
      href: "/foundation/#foundation-mission",
      short: "สี่เสาหลัก",
      note: `การ์ดซ้อน 4 ใบ (จำนวนเสาหลักคงที่) — แก้ชื่อ คำอธิบาย รูป และเพิ่มโครงการใต้แต่ละเสาหลักได้สูงสุด ${PROJECT_SLOTS} โครงการ`,
      entities: [
        {
          id: "foundation-mission-heading",
          title: "หัวข้อของส่วนสี่เสาหลัก",
          subtitle: `${TH.mission.title}${TH.mission.accent}`,
          texts: [
            text("mission.eyebrow", "ข้อความเหนือหัวข้อ", 80, TH.mission.eyebrow, EN.mission?.eyebrow),
            text("mission.title", "หัวข้อ", 80, TH.mission.title, EN.mission?.title),
            text("mission.accent", "หัวข้อ (ส่วนสีทอง)", 80, TH.mission.accent, EN.mission?.accent),
            text("impact.lead", "ข้อความนำ", 400, TH.impact.lead, EN.impact?.lead, { multiline: true }),
            text("mission.noProjects", "ข้อความเมื่อเสาหลักไม่มีโครงการ", 80, TH.mission.noProjects, EN.mission?.noProjects),
          ],
          media: [],
        },
        ...foundationImpact.pillars.map((p, i) => ({
          id: `foundation-pillar-${i + 1}`,
          title: `เสาหลักที่ ${i + 1}: ${p.name}`,
          subtitle: TH.hero.pillars[i]?.area,
          thumb: p.image,
          texts: [
            text(`pillar.${i + 1}.name`, "ชื่อเสาหลัก", 80, p.name, EN.impact?.pillars?.[i]?.name),
            text(`pillar.${i + 1}.area`, "ด้าน (ป้ายบนรูป)", 80, TH.hero.pillars[i]?.area, eh.pillars?.[i]?.area),
            text(`pillar.${i + 1}.desc`, "คำอธิบาย", 400, p.desc, EN.impact?.pillars?.[i]?.desc, { multiline: true }),
            ...Array.from({ length: PROJECT_SLOTS }, (_, j) => [
              text(`pillar.${i + 1}.project.${j + 1}.title`, `โครงการที่ ${j + 1} — ชื่อ${p.projects[j] ? "" : " (เว้นว่าง = ไม่แสดง)"}`, 160, p.projects[j]?.title, EN.impact?.pillars?.[i]?.projects?.[j]),
              number(`pillar.${i + 1}.project.${j + 1}.amount`, `โครงการที่ ${j + 1} — ยอดสนับสนุน (บาท)`, p.projects[j]?.amount ?? ""),
            ]).flat(),
          ],
          media: [image(FOUNDATION_SLOT.pillar(i + 1), "รูปของเสาหลัก", p.image, { note: "แนะนำ 1200 x 1500 px (แนวตั้ง 4:5) JPG หรือ WebP ไม่เกิน 5 MB" })],
        })),
      ],
    },
    {
      title: "โครงการเพื่อสังคม — หัวข้อ",
      short: "โครงการ (หัวข้อ)",
      href: "/foundation/#foundation-showcase-title",
      entities: [
        {
          id: "foundation-showcase-heading",
          title: "หัวข้อของส่วนโครงการ",
          subtitle: `${TH.showcase.title}${TH.showcase.accent}`,
          texts: [
            text("showcase.eyebrow", "ข้อความเหนือหัวข้อ", 80, TH.showcase.eyebrow, EN.showcase?.eyebrow),
            text("showcase.title", "หัวข้อ", 80, TH.showcase.title, EN.showcase?.title),
            text("showcase.accent", "หัวข้อ (ส่วนสีทอง)", 80, TH.showcase.accent, EN.showcase?.accent),
            text("showcase.hint", "คำแนะนำใต้แถบโครงการ", 80, TH.showcase.hint, EN.showcase?.hint),
          ],
          media: [],
        },
      ],
    },
    {
      title: "โครงการเพื่อสังคม — รายการ (Interactive Showcase)",
      short: "โครงการ (รายการ)",
      href: "/foundation/#foundation-showcase-title",
      note: "เพิ่ม ลบ หรือเลื่อนลำดับโครงการได้ — รูปของแต่ละโครงการใช้ซ้ำในบอร์ดภาพกิจกรรม แนะนำอย่างน้อย 3 โครงการเพื่อให้แถบโค้งไม่แสดงรูปซ้ำ",
      entities: itemIds.map((id, i) => itemEntity(id, i)),
      list: { page: "foundation", key: FOUNDATION_ITEM_LIST, ids: itemIds, edited: state.items !== null, addLabel: "เพิ่มโครงการ", create: (id) => itemEntity(id, itemIds.length) },
    },
    {
      title: "ภาพกิจกรรมและส่วนเชิญชวน",
      short: "ภาพกิจกรรมและเชิญชวน",
      href: "/foundation/#foundation-board-title",
      entities: [
        {
          id: "foundation-board",
          title: "หัวข้อของบอร์ดภาพกิจกรรม",
          subtitle: `${TH.board.title}${TH.board.accent}`,
          texts: [
            text("board.eyebrow", "ข้อความเหนือหัวข้อ", 80, TH.board.eyebrow, EN.board?.eyebrow),
            text("board.title", "หัวข้อ", 80, TH.board.title, EN.board?.title),
            text("board.accent", "หัวข้อ (ส่วนสีทอง)", 80, TH.board.accent, EN.board?.accent),
            text("board.lead", "ข้อความนำ", 400, TH.board.lead, EN.board?.lead, { multiline: true }),
          ],
          media: [],
        },
        {
          id: "foundation-contact",
          title: "ส่วนเชิญชวนท้ายหน้า",
          subtitle: `${TH.contact.title}${TH.contact.accent}`,
          texts: [
            text("contact.eyebrow", "ข้อความเหนือหัวข้อ", 80, TH.contact.eyebrow, EN.contact?.eyebrow),
            text("contact.title", "หัวข้อ", 80, TH.contact.title, EN.contact?.title),
            text("contact.accent", "หัวข้อ (ส่วนสีทอง)", 80, TH.contact.accent, EN.contact?.accent),
            text("contact.lead", "ข้อความนำ", 400, TH.contact.lead, EN.contact?.lead, { multiline: true }),
            text("contact.support", "ข้อความบนปุ่มหลัก", 40, TH.contact.support, EN.contact?.support),
            text("contact.under", "ข้อความใต้ปุ่ม", 120, TH.contact.under, EN.contact?.under),
          ],
          media: [],
        },
      ],
    },
  ];
}
