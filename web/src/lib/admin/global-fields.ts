import { brandAssets } from "@/data/asset-map";
import { companyLocations, contactChannels, mapLinkUrl } from "@/data/locations-data";
import { contactDict } from "@/i18n/contact";
import { CONTACT_BANNER_IMAGE, CONTACT_HERO_IMAGE, CONTACT_SLOT, FOOTER_SLOGAN, GLOBAL_SLOT } from "@/lib/global-content";
import { translateMenuLabel } from "@/i18n/menu";
import { FOOTER_SECTIONS, MENU_LABELS, footerKey } from "@/lib/menu-labels";
import type { Section, TextDef } from "./site-fields";

/* ==========================================================================
   /admin/site-content, tab "ข้อมูลติดต่อและส่วนกลาง" — the main logo, footer
   lines, contact channels and social links used across the website
   (read back by src/lib/global-content.ts).
   ========================================================================== */

const text = (key: string, label: string, max: number, th: string, en: string, more: Partial<TextDef> = {}): TextDef => ({ page: "global", key, label, max, th, en, ...more });
const one = (key: string, label: string, max: number, value: string, more: Partial<TextDef> = {}): TextDef => text(key, label, max, value, value, { shared: true, ...more });

const C = contactDict.th.contact;
const CE = contactDict.en?.contact ?? {};
const PHOTO_NOTE = "แนะนำ 1920 x 1080 px (แนวนอน 16:9) JPG หรือ WebP ไม่เกิน 5 MB — ข้อความสีขาวจะทับบนรูป";

/** Menu labels grouped by the top-level menu they sit under ("menu.02.3" → menu 02) */
const MENU_GROUPS = (() => {
  const groups: { id: string; title: string; items: typeof MENU_LABELS }[] = [
    { id: "top", title: "เมนูหลักบนแถบด้านบน", items: MENU_LABELS.filter((m) => /^menu\.(\d+|downloads)$/.test(m.key)) },
  ];
  for (const top of MENU_LABELS.filter((m) => /^menu\.\d+$/.test(m.key))) {
    const items = MENU_LABELS.filter((m) => m.key.startsWith(`${top.key}.`));
    if (items.length > 0) groups.push({ id: top.key.slice(5), title: `เมนูย่อยของ “${top.label}”`, items });
  }
  return groups;
})();

export function globalSections(): Section[] {
  return [
    {
      title: "โลโก้และท้ายเว็บ",
      short: "โลโก้และท้ายเว็บ",
      href: "/",
      note: "โลโก้หลักบนแถบเมนูของทุกหน้า และข้อความท้ายเว็บ (Footer)",
      entities: [
        {
          id: "global-logo",
          title: "โลโก้หลักของบริษัท",
          subtitle: "แสดงบนแถบเมนูด้านบนและเมนูเต็มจอของทุกหน้า",
          thumb: brandAssets.logos.primary,
          texts: [],
          media: [
            {
              slot: GLOBAL_SLOT.logo,
              label: "โลโก้แนวนอน",
              kinds: ["image"],
              folder: "global",
              builtIn: brandAssets.logos.primary,
              note: "โลโก้พื้นหลังโปร่งใส PNG หรือ WebP แนะนำ 800 x 200 px (แนวนอน 4:1) ไม่เกิน 5 MB (ไม่รับ SVG) — ท้ายเว็บใช้ชื่อบริษัทเป็นตัวอักษร ไม่ใช้รูปโลโก้",
            },
          ],
        },
        {
          id: "global-footer",
          title: "ชื่อบริษัทและคำโปรยท้ายเว็บ",
          subtitle: "สร้างคุณค่า เติบโตอย่างมั่นคง",
          texts: [
            text("footer.tagline", "คำโปรยท้ายเว็บ", 120, "สร้างคุณค่า เติบโตอย่างมั่นคง", "Creating value, growing with stability"),
            text("footer.established", "บรรทัดปีที่สถาปนา", 80, "สถาปนา พ.ศ. 2489", "Established 1946"),
            one("footer.slogan", "สโลแกนภาษาอังกฤษต่อท้ายบรรทัดปีที่สถาปนา", 80, FOOTER_SLOGAN),
            one("footer.name", "ชื่อบริษัทในบรรทัดลิขสิทธิ์ (ปีเปลี่ยนอัตโนมัติ)", 80, "Charoensin Group"),
            text("footer.note", "ข้อความมุมขวาล่างของท้ายเว็บ", 80, "ความมั่นคง ปลอดภัย และธรรมาภิบาล", "Stability, safety and good governance"),
          ],
          media: [],
        },
      ],
    },
    {
      title: "ข้อมูลติดต่อสำนักงานใหญ่",
      short: "ข้อมูลติดต่อ",
      href: "/contact/",
      note: "ใช้ในหน้า /contact/ (การ์ดช่องทางติดต่อและข้อความใต้แบบฟอร์ม)",
      entities: [
        {
          id: "global-contact",
          title: "โทรศัพท์ แฟกซ์ อีเมล และเวลาทำการ",
          subtitle: `${contactChannels.phone} · ${contactChannels.email}`,
          texts: [
            one("contact.phone", "เบอร์โทรศัพท์", 30, contactChannels.phone, { format: "phone" }),
            one("contact.fax", "แฟกซ์ (เว้นว่าง = ไม่แสดง)", 30, "", { format: "phone" }),
            one("contact.email", "อีเมลติดต่อ", 120, contactChannels.email, { format: "email" }),
            text("contact.hours", "เวลาทำการ", 80, contactChannels.hours, "Mon – Fri, 8:30 – 17:30"),
          ],
          media: [],
        },
        {
          id: "global-address",
          title: "ที่อยู่สำนักงานใหญ่และแผนที่",
          subtitle: contactChannels.headOffice.address,
          texts: [
            text("contact.address", "ที่อยู่สำนักงานใหญ่", 300, contactChannels.headOffice.address, "", { multiline: true }),
            one("contact.mapUrl", "ลิงก์แผนที่ Google Maps", 500, mapLinkUrl(contactChannels.headOffice.mapQuery), { format: "url" }),
          ],
          media: [],
        },
      ],
    },
    {
      title: "หน้าติดต่อเรา — ข้อความและรูป",
      short: "หน้าติดต่อเรา",
      href: "/contact/",
      note: "พาดหัว รูปปก หัวข้อของแต่ละส่วน และแถบแจ้งเรื่องร้องเรียนของหน้า /contact/",
      entities: [
        {
          id: "contact-hero",
          title: "Hero ของหน้าติดต่อเรา",
          subtitle: C.hero.title,
          thumb: CONTACT_HERO_IMAGE,
          texts: [
            text("page.hero.eyebrow", "ข้อความเล็กเหนือพาดหัว", 40, C.hero.eyebrow, CE.hero?.eyebrow ?? ""),
            text("page.hero.title", "พาดหัว", 80, C.hero.title, CE.hero?.title ?? ""),
            text("page.hero.lead", "ข้อความนำ", 300, C.hero.lead, CE.hero?.lead ?? "", { multiline: true }),
          ],
          media: [{ slot: CONTACT_SLOT.hero, label: "รูปปก", kinds: ["image"], folder: "global", builtIn: CONTACT_HERO_IMAGE, note: PHOTO_NOTE }],
        },
        {
          id: "contact-headings",
          title: "หัวข้อส่วนสถานที่ตั้งและแบบฟอร์ม",
          subtitle: `${C.locations.title} · ${C.form.title}`,
          texts: [
            text("page.locations.eyebrow", "สถานที่ตั้ง — ข้อความเล็กเหนือหัวข้อ", 40, C.locations.eyebrow, CE.locations?.eyebrow ?? ""),
            text("page.locations.title", "สถานที่ตั้ง — หัวข้อ", 80, C.locations.title, CE.locations?.title ?? ""),
            text("page.locations.lead", "สถานที่ตั้ง — ข้อความนำ", 300, C.locations.lead, CE.locations?.lead ?? "", { multiline: true }),
            text("page.form.eyebrow", "แบบฟอร์ม — ข้อความเล็กเหนือหัวข้อ", 40, C.form.eyebrow, CE.form?.eyebrow ?? ""),
            text("page.form.title", "แบบฟอร์ม — หัวข้อ", 80, C.form.title, CE.form?.title ?? ""),
            text("page.form.lead", "แบบฟอร์ม — ข้อความนำ", 300, C.form.lead, CE.form?.lead ?? "", { multiline: true }),
          ],
          media: [],
        },
        {
          id: "contact-form-labels",
          title: "ป้ายกำกับช่องกรอกของแบบฟอร์ม",
          subtitle: [C.form.name, C.form.email, C.form.phone, C.form.subject, C.form.message].join(" · "),
          texts: [
            text("page.form.name", "ช่องชื่อ — ป้ายกำกับ", 60, C.form.name, CE.form?.name ?? ""),
            text("page.form.namePh", "ช่องชื่อ — ข้อความตัวอย่างในช่อง", 80, C.form.namePh, CE.form?.namePh ?? ""),
            text("page.form.company", "ช่องบริษัท — ป้ายกำกับ", 60, C.form.company, CE.form?.company ?? ""),
            text("page.form.companyPh", "ช่องบริษัท — ข้อความตัวอย่างในช่อง", 80, C.form.companyPh, CE.form?.companyPh ?? ""),
            text("page.form.email", "ช่องอีเมล — ป้ายกำกับ", 60, C.form.email, CE.form?.email ?? ""),
            text("page.form.phone", "ช่องเบอร์โทร — ป้ายกำกับ", 60, C.form.phone, CE.form?.phone ?? ""),
            text("page.form.subject", "ช่องเรื่องที่ติดต่อ — ป้ายกำกับ", 60, C.form.subject, CE.form?.subject ?? ""),
            text("page.form.subjectPh", "ช่องเรื่องที่ติดต่อ — ข้อความก่อนเลือก", 60, C.form.subjectPh, CE.form?.subjectPh ?? ""),
            ...C.form.subjects.map((s, i) => text(`page.form.subject.${i + 1}`, `หัวข้อให้เลือก ข้อที่ ${i + 1} (แก้คำได้ จำนวนข้อคงที่)`, 60, s, CE.form?.subjects?.[i] ?? "")),
            text("page.form.message", "ช่องรายละเอียด — ป้ายกำกับ", 60, C.form.message, CE.form?.message ?? ""),
            text("page.form.messagePh", "ช่องรายละเอียด — ข้อความตัวอย่างในช่อง", 120, C.form.messagePh, CE.form?.messagePh ?? ""),
            text("page.form.consent", "ข้อความขอความยินยอม (ช่องติ๊ก)", 200, C.form.consent, CE.form?.consent ?? ""),
            text("page.form.submit", "ข้อความบนปุ่มส่ง", 40, C.form.submit, CE.form?.submit ?? ""),
            text("page.form.successTitle", "หลังส่งสำเร็จ — หัวข้อ", 80, C.form.successTitle, CE.form?.successTitle ?? ""),
            text("page.form.successBody", "หลังส่งสำเร็จ — ข้อความ", 200, C.form.successBody, CE.form?.successBody ?? "", { multiline: true }),
            text("page.form.again", "หลังส่งสำเร็จ — ปุ่มส่งข้อความใหม่", 40, C.form.again, CE.form?.again ?? ""),
          ],
          media: [],
        },
        {
          id: "contact-trust",
          title: "เหตุผลที่ลูกค้าไว้วางใจเรา (3 ข้อ)",
          subtitle: C.trust.items.map((it) => it.title).join(" · "),
          texts: [
            text("page.trust.title", "หัวข้อ", 80, C.trust.title, CE.trust?.title ?? ""),
            ...C.trust.items.flatMap((it, i) => [
              text(`page.trust.${i + 1}.title`, `ข้อที่ ${i + 1} — หัวข้อ`, 60, it.title, CE.trust?.items?.[i]?.title ?? ""),
              text(`page.trust.${i + 1}.body`, `ข้อที่ ${i + 1} — คำอธิบาย`, 200, it.body, CE.trust?.items?.[i]?.body ?? "", { multiline: true }),
            ]),
          ],
          media: [],
        },
        {
          id: "contact-banner",
          title: "แถบแจ้งเรื่องร้องเรียน",
          subtitle: C.banner.title,
          thumb: CONTACT_BANNER_IMAGE,
          texts: [
            text("page.banner.title", "หัวข้อ", 80, C.banner.title, CE.banner?.title ?? ""),
            text("page.banner.lead", "ข้อความนำ", 300, C.banner.lead, CE.banner?.lead ?? "", { multiline: true }),
            text("page.banner.cta", "ข้อความบนปุ่ม", 40, C.banner.cta, CE.banner?.cta ?? ""),
          ],
          media: [{ slot: CONTACT_SLOT.banner, label: "รูปพื้นหลัง", kinds: ["image"], folder: "global", builtIn: CONTACT_BANNER_IMAGE, note: PHOTO_NOTE }],
        },
      ],
    },
    {
      title: "ที่ตั้งบริษัทในเครือ",
      short: "ที่ตั้งบริษัทในเครือ",
      href: "/contact/#locations",
      note: `ที่อยู่ เบอร์โทร และลิงก์แผนที่ของ ${companyLocations.length} สำนักงานในส่วน “สถานที่ตั้ง” ของหน้า /contact/ — ชื่อบริษัทใช้ชื่อจากแท็บ “กลุ่มธุรกิจและโลโก้”`,
      entities: companyLocations.map((l) => ({
        id: `location-${l.id}`,
        title: l.nameTh,
        subtitle: `${l.phone} · ${l.address}`,
        texts: [
          text(`location.${l.id}.address`, "ที่อยู่", 300, l.address, "", { multiline: true }),
          one(`location.${l.id}.phone`, "เบอร์โทรศัพท์", 30, l.phone, { format: "phone" }),
          one(`location.${l.id}.mapUrl`, "ลิงก์แผนที่ Google Maps (ปุ่ม “ดูแผนที่”)", 500, mapLinkUrl(l.mapQuery), { format: "url" }),
        ],
        media: [],
      })),
    },
    {
      title: "ข้อความในเมนูหลัก",
      short: "เมนูหลัก",
      href: "/",
      note: "แก้ได้เฉพาะคำที่แสดง — ลิงก์ปลายทางและจำนวนเมนูคงที่ ภาษาจีนและญี่ปุ่นใช้คำแปลเดิมของเว็บไซต์",
      entities: MENU_GROUPS.map((g) => ({
        id: `global-menu-${g.id}`,
        title: g.title,
        subtitle: g.items.map((m) => m.label).slice(0, 4).join(" · "),
        texts: g.items.map((m) => text(m.key, `“${m.label}” — ${m.where}`, 80, m.label, translateMenuLabel(m.label, "en"))),
        media: [],
      })),
    },
    {
      title: "ลิงก์ท้ายเว็บ (Footer) 4 คอลัมน์",
      short: "ลิงก์ท้ายเว็บ",
      href: "/",
      note: "แก้ได้เฉพาะคำที่แสดง — ลิงก์ปลายทางและจำนวนรายการคงที่",
      entities: FOOTER_SECTIONS.map((sec, col) => ({
        id: `global-footer-col-${col + 1}`,
        title: `คอลัมน์ที่ ${col + 1} — ${sec.title}`,
        subtitle: sec.links.map((l) => l.label).slice(0, 3).join(" · "),
        texts: [
          text(footerKey.title(col), "หัวข้อคอลัมน์", 60, sec.title, translateMenuLabel(sec.title, "en")),
          ...sec.links.map((l, n) => text(footerKey.link(col, n), `ลิงก์ที่ ${n + 1} (ไปที่ ${l.href})`, 80, l.label, translateMenuLabel(l.label, "en"))),
        ],
        media: [],
      })),
    },
    {
      title: "โซเชียลมีเดีย",
      href: "/",
      note: "ไอคอนท้ายเว็บและในเมนูเต็มจอของหน้าแรก แสดงเฉพาะช่องทางที่มีลิงก์ — ลิงก์ต้องขึ้นต้นด้วย https://",
      entities: [
        {
          id: "global-social",
          title: "ลิงก์โซเชียลมีเดีย",
          subtitle: "Facebook · LINE OA · YouTube · LinkedIn · Instagram",
          texts: [
            one("social.facebook", "Facebook", 500, "https://www.facebook.com/CharoensinGroup/", { format: "url" }),
            one("contact.line", "LINE OA — ชื่อบัญชี (เช่น @cgroup)", 40, contactChannels.line),
            one("contact.lineUrl", "LINE OA — ลิงก์เพิ่มเพื่อน", 500, contactChannels.lineUrl, { format: "url" }),
            one("social.youtube", "YouTube (เว้นว่าง = ไม่แสดง)", 500, "", { format: "url" }),
            one("social.linkedin", "LinkedIn (เว้นว่าง = ไม่แสดง)", 500, "", { format: "url" }),
            one("social.instagram", "Instagram (เว้นว่าง = ไม่แสดง)", 500, "", { format: "url" }),
          ],
          media: [],
        },
      ],
    },
  ];
}
