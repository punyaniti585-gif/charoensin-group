import { brandAssets } from "@/data/asset-map";
import { companyLocations, contactChannels, mapLinkUrl } from "@/data/locations-data";
import { contactDict } from "@/i18n/contact";
import { CONTACT_BANNER_IMAGE, CONTACT_HERO_IMAGE, CONTACT_SLOT, FOOTER_SLOGAN, GLOBAL_SLOT } from "@/lib/global-content";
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
