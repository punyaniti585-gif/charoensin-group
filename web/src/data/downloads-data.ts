/* ==========================================================================
   /downloads — documents published by Charoensin Group
   --------------------------------------------------------------------------
   Thai text is the phrase-table key (see src/i18n/phrases-downloads.ts and
   phrases-about.ts).
   `href: null` = file not supplied yet → the card shows "เร็วๆ นี้" and no size.
   To publish a file: put it in /public/docs/, set href to "/docs/<file>"
   and fill in `size` (e.g. "4.2 MB") — never guess a size.
   External pages use kind: "web".
   Deep links: /downloads#corporate | #governance | #reports select that tab;
   #governance also highlights the code of conduct (see HIGHLIGHT_ON_HASH).
   ========================================================================== */

export type DownloadKind = "pdf" | "zip" | "web";
export type DownloadCategoryId = "corporate" | "governance" | "reports";

export interface DownloadItem {
  id: string;
  title: string;
  /** {y} placeholder in the title, filled per language (BE for th, CE otherwise) */
  yearBE?: number;
  desc: string;
  href: string | null;
  kind: DownloadKind;
  /** Real file size, only once the file exists */
  size?: string;
  /** When the file was last uploaded in the back office (ISO date); absent for built-in files */
  updatedAt?: string;
}

export interface DownloadCategory {
  id: DownloadCategoryId;
  /** English eyebrow */
  eyebrow: string;
  title: string;
  items: DownloadItem[];
}

export const downloadCategories: DownloadCategory[] = [
  {
    id: "corporate",
    eyebrow: "CORPORATE & BRAND",
    title: "ข้อมูลองค์กรและแบรนด์",
    items: [
      {
        id: "company-profile",
        title: "Company Profile กลุ่มบริษัทเจริญสิน",
        desc: "ภาพรวมกลุ่มธุรกิจ ประวัติ วิสัยทัศน์ และบริษัทในเครือทั้ง 5 กลุ่มธุรกิจ",
        href: null,
        kind: "pdf",
      },
      {
        id: "pillars-brochure",
        title: "โบรชัวร์ 5 เสาหลักธุรกิจ",
        desc: "สรุปธุรกิจทั้ง 5 กลุ่ม ผลิตภัณฑ์ และบริษัทในเครือของกลุ่มบริษัทเจริญสิน",
        href: null,
        kind: "pdf",
      },
      {
        id: "ci-kit",
        title: "ชุดโลโก้และอัตลักษณ์องค์กร (CI)",
        desc: "ไฟล์โลโก้ สีประจำองค์กร และแนวทางการใช้งานสำหรับสื่อและพันธมิตร",
        href: null,
        kind: "zip",
      },
    ],
  },
  {
    id: "governance",
    eyebrow: "GOVERNANCE & ETHICS",
    title: "ธรรมาภิบาลและจรรยาบรรณ",
    items: [
      {
        id: "code-of-conduct",
        title: "จรรยาบรรณธุรกิจและคู่ค้า",
        desc: "หลักจรรยาบรรณที่ผู้บริหาร พนักงาน และคู่ค้าทุกคนยึดถือในการดำเนินธุรกิจ",
        href: "https://csgok.sfinsulations.com/codeofconduct/",
        kind: "web",
      },
      {
        id: "anti-corruption",
        title: "นโยบายต่อต้านคอร์รัปชัน",
        desc: "แนวปฏิบัติในการป้องกันและต่อต้านการทุจริตคอร์รัปชันทุกรูปแบบ",
        href: null,
        kind: "pdf",
      },
      {
        id: "supplier-guide",
        title: "คู่มือคู่ค้า",
        desc: "มาตรฐานและแนวทางการทำงานร่วมกันระหว่างกลุ่มบริษัทและคู่ค้า",
        href: null,
        kind: "pdf",
      },
      {
        id: "hr-policy",
        title: "นโยบายการบริหารงานบุคคล",
        desc: "หลักเกณฑ์การสรรหา พัฒนา และดูแลบุคลากรของกลุ่มบริษัท",
        href: "https://csgok.sfinsulations.com/compliant_hr_2026/",
        kind: "web",
      },
      {
        id: "ai-policy",
        title: "นโยบายการใช้ AI",
        desc: "แนวทางการใช้ปัญญาประดิษฐ์อย่างมีความรับผิดชอบภายในองค์กร",
        href: "https://csgok.sfinsulations.com/ai-policy2/",
        kind: "web",
      },
    ],
  },
  {
    id: "reports",
    eyebrow: "REPORTS & SUSTAINABILITY",
    title: "รายงานประจำปีและความยั่งยืน",
    items: [
      ...[2568, 2567, 2566].map((y) => ({
        id: `annual-${y}`,
        title: "รายงานประจำปี {y}",
        yearBE: y,
        desc: "ผลการดำเนินงาน ทิศทางธุรกิจ และกิจกรรมสำคัญของกลุ่มบริษัทประจำปี",
        href: null,
        kind: "pdf" as const,
      })),
      {
        id: "foundation-sustainability",
        title: "รายงานความยั่งยืน มูลนิธิวงษ์เจริญสิน",
        desc: "กิจกรรมเพื่อสังคม การศึกษา และสิ่งแวดล้อมของมูลนิธิวงษ์เจริญสิน",
        href: null,
        kind: "pdf",
      },
    ],
  },
];

/** Hash → document to highlight when the page opens on that tab */
export const HIGHLIGHT_ON_HASH: Partial<Record<DownloadCategoryId, string>> = {
  governance: "code-of-conduct",
};

export const downloadsContactHref = "/contact/";
