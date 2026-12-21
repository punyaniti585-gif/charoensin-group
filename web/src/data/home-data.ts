/**
 * Home page (sections after the Hero) — content.
 * Numbers and growth milestones are the figures already published on the
 * home page; the About introduction and the 4 core values (philosophy) are the
 * 2026-12 update. Headings and other copy follow V.1 (main).
 */

/* ---------- Section 2 — About (V.1 copy) + stats ---------- */
export const manifesto = {
  tag: "ABOUT CHAROENSIN GROUP",
  title: "เกี่ยวกับกลุ่มเจริญสิน",
  // Two-paragraph introduction (paragraph 1 = vision, 2 = story). Founded พ.ศ. 2475 (1932)
  vision:
    "กลุ่มบริษัทเจริญสิน เริ่มต้นดำเนินธุรกิจในประเทศไทยตั้งแต่ปี พ.ศ. 2475 จากธุรกิจครอบครัวที่ยึดมั่นในคุณธรรม ความซื่อสัตย์ และความเพียรพยายาม โดยเริ่มจากธุรกิจการค้าและอุตสาหกรรมฟอกหนัง ก่อนพัฒนาและขยายกิจการสู่ธุรกิจที่หลากหลาย ครอบคลุมอุตสาหกรรมการผลิต ธุรกิจสินค้าอุปโภค และธุรกิจอสังหาริมทรัพย์",
  story:
    "ด้วยประสบการณ์และความเชี่ยวชาญที่สั่งสมมาอย่างยาวนาน กลุ่มบริษัทมุ่งมั่นพัฒนาศักยภาพทางธุรกิจ นำเทคโนโลยีและนวัตกรรมมาประยุกต์ใช้ พร้อมสร้างความร่วมมือกับพันธมิตร เพื่อยกระดับผลิตภัณฑ์และบริการ สร้างคุณค่าให้แก่ลูกค้า คู่ค้า บุคลากร และสังคม ตลอดจนขับเคลื่อนองค์กรสู่การเติบโตอย่างมั่นคงและยั่งยืน",
  image: "/img/charoensin-group-entrance.webp",
  imageAlt: "อาคารสำนักงานใหญ่ กลุ่มบริษัทเจริญสิน",
  imageLabel: "อาคารสำนักงานใหญ่ กลุ่มบริษัทเจริญสิน",
  cta: { label: "รู้จักเรามากขึ้น", href: "/about" },
};

export interface HomeStat {
  label: string;
  value: number;
  decimals?: number;
  suffix?: string;
  unit: string;
  note: string;
}

export const homeStats: HomeStat[] = [
  { label: "ก่อตั้งมาแล้ว", value: 80, unit: "ปี", note: "รากฐานความมั่นคงกว่า 8 ทศวรรษ" },
  { label: "ลูกค้าของเรา", value: 16890, unit: "ราย", note: "ที่มอบความไว้วางใจในสินค้าและบริการ" },
  { label: "พนักงานของเรา", value: 1390, unit: "คน", note: "บุคลากรมืออาชีพที่ร่วมขับเคลื่อนองค์กร" },
  { label: "อัตราความพึงพอใจ", value: 95, decimals: 0, suffix: "%", unit: "ความพึงพอใจ", note: "มาตรฐานคุณภาพและความพึงพอใจสูงสุด" },
];

/** Section 2 showcase card — stats cycling over real photos (public/img) */
export const manifestoStats = [
  { value: "80", unit: "ปี", label: "ก่อตั้งมาแล้ว", note: "รากฐานความมั่นคงกว่า 8 ทศวรรษ", image: "/img/home/building-facade.webp", imageAlt: "อาคารสำนักงานใหญ่ กลุ่มบริษัทเจริญสิน", position: "center top", fit: "contain" as const },
  { value: "16,890", unit: "ราย", label: "ลูกค้าของเรา", note: "ที่มอบความไว้วางใจในสินค้าและบริการ", image: "/img/home/slide-customers.webp", imageAlt: "ลูกค้าของกลุ่มเจริญสินในหลายประเทศทั่วเอเชีย", position: "center top", fit: "contain" as const },
  { value: "1,390", unit: "คน", label: "พนักงานของเรา", note: "บุคลากรมืออาชีพที่ร่วมขับเคลื่อนองค์กร", image: "/img/home/slide-employees.webp", imageAlt: "ทีมพนักงานของกลุ่มเจริญสิน", position: "center top", fit: "contain" as const },
  { value: "95", unit: "%", label: "อัตราความพึงพอใจ", note: "มาตรฐานคุณภาพและความพึงพอใจสูงสุด", image: "/img/home/slide-satisfaction.webp", imageAlt: "ความพึงพอใจของลูกค้าต่อกลุ่มเจริญสิน 95%", position: "center top", fit: "contain" as const },
];

/* ---------- Section 3 — Global footprint + growth ---------- */
export const globalCopy = {
  eyebrow: "GLOBAL FOOTPRINT & ARCHITECTURAL NETWORK",
  title: "ฐานธุรกิจ CHAROENSIN GROUP",
  /** {n} = the number of countries on the map (src/i18n/home.ts counts them) */
  lead: "CSG ให้บริการลูกค้ากว่า 10 ล้านคน ใน {n} ประเทศทั่วโลก",
  sub: "เชื่อมโยงเครือข่ายคู่ค้า ผู้จัดจำหน่าย และฐานการผลิตข้ามทวีป สร้างเสถียรภาพและความเชื่อมั่นในระดับสากล",
  growthTitle: "ภาพรวมการเติบโตธุรกิจ ในเครือของเรา",
  growthSub: "การเติบโตอย่างมั่นคงและยั่งยืนต่อเนื่อง",
};

/** Growth milestones — bar = height relative to the tallest year */
export const growthMilestones = [
  { year: "2566", value: 5, tag: "FOUNDATION", bar: 0.35, desc: "รากฐานการเติบโตอย่างมีเสถียรภาพ และการปรับโครงสร้างเพื่อความยั่งยืน" },
  { year: "2567", value: 10, tag: "EXPANSION", bar: 0.65, desc: "การขยายตลาดเชิงรุกในระดับภูมิภาค และการพัฒนานวัตกรรมสีเขียว" },
  { year: "2568", value: 15, tag: "GLOBAL TARGET", bar: 1, desc: "เป้าหมายการเติบโตก้าวกระโดดสู่สากล พร้อมขับเคลื่อนเศรษฐกิจหมุนเวียน" },
];

/* ---------- Section 4 — Core values (was: Philosophy) ---------- */
export const philosophyCopy = {
  eyebrow: "CORE VALUES",
  title: "ค่านิยมองค์กร",
  lead: "หลักคิดและแนวทางปฏิบัติที่หล่อหลอมการทำงานร่วมกัน เพื่อส่งมอบคุณค่าที่ยั่งยืนให้ทุกภาคส่วน",
};

export const philosophies = [
  {
    number: "01",
    image: "/img/about/ethics.webp",
    imageAlt: "ความซื่อสัตย์และจริยธรรมองค์กร",
    imagePosition: "center",
    title: "ความรับผิดชอบต่อผลลัพธ์ของงาน",
    enTitle: "Accountability",
    desc: "เป็นเจ้าของงานและผลลัพธ์ที่ได้ ทำตามคำมั่นสัญญาอย่างครบถ้วนและโปร่งใส พร้อมรับผิดชอบในทุกการตัดสินใจ เพื่อสร้างความไว้วางใจที่ยั่งยืนต่อลูกค้า คู่ค้า และสังคม",
  },
  {
    number: "02",
    image: "/img/about/vision.webp",
    imageAlt: "ทีมงานและพันธมิตรร่วมสร้างคุณค่า",
    imagePosition: "center",
    title: "แนวคิดทุกฝ่ายได้ประโยชน์ร่วมกัน",
    enTitle: "Win-Win Mindset",
    desc: "สร้างคุณค่าร่วมกันในทุกความสัมพันธ์ ทั้งลูกค้า คู่ค้า บุคลากร และสังคม มุ่งความร่วมมือที่เป็นธรรมและเกื้อกูล เพื่อให้ทุกฝ่ายเติบโตไปด้วยกันอย่างมั่นคง",
  },
  {
    number: "03",
    image: "/img/businesses/other.webp",
    imageAlt: "เทคโนโลยีการผลิตและพลังงานสะอาด",
    imagePosition: "top",
    title: "การปรับปรุงอย่างต่อเนื่อง",
    enTitle: "Continuous Improvement",
    desc: "เรียนรู้ ทบทวน และพัฒนาวิธีการทำงานอยู่เสมอ นำเทคโนโลยีและนวัตกรรมมาประยุกต์ใช้ เพื่อยกระดับประสิทธิภาพและมาตรฐานการดำเนินงานอย่างไม่หยุดนิ่ง",
  },
  {
    number: "04",
    image: "/img/businesses/leather.webp",
    imageAlt: "การตรวจสอบคุณภาพในสายการผลิต",
    imagePosition: "center",
    title: "คุณภาพต้องมาก่อน",
    enTitle: "Quality First",
    desc: "ใส่ใจในทุกรายละเอียดและทุกขั้นตอนการทำงาน เพื่อส่งมอบสินค้าและบริการที่มีคุณภาพ ได้มาตรฐาน และปลอดภัย ให้ลูกค้าและผู้บริโภคไว้วางใจได้เสมอ",
  },
];

/* ---------- Section 5 — Ventures ---------- */
export const venturesCopy = {
  eyebrow: "FUTURE-DRIVING VENTURES",
  title: "ธุรกิจที่ขับเคลื่อนอนาคต",
  lead: "ร่วมสร้างคุณค่าในทุกมิติ ผ่านความเป็นเลิศของธุรกิจเรือธงและพันธมิตรเครือเจริญสิน",
};
