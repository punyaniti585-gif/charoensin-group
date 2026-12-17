import { translateMenuLabel } from "@/i18n/menu";
import { TRACK_DEFAULTS, TRACK_SHARED, type TrackKey } from "@/lib/track-content";
import type { Section, TextDef } from "./site-fields";

/* ==========================================================================
   /admin/site-content, tab "ติดตามสถานะ" — the editable texts of /track/.
   Rows are site_contents with page 'track' and the keys of TRACK_DEFAULTS,
   read back by useTrackContent() in src/lib/track-content.ts.
   ========================================================================== */

/** The English text the website already has for a Thai phrase ("" when there is none) */
const en = (th: string) => {
  const hit = translateMenuLabel(th, "en");
  return hit === th ? "" : hit;
};

const text = (key: TrackKey, label: string, max: number, more: Partial<TextDef> = {}): TextDef => ({
  page: "track",
  key,
  label,
  max,
  th: TRACK_DEFAULTS[key],
  en: TRACK_SHARED.has(key) ? TRACK_DEFAULTS[key] : en(TRACK_DEFAULTS[key]),
  ...(TRACK_SHARED.has(key) ? { shared: true } : {}),
  ...more,
});

export function trackSections(): Section[] {
  return [
    {
      title: "ส่วนบนสุดของหน้า (Hero)",
      short: "Hero",
      href: "/track/",
      entities: [
        {
          id: "track-hero",
          title: "พาดหัวและคำโปรย",
          subtitle: TRACK_DEFAULTS["hero.title"],
          texts: [text("hero.title", "พาดหัว", 60), text("hero.subtitle", "คำโปรยใต้หัวข้อ", 300, { multiline: true })],
          media: [],
        },
      ],
    },
    {
      title: "ฟอร์มค้นหา",
      short: "ฟอร์มค้นหา",
      href: "/track/",
      note: "รูปแบบรหัสและตัวอย่างในช่องกรอกเป็นค่าเดียวกันทุกภาษา",
      entities: [
        {
          id: "track-form",
          title: "คำอธิบายรูปแบบรหัสและตัวอย่างในช่องกรอก",
          subtitle: `${TRACK_DEFAULTS["form.formatLabel"]} ${TRACK_DEFAULTS["form.formatPattern"]}`,
          texts: [
            text("form.formatLabel", "คำนำหน้ารูปแบบรหัส (เช่น รูปแบบ)", 30),
            text("form.formatPattern", "รูปแบบรหัส (แสดงใต้ช่องกรอกและบนบัตร)", 30),
            text("form.placeholder", "ตัวอย่างในช่องกรอกเลขอ้างอิง (Placeholder)", 30),
          ],
          media: [],
        },
      ],
    },
    {
      title: "บัตรตรวจสอบสถานะ (ด้านขวา)",
      short: "บัตรสถานะ",
      href: "/track/",
      entities: [
        {
          id: "track-pass",
          title: "ข้อความบนบัตร",
          subtitle: TRACK_DEFAULTS["pass.title"],
          texts: [
            text("pass.badge", "ป้ายด้านบน (แสดงเป็นตัวพิมพ์ใหญ่)", 30),
            text("pass.title", "หัวข้อ", 60),
            text("pass.intro", "คำอธิบายเริ่มต้นบนบัตร", 200, { multiline: true }),
            text("pass.org", "ชื่อองค์กรด้านล่าง", 40),
          ],
          media: [],
        },
      ],
    },
  ];
}
