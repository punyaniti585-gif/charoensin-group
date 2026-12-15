"use client";

import { useCallback } from "react";
import { navigationMenu } from "@/data/asset-map";
import { useMenuT as useDictMenuT } from "@/i18n";
import { useSiteContent } from "@/lib/site-content";

/* ==========================================================================
   Labels of the main menu and of the footer link columns, edited in
   /admin/site-content (tab "ข้อมูลติดต่อและส่วนกลาง").
   --------------------------------------------------------------------------
   Only the WORDS are editable: where each item links to, and which items
   exist, stay in the code (navigationMenu / FOOTER_SECTIONS). Stored as
   site_contents rows of page 'global' (keys 'menu.*' and 'footer.col.*').
   A label that appears more than once in the menu (e.g. "ประกาศบริษัท") is
   one field, so the same words stay the same everywhere.
   ========================================================================== */

export type MenuLabel = { key: string; label: string; where: string };

function collect(): MenuLabel[] {
  const out: MenuLabel[] = [];
  const seen = new Set<string>();
  const add = (key: string, label: string, where: string) => {
    if (seen.has(label)) return;
    seen.add(label);
    out.push({ key, label, where });
  };
  for (const item of navigationMenu) {
    add(`menu.${item.id}`, item.label, "เมนูหลัก");
    ("children" in item ? item.children ?? [] : []).forEach((c, i) => add(`menu.${item.id}.${i + 1}`, c.label, `เมนูย่อยของ “${item.label}”`));
    ("governanceCategories" in item ? item.governanceCategories ?? [] : []).forEach((g, gi) => {
      add(`menu.${item.id}.g${gi + 1}`, g.title, `หัวข้อกลุ่มใน “${item.label}”`);
      g.items.forEach((s, si) => add(`menu.${item.id}.g${gi + 1}.${si + 1}`, s.label, `รายการใน “${g.title}”`));
    });
  }
  add("menu.downloads", "ดาวน์โหลดเอกสาร", "ปุ่มบนแถบด้านบน");
  add("menu.track", "ติดตามสถานะ", "ปุ่มบนแถบด้านบน");
  return out;
}

/** Every editable menu label, in menu order (built-in Thai label → storage key) */
export const MENU_LABELS: MenuLabel[] = collect();
const KEY_OF = new Map(MENU_LABELS.map((m) => [m.label, m.key]));

/** Menu translator that prefers the words saved in the back office (th / en), else the built-in dictionary */
export function useMenuT() {
  const dict = useDictMenuT();
  const site = useSiteContent();
  return useCallback(
    (label: string) => {
      const key = KEY_OF.get(label);
      return (key && site.text("global", key)) || dict(label);
    },
    [dict, site],
  );
}

/* ---------------- Footer link columns ---------------- */

export const FOOTER_FACEBOOK_LINK = "Facebook: Charoensin Group";

export const FOOTER_SECTIONS = [
  {
    title: "ธุรกิจของเรา",
    links: [
      { label: "ภาพรวมธุรกิจทั้งหมด", href: "/businesses", isExternal: false },
      { label: "ธุรกิจอสังหาริมทรัพย์", href: "/businesses#real-estate", isExternal: false },
      { label: "ธุรกิจผลิตหนังและรองเท้า", href: "/businesses#leather-footwear", isExternal: false },
      { label: "ธุรกิจสิ่งทอ", href: "/businesses#non-woven", isExternal: false },
      { label: "ธุรกิจเคมีภัณฑ์", href: "/businesses#chemical", isExternal: false },
      { label: "ธุรกิจอื่นๆ ในเครือ", href: "/businesses#other", isExternal: false },
    ],
  },
  {
    title: "ประวัติของเรา",
    links: [
      { label: "ประวัติความเป็นมา 80+ ปี", href: "/about#history", isExternal: false },
      { label: "วิสัยทัศน์และพันธกิจ", href: "/about#vision", isExternal: false },
      { label: "ค่านิยมและปรัชญาองค์กร", href: "/about#values", isExternal: false },
      { label: "คณะผู้บริหารและผู้นำของเรา", href: "/about#leadership", isExternal: false },
      { label: "ดาวน์โหลดเอกสาร", href: "/downloads", isExternal: false },
      { label: "มูลนิธิวงษ์เจริญสิน", href: "/foundation/", isExternal: false },
    ],
  },
  {
    title: "ติดต่อเรา & ร่วมงาน",
    links: [
      { label: "ติดต่อกลุ่มบริษัทเจริญสิน", href: "/contact/", isExternal: false },
      { label: "ร่วมงานกับเรา (Careers)", href: "/careers/", isExternal: false },
      { label: "นโยบายการบริหารงานบุคคล", href: "/careers/#policy", isExternal: false },
      { label: "จรรยาบรรณธุรกิจและคู่ค้า", href: "https://csgok.sfinsulations.com/codeofconduct/", isExternal: true },
      { label: "แจ้งเรื่องร้องเรียน / ธรรมาภิบาล", href: "/whistleblowing/", isExternal: false },
      // Appended last so the saved footer.col.3.link.N labels keep their numbers
      { label: "ติดตามสถานะ", href: "/track/", isExternal: false },
    ],
  },
  {
    title: "ติดตามเรา & นโยบาย",
    links: [
      { label: "ข่าวสารและกิจกรรม", href: "/news/", isExternal: false },
      { label: FOOTER_FACEBOOK_LINK, href: "https://www.facebook.com/CharoensinGroup/", isExternal: true },
      // No PDPA page yet — lands on the governance documents tab.
      { label: "นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)", href: "/downloads/#governance", isExternal: false },
      { label: "นโยบายการใช้ AI", href: "https://csgok.sfinsulations.com/ai-policy2/", isExternal: true },
      // TODO: "เงื่อนไขการใช้งานเว็บไซต์" has no page or document yet — add the link back when it exists.
    ],
  },
];

export const footerKey = {
  title: (col: number) => `footer.col.${col + 1}.title`,
  link: (col: number, n: number) => `footer.col.${col + 1}.link.${n + 1}`,
};
