import { brandAssets } from "@/data/asset-map";
import { contactChannels, mapLinkUrl } from "@/data/locations-data";
import { GLOBAL_SLOT } from "@/lib/global-content";
import type { Section, TextDef } from "./site-fields";

/* ==========================================================================
   /admin/site-content, tab "ข้อมูลติดต่อและส่วนกลาง" — the main logo, footer
   lines, contact channels and social links used across the website
   (read back by src/lib/global-content.ts).
   ========================================================================== */

const text = (key: string, label: string, max: number, th: string, en: string, more: Partial<TextDef> = {}): TextDef => ({ page: "global", key, label, max, th, en, ...more });
const one = (key: string, label: string, max: number, value: string, more: Partial<TextDef> = {}): TextDef => text(key, label, max, value, value, { shared: true, ...more });

export function globalSections(): Section[] {
  return [
    {
      title: "โลโก้และท้ายเว็บ",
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
              note: "PNG หรือ WebP พื้นหลังโปร่งใส แนวนอน สัดส่วนประมาณ 4:1 ไม่เกิน 5 MB (ไม่รับ SVG) — ท้ายเว็บใช้ชื่อบริษัทเป็นตัวอักษร ไม่ใช้รูปโลโก้",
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
            one("footer.name", "ชื่อบริษัทในบรรทัดลิขสิทธิ์ (© 2026 …)", 80, "Charoensin Group"),
          ],
          media: [],
        },
      ],
    },
    {
      title: "ข้อมูลติดต่อสำนักงานใหญ่",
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
      title: "โซเชียลมีเดีย",
      note: "ไอคอนท้ายเว็บแสดงเฉพาะช่องทางที่มีลิงก์ — ลิงก์ต้องขึ้นต้นด้วย https://",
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
