/**
 * Contact page data: the group's public contact channels and the 21 office /
 * plant locations shown in the "สถานที่ตั้ง" section.
 *
 * Source: the group's current contact page (WordPress,
 * /contact-us-2026-greenshift/) — names, addresses and phone numbers are
 * copied as published there. Addresses stay in Thai in every language (they
 * are postal addresses, not copy).
 *
 * `group` is a business-group id from businesses-data.ts, so the filter labels
 * come from the same place as the rest of the site. `companyId` links a
 * location to its company on /businesses when there is one.
 */

export type LocationGroup = "real-estate" | "leather-footwear" | "non-woven" | "chemical" | "other";

export interface CompanyLocation {
  id: string;
  /** null = the group office itself (listed under every filter = "all") */
  group: LocationGroup | null;
  nameTh: string;
  nameEn: string;
  address: string;
  phone: string;
  /** Free-text query sent to Google Maps (embed + "view map" link) */
  mapQuery: string;
  /** Company id in businesses-data.ts */
  companyId?: string;
}

export const LOCATION_GROUPS: { id: LocationGroup; label: string }[] = [
  { id: "real-estate", label: "ธุรกิจอสังหาริมทรัพย์" },
  { id: "leather-footwear", label: "ธุรกิจผลิตหนังและรองเท้า" },
  { id: "non-woven", label: "ธุรกิจสิ่งทอ" },
  { id: "chemical", label: "ธุรกิจเคมีภัณฑ์" },
  { id: "other", label: "ธุรกิจอื่นๆ" },
];

/** The group head office — one address for the contact card and the locations list */
export const HEAD_OFFICE_ADDRESS = "อาคารเจริญสิน 318/10-22 ซอยสุขุมวิท 22 แขวงคลองเตย เขตคลองเตย กรุงเทพฯ 10110";
const HEAD_OFFICE_MAP_QUERY = "กลุ่มบริษัทเจริญสิน อาคารเจริญสิน 318/10-22 ถนนสุขุมวิท 22 คลองเตย กรุงเทพ 10110";

export const companyLocations: CompanyLocation[] = [
  {
    id: "csg-main",
    group: null,
    nameTh: "Charoensin Group",
    nameEn: "Charoensin Group",
    address: HEAD_OFFICE_ADDRESS,
    phone: "02 259 0320",
    mapQuery: "กลุ่มบริษัทเจริญสิน อาคารเจริญสิน 318/10-22 ถนนสุขุมวิท 22 คลองเตย กรุงเทพ 10110",
  },
  {
    id: "marni-pattaya",
    group: "real-estate",
    nameTh: "โรงแรม มาร์นี่ พัทยา",
    nameEn: "Marni Pattaya",
    address: "378/39 หมู่ 12 เกษตรสิน ซอย 2 ตำบลหนองปรือ อำเภอบางละมุง ชลบุรี 20150",
    phone: "033 135 078",
    mapQuery: "Marni Pattaya, 378/39 Kasetsin 2 Alley, Pattaya City, Chon Buri 20150",
    companyId: "marni",
  },
  {
    id: "charoensin-asset",
    group: "real-estate",
    nameTh: "บริษัท เจริญสิน แอสเสท จำกัด",
    nameEn: "Charoensin Asset Co., Ltd.",
    address: "133/21-37 ม.7 ถ.สุขุมวิท ต.บางปูใหม่ อ.เมือง จ.สมุทรปราการ 10280",
    phone: "02 709 1100",
    mapQuery: "บริษัท เจริญสิน แอสเสท จำกัด 133/21-37 ม.7 ถนนสุขุมวิท บางปูใหม่ เมือง สมุทรปราการ 10280",
    companyId: "csa",
  },
  {
    id: "cpl-bangpu",
    group: "leather-footwear",
    nameTh: "ผลิตหนังแท้ บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน)",
    nameEn: "CPL Group Public Co., Ltd. — Genuine Leather",
    address: "700 หมู่ 6 ถ.สุขุมวิท ต.บางปูใหม่ อ.เมือง จ.สมุทรปราการ 10280",
    phone: "02 709 5633",
    mapQuery: "บริษัท ซีพีแอล กรุ๊ป จำกัด มหาชน 700 หมู่ 6 ถนนสุขุมวิท บางปูใหม่ เมือง สมุทรปราการ 10280",
    companyId: "cpl",
  },
  {
    id: "cpl-sukhumvit22",
    group: "leather-footwear",
    nameTh: "อุปกรณ์เซฟตี้ บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน)",
    nameEn: "CPL Group Public Co., Ltd. — Safety Products",
    address: "อาคารเจริญสิน 318/10-22 ถ.สุขุมวิท 22 แขวง/เขตคลองเตย กรุงเทพ 10110",
    phone: "02 259 0320",
    mapQuery: "บริษัท ซีพีแอล กรุ๊ป จำกัด มหาชน อาคารเจริญสิน 318/10-22 ถนนสุขุมวิท 22 คลองเตย กรุงเทพ 10110",
    companyId: "pangolin",
  },
  {
    id: "manwood",
    group: "leather-footwear",
    nameTh: "บริษัท แมนวูด อินเตอร์เทรด จำกัด",
    nameEn: "Manwood Intertrade Co., Ltd.",
    address: "78 หมู่ 14 ซ.หมู่บ้านวินด์มิลล์ ถ.บางนา–ตราด ต.บางพลีใหญ่ อ.บางพลี จ.สมุทรปราการ 10540",
    phone: "02 750 3023",
    mapQuery: "บริษัท แมนวูด อินเตอร์เทรด จำกัด 78 หมู่ 14 หมู่บ้านวินด์มิลล์ บางนา-ตราด บางพลีใหญ่ บางพลี สมุทรปราการ 10540",
    companyId: "manwood",
  },
  {
    id: "ttn-nonwoven",
    group: "non-woven",
    nameTh: "บริษัท ทีทีเอ็น นันวูเว่น โซลูชั่น จำกัด",
    nameEn: "TTN Nonwoven Solution Co., Ltd.",
    address: "316/41-48 สุขุมวิท 22 (สายน้ำทิพย์) ถนนสุขุมวิท แขวง/เขตคลองเตย กรุงเทพฯ 10110",
    phone: "02 260 8700",
    mapQuery: "บริษัท ทีทีเอ็น นันวูเว่น โซลูชั่น จำกัด 316/41-48 สุขุมวิท 22 คลองเตย กรุงเทพ 10110",
    companyId: "ttn",
  },
  {
    id: "songmao",
    group: "non-woven",
    nameTh: "บริษัท ซงเม่า นันวูเว่น จำกัด",
    nameEn: "Song Mao Nonwoven Co., Ltd.",
    address: "199/6 หมู่ 3 ถ.พานทอง–บ้านบึง ต.บ้านบึง อ.บ้านบึง จ.ชลบุรี 20170",
    phone: "038 443 937",
    mapQuery: "บริษัท ซงเม่า นันวูเว่น จำกัด 199/6 หมู่ 3 ถนนพานทอง-บ้านบึง บ้านบึง ชลบุรี 20170",
    companyId: "smn",
  },
  {
    id: "ft-nonwoven",
    group: "non-woven",
    nameTh: "บริษัท เอฟแอนด์ที นันวูเว่น โซลูชั่น จำกัด",
    nameEn: "F&T Nonwoven Solution Co., Ltd.",
    address: "168/88 ม.3 ถ.พานทอง-บ้านบึง ต.บ้านบึง อ.บ้านบึง จ.ชลบุรี 20170",
    phone: "090 980 8388",
    mapQuery: "บริษัท เอฟแอนด์ที นันวูเว่น โซลูชั่น จำกัด 168/88 หมู่ 3 ถนนพานทอง-บ้านบึง บ้านบึง ชลบุรี 20170",
    companyId: "ft",
  },
  {
    id: "hrt-nonwoven",
    group: "non-woven",
    nameTh: "บริษัท เอชอาร์ที นันวูเว่น จำกัด",
    nameEn: "HRT Nonwoven Co., Ltd.",
    address: "199/28 หมู่ที่ 3 ถนนพานทอง-บ้านบึง ตำบลบ้านบึง อำเภอบ้านบึง จ.ชลบุรี 20170",
    phone: "038 443 186",
    mapQuery: "บริษัท เอชอาร์ที นันวูเว่น จำกัด 199/28 หมู่ 3 ถนนพานทอง-บ้านบึง บ้านบึง ชลบุรี 20170",
    companyId: "hrt",
  },
  {
    id: "cs-rubber",
    group: "non-woven",
    nameTh: "บริษัท ซี เอส รับเบอร์ อินดัสทรี่ จำกัด",
    nameEn: "CS Rubber Industry Co., Ltd.",
    address: "199/20 หมู่ 3 ถนนพานทอง-บ้านบึง ตำบลบ้านบึง อำเภอบ้านบึง ชลบุรี 20170",
    phone: "038 443 986",
    mapQuery: "บริษัท ซี เอส รับเบอร์ อินดัสทรี่ จำกัด 199/20 หมู่ 3 ถนนพานทอง-บ้านบึง บ้านบึง ชลบุรี 20170",
    companyId: "csr",
  },
  {
    id: "adb",
    group: "chemical",
    nameTh: "บริษัท แอ็พพลาย ดีบี จำกัด (มหาชน)",
    nameEn: "Applied DB Public Co., Ltd. (ADB)",
    address: "252 หมู่ 4 นิคมอุตสาหกรรมบางปู ซ.3C ถ.สุขุมวิท ต.แพรกษา อ.เมือง จ.สมุทรปราการ 10280",
    phone: "02 709 4040",
    mapQuery: "บริษัท แอ็พพลาย ดีบี จำกัด มหาชน 252 หมู่ 4 นิคมอุตสาหกรรมบางปู ซอย 3C ถนนสุขุมวิท แพรกษา สมุทรปราการ 10280",
    companyId: "adb",
  },
  {
    id: "eagle-chemical",
    group: "chemical",
    nameTh: "บริษัท อีเกิ้ล เคมีคอล อินดัสตรี จำกัด",
    nameEn: "Eagle Chemical Industry Co., Ltd.",
    address: "888/38 หมู่ที่ 7 ถนนสุขุมวิท ตำบลบางปูใหม่ อำเภอเมืองสมุทรปราการ จ.สมุทรปราการ 10280",
    phone: "02 323 0700",
    mapQuery: "บริษัท อีเกิ้ล เคมีคอล อินดัสตรี จำกัด 888/38 หมู่ 7 ถนนสุขุมวิท บางปูใหม่ เมืองสมุทรปราการ 10280",
    companyId: "eagle",
  },
  {
    id: "cs-unitel",
    group: "chemical",
    nameTh: "บริษัท ซีเอส ยูนิเทล เทคโนโลยี จำกัด",
    nameEn: "CS Unitel Technology Co., Ltd.",
    address: "199/20 หมู่ 3 ถนนพานทอง-บ้านบึง ตำบลบ้านบึง อำเภอบ้านบึง ชลบุรี 20170",
    phone: "038 444 316",
    mapQuery: "บริษัท ซีเอส ยูนิเทล เทคโนโลยี จำกัด 199/20 หมู่ 3 ถนนพานทอง-บ้านบึง บ้านบึง ชลบุรี 20170",
    companyId: "unitel",
  },
  {
    id: "cs-mitsufuku",
    group: "chemical",
    nameTh: "บริษัท ซี เอส มิตซูฟุกุ อิลาสโตเมอร์ จำกัด",
    nameEn: "CS Mitsufuku Elastomer Co., Ltd.",
    address: "199/15 ม.3 ถ.พานทอง-บ้านบึง ต.บ้านบึง อ.บ้านบึง จ.ชลบุรี 20170",
    phone: "038 199 467",
    mapQuery: "บริษัท ซี เอส มิตซูฟุกุ อิลาสโตเมอร์ จำกัด 199/15 หมู่ 3 ถนนพานทอง-บ้านบึง บ้านบึง ชลบุรี 20170",
    companyId: "mitsufuku",
  },
  {
    id: "csj-rubber-sheet",
    group: "chemical",
    nameTh: "บริษัท ซีเอสเจ รับเบอร์ชีท จำกัด",
    nameEn: "CSJ Rubber Sheet Co., Ltd.",
    address: "199/22 หมู่ 3 ถนนพานทอง-บ้านบึง ตำบลบ้านบึง อำเภอบ้านบึง ชลบุรี 20170",
    phone: "038 197 513",
    mapQuery: "บริษัท ซีเอสเจ รับเบอร์ชีท จำกัด 199/22 หมู่ 3 ถนนพานทอง-บ้านบึง บ้านบึง ชลบุรี 20170",
    companyId: "csj",
  },
  {
    id: "thai-wiring",
    group: "other",
    nameTh: "บริษัท ไทย ไวร์ริ่ง ซิสเต็ม จำกัด",
    nameEn: "Thai Wiring System Co., Ltd.",
    address: "318/10-22 สุขุมวิท 22 (สายน้ำทิพย์) ถนนสุขุมวิท แขวง/เขตคลองเตย กรุงเทพมหานคร 10110",
    phone: "098 326 9695",
    mapQuery: "บริษัท ไทย ไวร์ริ่ง ซิสเต็ม จำกัด 318/10-22 สุขุมวิท 22 คลองเตย กรุงเทพมหานคร 10110",
    companyId: "tws",
  },
  {
    id: "charoensin-capital",
    group: "other",
    nameTh: "บริษัท เจริญสิน แคปปิตอล จำกัด",
    nameEn: "Charoensin Capital Co., Ltd.",
    address: "318/10-22 สุขุมวิท 22 (สายน้ำทิพย์) ถนนสุขุมวิท แขวง/เขตคลองเตย กรุงเทพมหานคร 10110",
    phone: "02 120 6624",
    mapQuery: "บริษัท เจริญสิน แคปปิตอล จำกัด 318/10-22 สุขุมวิท 22 คลองเตย กรุงเทพมหานคร 10110",
    companyId: "ccap",
  },
  {
    id: "cattree-farm",
    group: "other",
    nameTh: "Cattree Farm & Cafe",
    nameEn: "Cattree Farm & Cafe",
    address: "สวนเกษตรปลอดภัยและคาเฟ่ ต.กรอกสมบูรณ์ อ.ศรีมหาโพธิ์ จ.ปราจีนบุรี",
    phone: "092 696 6296",
    mapQuery: "Cattree Farm & Cafe กรอกสมบูรณ์ ศรีมหาโพธิ์ ปราจีนบุรี",
    companyId: "caltree",
  },
  {
    id: "chubs-rice-first",
    group: "leather-footwear",
    nameTh: "Chub's (ชับส์) Rice First",
    nameEn: "Chub's Rice First",
    address: "B1-5, 987 ถ.สุขุมวิท ตำบลบางปูใหม่ อำเภอเมืองสมุทรปราการ สมุทรปราการ 10280",
    phone: "082 684 7189",
    mapQuery: "Chub's Rice First B1-5 987 ถนนสุขุมวิท บางปูใหม่ เมืองสมุทรปราการ 10280",
    companyId: "premium",
  },
  {
    id: "smart-sense",
    group: "other",
    nameTh: "บริษัท สมาร์ท เซนส์ อินดัสเตรียล ดีไซน์ จำกัด",
    nameEn: "Smart Sense Industrial Design Co., Ltd.",
    address: "318/10-22 สุขุมวิท 22 (สายน้ำทิพย์) ถนนสุขุมวิท แขวง/เขตคลองเตย กรุงเทพมหานคร 10110",
    phone: "02 259 0320",
    mapQuery: "บริษัท สมาร์ท เซนส์ อินดัสเตรียล ดีไซน์ จำกัด 318/10-22 สุขุมวิท 22 คลองเตย กรุงเทพมหานคร 10110",
    companyId: "smartsense",
  },
];

/** Google Maps embed (no API key) and the public "view map" link */
export const mapEmbedUrl = (query: string) => `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
export const mapLinkUrl = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

/** "02 259 0320" → "tel:022590320" */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/* ---------------------------------------------------------------------------
   Public contact channels.
   Only the shared mailboxes for external people are published here — never
   put a personal staff mailbox on the site (the whistleblowing owner below is
   the one exception, by request).
   The head office address is HEAD_OFFICE_ADDRESS above (Sukhumvit 22), the
   same one as the group entry in the locations list.
   --------------------------------------------------------------------------- */
export const contactChannels = {
  phone: "02 205 7000",
  hours: "จันทร์ – ศุกร์ 8:30 – 17:30 น.",
  email: "contact@charoensingroup.com",
  line: "@cgroup",
  lineUrl: "https://line.me/R/ti/p/%40cgroup",
  headOffice: {
    address: HEAD_OFFICE_ADDRESS,
    mapQuery: HEAD_OFFICE_MAP_QUERY,
  },
} as const;

export const whistleblowingOwner = {
  name: "คุณกวีวรรณ",
  emails: ["abuse@charoensingroup.com", "kaweewan.su@charoensingroup.com"],
} as const;
