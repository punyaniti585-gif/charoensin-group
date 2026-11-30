/* ==========================================================================
   /downloads — documents published by Charoensin Group
   --------------------------------------------------------------------------
   Thai text is the phrase-table key (see src/i18n/phrases-about.ts).
   `href: null` = file not supplied yet → the card shows "เร็วๆ นี้".
   To publish a PDF: put it in /public/docs/ and set href to "/docs/<file>.pdf"
   (kind: "pdf"). External pages use kind: "web".
   ========================================================================== */

export type DownloadKind = "pdf" | "web";

export interface DownloadItem {
  id: string;
  title: string;
  /** {y} placeholder in the title, filled per language (BE for th, CE otherwise) */
  yearBE?: number;
  desc: string;
  href: string | null;
  kind: DownloadKind;
}

export interface DownloadCategory {
  id: string;
  number: string;
  title: string;
  items: DownloadItem[];
}

export const downloadCategories: DownloadCategory[] = [
  {
    id: "profile",
    number: "01",
    title: "ข้อมูลองค์กร",
    items: [
      {
        id: "company-profile",
        title: "Company Profile กลุ่มบริษัทเจริญสิน",
        desc: "ภาพรวมกลุ่มธุรกิจ ประวัติ วิสัยทัศน์ และบริษัทในเครือทั้ง 5 กลุ่มธุรกิจ",
        href: null,
        kind: "pdf",
      },
    ],
  },
  {
    id: "annual-reports",
    number: "02",
    title: "รายงานประจำปี",
    items: [2568, 2567, 2566].map((y) => ({
      id: `annual-${y}`,
      title: "รายงานประจำปี {y}",
      yearBE: y,
      desc: "ผลการดำเนินงาน ทิศทางธุรกิจ และกิจกรรมสำคัญของกลุ่มบริษัทประจำปี",
      href: null,
      kind: "pdf" as const,
    })),
  },
  {
    id: "policies",
    number: "03",
    title: "นโยบายและเอกสารกำกับดูแล",
    items: [
      {
        id: "code-of-conduct",
        title: "จรรยาบรรณธุรกิจและคู่ค้า",
        desc: "หลักจรรยาบรรณที่ผู้บริหาร พนักงาน และคู่ค้าทุกคนยึดถือในการดำเนินธุรกิจ",
        href: "https://csgok.sfinsulations.com/codeofconduct/",
        kind: "web",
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
];

export const downloadsContactHref = "https://csgok.sfinsulations.com/contact-us-2026-greenshift/";
