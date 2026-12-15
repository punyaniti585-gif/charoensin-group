import { BENEFITS, CONTENT_DEFAULTS, CORE_VALUES, FAQ_ITEMS, JOURNEY_STEPS, POLICY_PILLARS, TRAINING_PROGRAMS, type ContentKey } from "@/data/careers-data";
import { translateMenuLabel } from "@/i18n/menu";
import type { Section, TextDef } from "./site-fields";

/* ==========================================================================
   /admin/site-content, tab "ร่วมงานกับเรา" — the texts of /careers/ (policy,
   training, benefits, values, application steps, FAQ, HR contact). Rows are
   site_contents with page 'careers' and the keys of CONTENT_DEFAULTS, read
   back by useCareersContent() in src/lib/careers.ts. The positions
   themselves are managed in /admin/positions.
   ========================================================================== */

/** The English text the website already has for a Thai phrase ("" when there is none) */
const en = (th: string) => {
  const hit = translateMenuLabel(th, "en");
  return hit === th ? "" : hit;
};

const text = (key: ContentKey, label: string, max: number, more: Partial<TextDef> = {}): TextDef => ({
  page: "careers",
  key,
  label,
  max,
  th: CONTENT_DEFAULTS[key],
  en: en(CONTENT_DEFAULTS[key]),
  ...more,
});

const N = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const k = (s: string) => s as ContentKey;
const short = (s: string) => (s.length > 60 ? `${s.slice(0, 57)}…` : s);

export function careersSections(): Section[] {
  return [
    {
      title: "ส่วนบนสุดของหน้า (Hero)",
      short: "Hero",
      href: "/careers/",
      entities: [
        {
          id: "careers-hero",
          title: "หัวข้อและข้อความนำ",
          subtitle: `${CONTENT_DEFAULTS["hero.title1"]} ${CONTENT_DEFAULTS["hero.title2"]}`,
          texts: [
            text("hero.title1", "หัวข้อบรรทัดที่ 1", 60),
            text("hero.title2", "หัวข้อบรรทัดที่ 2 (สีทอง)", 60),
            text("hero.lead", "ข้อความนำ", 240, { multiline: true }),
          ],
          media: [],
        },
      ],
    },
    {
      title: "นโยบายการบริหารงานบุคคล",
      short: "นโยบาย",
      href: "/careers/#policy",
      note: "ชื่อหลักสามข้อ (Built on Trust ฯลฯ) เป็นคำภาษาอังกฤษคงที่ — แก้ได้เฉพาะคำอธิบาย",
      entities: [
        { id: "careers-policy-intro", title: "ข้อความแนะนำ", subtitle: short(CONTENT_DEFAULTS["policy.intro"]), texts: [text("policy.intro", "ข้อความแนะนำ", 600, { multiline: true })], media: [] },
        ...N(POLICY_PILLARS.length).map((n) => ({
          id: `careers-policy-${n}`,
          title: `เสาหลักที่ ${n} — ${POLICY_PILLARS[n - 1].en}`,
          subtitle: POLICY_PILLARS[n - 1].body,
          texts: [text(k(`policy.${n}.body`), "ข้อความสั้น", 160), text(k(`policy.${n}.detail`), "คำอธิบายเพิ่มเติม", 500, { multiline: true })],
          media: [],
        })),
      ],
    },
    {
      title: "การอบรมและสัมมนา",
      short: "อบรม",
      href: "/careers/#training",
      entities: N(TRAINING_PROGRAMS.length).map((n) => ({
        id: `careers-training-${n}`,
        title: `หลักสูตรที่ ${n}`,
        subtitle: TRAINING_PROGRAMS[n - 1].title,
        texts: [text(k(`training.${n}.title`), "ชื่อหลักสูตร", 80), text(k(`training.${n}.body`), "คำอธิบาย", 300, { multiline: true })],
        media: [],
      })),
    },
    {
      title: "สวัสดิการ",
      short: "สวัสดิการ",
      href: "/careers/#benefits",
      note: "สวัสดิการ 13 รายการ (จำนวนและไอคอนคงที่) — แก้ถ้อยคำของแต่ละรายการ ใช้ทั้งหน้านี้และหน้ารายละเอียดตำแหน่งงาน",
      entities: [
        {
          id: "careers-benefits",
          title: "รายการสวัสดิการ",
          subtitle: `${BENEFITS.length} รายการ`,
          texts: [...N(BENEFITS.length).map((n) => text(k(`benefit.${n}`), `รายการที่ ${n}`, 60)), text("benefits.note", "หมายเหตุใต้รายการ", 200)],
          media: [],
        },
      ],
    },
    {
      title: "ค่านิยมองค์กร",
      short: "ค่านิยม",
      href: "/careers/#values",
      note: "ชื่อภาษาอังกฤษของค่านิยม (Accountability ฯลฯ) คงที่ — แก้หัวข้อและคำอธิบายภาษาไทย/อังกฤษ",
      entities: N(CORE_VALUES.length).map((n) => ({
        id: `careers-value-${n}`,
        title: `ค่านิยมที่ ${n} — ${CORE_VALUES[n - 1].en}`,
        subtitle: CORE_VALUES[n - 1].title,
        texts: [text(k(`value.${n}.title`), "หัวข้อ", 100), text(k(`value.${n}.body`), "คำอธิบาย", 600, { multiline: true })],
        media: [],
      })),
    },
    {
      title: "ขั้นตอนการสมัครและคำถามที่พบบ่อย",
      short: "ขั้นตอนและคำถาม",
      href: "/careers/#journey",
      entities: [
        ...N(JOURNEY_STEPS.length).map((n) => ({
          id: `careers-journey-${n}`,
          title: `ขั้นตอนที่ ${n}`,
          subtitle: JOURNEY_STEPS[n - 1].title,
          texts: [text(k(`journey.${n}.title`), "ชื่อขั้นตอน", 80), text(k(`journey.${n}.body`), "คำอธิบาย", 300, { multiline: true })],
          media: [],
        })),
        ...N(FAQ_ITEMS.length).map((n) => ({
          id: `careers-faq-${n}`,
          title: `คำถามที่ ${n}`,
          subtitle: FAQ_ITEMS[n - 1].q,
          texts: [text(k(`faq.${n}.q`), "คำถาม", 160), text(k(`faq.${n}.a`), "คำตอบ", 600, { multiline: true })],
          media: [],
        })),
      ],
    },
    {
      title: "ช่องทางติดต่อฝ่ายสรรหา",
      short: "ติดต่อ HR",
      href: "/careers/#journey",
      note: "ใช้ร่วมกันทุกภาษา — ปุ่ม “ฝากประวัติทางอีเมล” และกล่องติดต่อฝ่ายสรรหา",
      entities: [
        {
          id: "careers-hr",
          title: "โทรศัพท์ อีเมล และเวลาทำการ",
          subtitle: `${CONTENT_DEFAULTS["hr.phone"]} · ${CONTENT_DEFAULTS["hr.email"]}`,
          texts: [
            text("hr.phone", "เบอร์โทรศัพท์", 40, { format: "phone", shared: true, en: CONTENT_DEFAULTS["hr.phone"] }),
            text("hr.email", "อีเมล", 120, { format: "email", shared: true, en: CONTENT_DEFAULTS["hr.email"] }),
            text("hr.hours", "เวลาทำการ", 80, { shared: true, en: CONTENT_DEFAULTS["hr.hours"] }),
          ],
          media: [],
        },
      ],
    },
  ];
}
