import type { LanguageCode } from "@/data/languages";

/* Navbar "บริษัทในเครือ ▾" dropdown — the 13 affiliate company names
   (same table as feat/03-businesses i18n/businesses.ts). Brand rule:
   zh uses 陳振誠, never "Charoensin". */
type Lang = Exclude<LanguageCode, "th">;
/* Affiliate dropdown ("บริษัทในเครือ ▾"): registered English names; zh / ja
   keep English except the Charoensin-named companies (陳振誠 / チャルンシン) */
const reg = (en: string): [string, string, string, string] => [en, en, en, en];
const affiliateNames: Record<string, [string, string, string, string]> = {
  "ภาพรวมกลุ่มธุรกิจ": ["Business group overview", "业务板块概览", "業務板塊概覽", "事業分野の概要"],
  "บมจ. ซีพีแอล กรุ๊ป": reg("CPL Group PCL"),
  "บจก. เจริญสิน แอสเสท": ["Charoensin Asset Co., Ltd.", "陳振誠资产有限公司", "陳振誠資產有限公司", "チャルンシン・アセット株式会社"],
  "บมจ. แอ็พพลาย ดีบี": reg("Applied DB PCL"),
  "บจก. ทีทีเอ็น นันวูเว่น โซลูชั่น": reg("TTN Nonwoven Solution Co., Ltd."),
  "บจก. ซงเม่า นันวูเว่น": reg("Song Mao Nonwoven Co., Ltd."),
  "บจก. อีเกิ้ล เคมีคอล อินดัสตรี": reg("Eagle Chemical Industry Co., Ltd."),
  "บจก. ซีเอส รับเบอร์ อินดัสตรี": reg("CS Rubber Industry Co., Ltd."),
  "บจก. ซีเอส ยูนิเทล เทคโนโลยี": reg("CS Unitel Technology Co., Ltd."),
  "บจก. ซีเอส มิตซูฟูกุ อีลาสโตเมอร์": reg("CS Mitsufuku Elastomer Co., Ltd."),
  "บจก. ซีเอสเจ รับเบอร์ชีท": reg("CSJ Rubber Sheet Co., Ltd."),
  "บจก. แมนวูด อินเตอร์เทรด": reg("Manwood Intertrade Co., Ltd."),
  "บจก. ไทย ไวร์ริ่ง ซิสเต็ม": reg("Thai Wiring System Co., Ltd."),
  "บจก. เจริญสิน แคปปิตอล": ["Charoensin Capital Co., Ltd.", "陳振誠资本有限公司", "陳振誠資本有限公司", "チャルンシン・キャピタル株式会社"],
};

/* Mega-menu pillar descriptions (asset-map businessCategories) */
const pillarDescriptions: Record<string, [string, string, string, string]> = {
  "การพัฒนาโครงการที่อยู่อาศัย ชุมชนน่าอยู่ และพื้นที่เชิงพาณิชย์": ["Residential developments, liveable communities and commercial space", "住宅项目开发、宜居社区与商业空间", "住宅項目開發、宜居社區與商業空間", "住宅開発・住みよいコミュニティ・商業スペース"],
  "ผู้ผลิตหนังฟอกและอุปกรณ์ความปลอดภัยมาตรฐานสากล": ["Tanned leather and safety equipment to international standards", "符合国际标准的鞣制皮革与安全防护用品", "符合國際標準的鞣製皮革與安全防護用品", "国際基準のなめし革と安全用品の製造"],
  "นวัตกรรมเส้นใยและแผ่นสิ่งทอไม่ถักทอสำหรับอุตสาหกรรม": ["Innovative fibres and nonwoven fabrics for industry", "面向工业的创新纤维与无纺布", "面向工業的創新纖維與不織布", "産業向けの革新的な繊維と不織布"],
  "ผลิตภัณฑ์กาว ยาแนว กาวอุตสาหกรรม และยางสังเคราะห์": ["Adhesives, sealants, industrial glues and synthetic rubber", "胶粘剂、填缝剂、工业胶与合成橡胶", "膠黏劑、填縫劑、工業膠與合成橡膠", "接着剤・シーリング材・工業用接着剤・合成ゴム"],
  "สินเชื่อ ลวดสลิง เกษตรกรรม อาหาร และการรักษาความปลอดภัย": ["Lending, wire rope, agriculture, food and security services", "信贷、钢丝绳、农业、食品与安保服务", "信貸、鋼絲繩、農業、食品與保全服務", "融資・ワイヤーロープ・農業・食品・警備サービス"],
};

const LANGS: Lang[] = ["en", "zh-CN", "zh-TW", "ja"];
export const affiliatePhrases = Object.fromEntries(
  LANGS.map((l, i) => [l, Object.fromEntries(Object.entries({ ...affiliateNames, ...pillarDescriptions }).map(([k, v]) => [k, v[i]]))]),
) as Record<Lang, Record<string, string>>;
