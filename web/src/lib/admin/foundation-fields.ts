import { foundationGallery, foundationImpact, foundationLogo } from "@/data/foundation-data";
import { foundationDict } from "@/i18n/foundation";
import { FOUNDATION_SLOT } from "@/lib/foundation-content";
import type { MediaDef, Section, TextDef } from "./site-fields";

/* ==========================================================================
   /admin/site-content, tab "มูลนิธิ (/foundation/)" — what can be edited.
   --------------------------------------------------------------------------
   Same storage as the other tabs (site_contents page 'foundation' +
   site_media), read back by src/lib/foundation-content.ts: a key or slot
   added here needs a reader there. The page is designed around 4 pillars
   and 4 projects, so these are edited in place (no add / remove).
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

export function foundationSections(): Section[] {
  const eh = EN.hero ?? {};
  const eb = EN.book ?? {};
  return [
    {
      title: "Hero และโลโก้มูลนิธิ",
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
          media: [image(FOUNDATION_SLOT.logo, "โลโก้มูลนิธิ", foundationLogo, { note: "รูปสี่เหลี่ยมจัตุรัส JPG หรือ PNG ไม่เกิน 5 MB (แสดงในกรอบวงกลม)" })],
        },
      ],
    },
    {
      title: "ตัวเลขผลงาน 4 ช่อง",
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
            text("book.start.title", "จุดเริ่มต้น — หัวข้อ", 120, TH.book.start.title, eb.start?.title),
            text("book.start.body", "จุดเริ่มต้น — เนื้อหา", 800, TH.book.start.body, eb.start?.body, { multiline: true }),
            text("book.journey.title", "เส้นทางของเรา — หัวข้อ", 80, TH.book.journey.title, eb.journey?.title),
            text("book.journey.accent", "เส้นทางของเรา — หัวข้อ (ส่วนสีทอง)", 80, TH.book.journey.accent, eb.journey?.accent),
            text("book.journey.lead", "เส้นทางของเรา — ข้อความนำ", 200, TH.book.journey.lead, eb.journey?.lead),
            text("book.journey.body", "เส้นทางของเรา — เนื้อหา", 800, TH.book.journey.body, eb.journey?.body, { multiline: true }),
          ],
          media: [],
        },
        {
          id: "foundation-transparency",
          title: "ความโปร่งใส",
          subtitle: `${TH.book.transparency.title} ${TH.book.transparency.accent}`,
          texts: [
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
          texts: TH.about.partners.map((p, i) => text(`about.partner.${i + 1}`, `องค์กรที่ ${i + 1}`, 120, p, EN.about?.partners?.[i])),
          media: [],
        },
      ],
    },
    {
      title: "สี่เสาหลักแห่งการให้",
      short: "สี่เสาหลัก",
      note: "การ์ดซ้อน 4 ใบ — แก้ชื่อ คำอธิบาย รูป และโครงการของแต่ละเสาหลักได้ จำนวนเสาหลักคงที่",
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
            ...p.projects.flatMap((x, j) => [
              text(`pillar.${i + 1}.project.${j + 1}.title`, `โครงการที่ ${j + 1} — ชื่อ`, 160, x.title, EN.impact?.pillars?.[i]?.projects?.[j]),
              number(`pillar.${i + 1}.project.${j + 1}.amount`, `โครงการที่ ${j + 1} — ยอดสนับสนุน (บาท)`, x.amount),
            ]),
          ],
          media: [image(FOUNDATION_SLOT.pillar(i + 1), "รูปของเสาหลัก", p.image)],
        })),
      ],
    },
    {
      title: "โครงการเพื่อสังคม (Interactive Showcase)",
      short: "โครงการเพื่อสังคม",
      note: "การ์ดโครงการ 4 ใบในแถบโค้ง — รูปของแต่ละโครงการใช้ซ้ำในบอร์ดภาพกิจกรรมด้วย จำนวนโครงการคงที่",
      entities: [
        {
          id: "foundation-showcase-heading",
          title: "หัวข้อของส่วนโครงการ",
          subtitle: `${TH.showcase.title}${TH.showcase.accent}`,
          texts: [
            text("showcase.eyebrow", "ข้อความเหนือหัวข้อ", 80, TH.showcase.eyebrow, EN.showcase?.eyebrow),
            text("showcase.title", "หัวข้อ", 80, TH.showcase.title, EN.showcase?.title),
            text("showcase.accent", "หัวข้อ (ส่วนสีทอง)", 80, TH.showcase.accent, EN.showcase?.accent),
          ],
          media: [],
        },
        ...foundationGallery.items.map((it, i) => ({
          id: `foundation-item-${i + 1}`,
          title: `โครงการที่ ${i + 1}: ${it.caption}`,
          subtitle: `${it.place} · ${it.amount.toLocaleString("en-US")} บาท`,
          thumb: it.src,
          texts: [
            text(`item.${i + 1}.caption`, "ชื่อโครงการ", 120, it.caption, EN.gallery?.items?.[i]?.caption),
            text(`item.${i + 1}.place`, "สถานที่ / หมวด", 120, it.place, EN.gallery?.items?.[i]?.place),
            number(`item.${i + 1}.amount`, "ยอดสนับสนุน (บาท)", it.amount),
          ],
          media: [image(FOUNDATION_SLOT.item(i + 1), "รูปโครงการ", it.src, { note: "ภาพแนวนอน ไม่เกิน 5 MB — ใช้ในการ์ดโครงการและบอร์ดภาพกิจกรรม" })],
        })),
      ],
    },
    {
      title: "ภาพกิจกรรมและส่วนเชิญชวน",
      short: "ภาพกิจกรรมและเชิญชวน",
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
          ],
          media: [],
        },
      ],
    },
  ];
}
