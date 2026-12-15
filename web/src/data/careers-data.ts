/**
 * Careers data.
 *
 * Positions: the only source is the Supabase table `job_positions`
 * (supabase/migrations/003_careers.sql), managed by HR in /admin. Nothing is
 * built in: until the table answers, or while it has no published row, the
 * page shows its "no open positions" state.
 *
 * Page copy (values, benefits, journey, FAQ) follows the mycareer2026 draft.
 * Texts the draft marks "รอ HR ยืนยัน" carry a default here and can be
 * overridden from `site_contents` (page = 'careers') — see CONTENT_DEFAULTS.
 *
 * All strings are Thai source text; components translate with t().
 */

export type CompanyKey = "csh" | "cpl" | "ttn" | "sms" | "tws" | "other";

export interface JobPosition {
  slug: string;
  title: string;
  companyKey: CompanyKey;
  companyName: string;
  urgent: boolean;
  employmentType: string | null;
  experience: string | null;
  education: string | null;
  salary: string | null;
  location: string | null;
  workHours: string | null;
  mapQuery: string | null;
  responsibilities: string[];
  qualifications: string[];
  about: string | null;
  /** Number of openings; null = not stated */
  headcount: number | null;
  /** ISO date */
  postedAt: string | null;
}

export const COMPANY_FILTERS: { key: "all" | CompanyKey; label: string }[] = [
  { key: "all", label: "ทั้งหมด" },
  { key: "csh", label: "เจริญสิน โฮลดิ้ง" },
  { key: "cpl", label: "ซีพีแอล กรุ๊ป" },
  { key: "ttn", label: "ทีทีเอ็น นันวูเว่น" },
  { key: "sms", label: "SMS" },
  { key: "tws", label: "ไทย ไวร์ริ่ง ซิสเต็ม" },
];

/* ---------------- Page copy ---------------- */

/** HR policy pillars (mycareer2026 "Why Charoensin") */
export const POLICY_PILLARS = [
  { en: "Built on Trust", body: "ซื่อสัตย์ รับผิดชอบ และรักษาคำมั่นสัญญา" },
  { en: "Deliver Excellence", body: "มุ่งมั่นในคุณภาพของทุกสิ่งที่เราทำ" },
  { en: "Grow Together", body: "สร้างคุณค่าผ่านความร่วมมือที่แข็งแกร่ง" },
] as const;

export const POLICY_INTRO =
  "กลุ่มบริษัทเจริญสินเป็นผู้นำธุรกิจหลากหลายแขนง อาทิ เครื่องหนัง เคมีภัณฑ์ พลาสติก รองเท้านิรภัย อสังหาริมทรัพย์ และผ้านันวูเว่น ที่มุ่งมั่นสร้างสรรค์คุณค่าให้กับประเทศไทยมายาวนานกว่า 7 ทศวรรษ ผู้บริหารและพนักงานของเรายึดหลักปรัชญาการทำงาน คือ ซื่อสัตย์ อดทน อ่อนน้อมถ่อมตน และสามัคคี พร้อมนำธรรมาภิบาลมาปฏิบัติใช้ในองค์กร";

/** Development & training programmes */
export const TRAINING_PROGRAMS = [
  { title: "ปฐมนิเทศพนักงานใหม่", body: "รู้จักองค์กร ค่านิยม และความปลอดภัยในการทำงานตั้งแต่วันแรก" },
  { title: "อบรมทักษะวิชาชีพ", body: "หลักสูตรภายในและภายนอกตามสายงานและมาตรฐานคุณภาพ" },
  { title: "สัมมนาและพัฒนาผู้นำ", body: "เตรียมความพร้อมสู่บทบาทหัวหน้างานและผู้บริหาร" },
] as const;

/** The 13 benefits confirmed by HR; `icon` is a lucide-react name resolved in the component */
export const BENEFITS = [
  { label: "กองทุนสำรองเลี้ยงชีพ", icon: "PiggyBank" },
  { label: "การฝึกอบรมและพัฒนาพนักงาน", icon: "GraduationCap" },
  { label: "ทำงานสัปดาห์ละ 5 วัน", icon: "CalendarDays" },
  { label: "ค่ารักษาพยาบาล", icon: "HeartPulse" },
  { label: "ประกันสังคม", icon: "ShieldCheck" },
  { label: "ประกันอุบัติเหตุ", icon: "Umbrella" },
  { label: "เครื่องแบบพนักงาน", icon: "Shirt" },
  { label: "ของแจกตามเทศกาลต่างๆ", icon: "Gift" },
  { label: "ค่าน้ำมันรถ, ค่าเดินทาง", icon: "Fuel" },
  { label: "ค่าเสื่อมยานพาหนะ", icon: "Car" },
  { label: "ลาบวช", icon: "Flower2" },
  { label: "เงินช่วยเหลือฌาปนกิจ", icon: "HandHeart" },
  { label: "เงินช่วยเหลืออื่นๆ", icon: "HandCoins" },
] as const;

/** The four shared values, verbatim from the mycareer2026 draft */
export const CORE_VALUES = [
  {
    en: "Accountability",
    title: "ความรับผิดชอบต่อผลลัพธ์ของงาน",
    body: "องค์กรยึดมั่นในความรับผิดชอบต่อหน้าที่และผลลัพธ์ของงานที่ได้รับมอบหมาย พนักงานต้องสามารถอธิบายการตัดสินใจ การดำเนินงาน และผลที่เกิดขึ้นได้อย่างโปร่งใส กล้ายอมรับความรับผิดชอบทั้งในความสำเร็จและข้อผิดพลาด โดยไม่หลีกเลี่ยงหรือโยนความผิดให้ผู้อื่น ผู้บริหารต้องมีความรับผิดชอบโดยตรงต่อผลงานของทีม สร้างวัฒนธรรมที่ส่งเสริมความซื่อสัตย์ ความตรงไปตรงมา และความเป็นเจ้าของในงาน เพื่อให้การทำงานขององค์กรเกิดความน่าเชื่อถือและยั่งยืน",
  },
  {
    en: "Win-Win Mindset",
    title: "แนวคิดที่ทุกฝ่ายได้ประโยชน์",
    body: "องค์กรส่งเสริมวิธีคิดและการตัดสินใจที่คำนึงถึงประโยชน์ของทุกฝ่ายที่เกี่ยวข้อง ไม่มองความสำเร็จในลักษณะที่ฝ่ายหนึ่งได้ประโยชน์โดยอีกฝ่ายต้องสูญเสีย แต่มุ่งสร้างทางออกที่ทุกฝ่ายสามารถเติบโตและก้าวไปข้างหน้าร่วมกันในระยะยาว วัฒนธรรมการทำงานภายใต้แนวคิดนี้ช่วยเสริมสร้างความร่วมมือ ความไว้วางใจ และความสัมพันธ์ที่มั่นคงกับพนักงาน คู่ค้า และผู้มีส่วนได้ส่วนเสียทั้งหมด",
  },
  {
    en: "Continuous Improvement",
    title: "การปรับปรุงและพัฒนาอย่างต่อเนื่อง",
    body: "องค์กรเชื่อมั่นว่าความเป็นเลิศไม่ได้เกิดจากการเปลี่ยนแปลงครั้งใหญ่เพียงครั้งเดียว แต่เกิดจากการพัฒนาเล็กๆ อย่างสม่ำเสมอและไม่หยุดยั้ง เพื่อยกระดับคุณภาพ ประสิทธิภาพ กระบวนการทำงาน และผลลัพธ์ทางธุรกิจให้ดีขึ้นอย่างต่อเนื่อง องค์กรสนับสนุนให้พนักงานทุกคนมีส่วนร่วมในการเสนอแนวคิด เรียนรู้จากประสบการณ์ และร่วมกันขับเคลื่อนการพัฒนา เพื่อสร้างความสามารถในการแข่งขันอย่างยั่งยืน",
  },
  {
    en: "Quality First",
    title: "คุณภาพต้องมาก่อน",
    body: "องค์กรให้ความสำคัญกับคุณภาพของสินค้า งาน และกระบวนการเป็นอันดับแรกในการตัดสินใจทุกระดับ ไม่ลดทอนคุณภาพเพื่อแลกกับความรวดเร็ว ต้นทุน หรือความสะดวกในระยะสั้น การยึดคุณภาพเป็นศูนย์กลางสะท้อนถึงความรับผิดชอบต่อลูกค้า คู่ค้า และสังคม โดยมุ่งสร้างคุณค่าในระยะยาว และความเชื่อมั่นที่มั่นคงต่อองค์กรในทุกมิติ",
  },
] as const;

export const JOURNEY_STEPS = [
  { title: "เลือกบริษัทและตำแหน่ง", bodyKey: "journey.1.body" },
  { title: "กรอกข้อมูลและส่งใบสมัคร", bodyKey: "journey.2.body" },
  { title: "พิจารณาและสัมภาษณ์", bodyKey: "journey.3.body" },
  { title: "แจ้งผลการพิจารณา", bodyKey: "journey.4.body" },
] as const;

export const FAQ_ITEMS = [
  { q: "ไม่มีประสบการณ์หรือเพิ่งจบใหม่ สมัครได้ไหม?", aKey: "faq.1.a" },
  { q: "ต้องเตรียมเอกสารอะไรบ้าง?", aKey: "faq.2.a" },
  { q: "หลังสมัครจะได้รับการติดต่อเมื่อไร?", aKey: "faq.3.a" },
  { q: "สมัครแล้วต้องการแก้ไขข้อมูล ทำอย่างไร?", aKey: "faq.4.a" },
] as const;

/**
 * Defaults for the texts HR has not confirmed yet. A published row in
 * `site_contents` (page 'careers', same key) replaces the default — no code
 * change or rebuild needed. Keep the keys in sync with 003_careers.sql.
 */
const BASE_DEFAULTS = {
  "hr.phone": "0-2259-2683",
  "hr.email": "contact@charoensingroup.com",
  "hr.hours": "จันทร์ – ศุกร์ 8:30 – 17:00 น.",
  "policy.1.detail": "ทำงานอย่างโปร่งใสตามหลักธรรมาภิบาล รักษาความไว้วางใจของลูกค้า คู่ค้า และเพื่อนร่วมงาน",
  "policy.2.detail": "ใส่ใจรายละเอียด พัฒนาวิธีทำงานอย่างต่อเนื่อง และส่งมอบงานที่ได้มาตรฐาน",
  "policy.3.detail": "เปิดโอกาสให้เรียนรู้ แบ่งปัน และเติบโตไปพร้อมกับองค์กรในทุกช่วงของอาชีพ",
  "benefits.note": "สวัสดิการอาจแตกต่างกันตามบริษัทและตำแหน่งงาน",
  "journey.1.body": "เลือกบริษัทและตำแหน่งที่สนใจจากรายการตำแหน่งงานที่เปิดรับ",
  "journey.2.body": "กรอกข้อมูลติดต่อ แนะนำตัว และแนบเรซูเม่ผ่านแบบฟอร์มออนไลน์",
  "journey.3.body": "ฝ่ายทรัพยากรบุคคลพิจารณาคุณสมบัติและนัดสัมภาษณ์ผู้ที่ผ่านการคัดเลือก",
  "journey.4.body": "แจ้งผลการพิจารณาทางโทรศัพท์หรืออีเมลที่ให้ไว้",
  "faq.1.a": "สมัครได้ แต่ละตำแหน่งระบุประสบการณ์ที่ต้องการไว้ในรายละเอียดงาน",
  "faq.2.a": "เรซูเม่หรือประวัติการทำงานล่าสุด (PDF, Word หรือรูปภาพ ขนาดไม่เกิน 10 MB)",
  "faq.3.a": "ฝ่ายทรัพยากรบุคคลจะติดต่อกลับผู้สมัครที่ผ่านการคัดเลือกเบื้องต้น",
  "faq.4.a": "ติดต่อฝ่ายทรัพยากรบุคคลพร้อมแจ้งเลขที่ใบสมัคร",
} as const;

/**
 * Every editable text of /careers/. Besides the base keys above, each list
 * item has a key by position (policy.2.body, benefit.5, value.1.title,
 * journey.3.title, faq.4.q …) so /admin can edit it without a rebuild. The
 * default of each is the built-in text of the arrays in this file.
 */
export type ContentKey =
  | keyof typeof BASE_DEFAULTS
  | "hero.title1"
  | "hero.title2"
  | "hero.lead"
  | "policy.intro"
  | `policy.${1 | 2 | 3}.body`
  | `training.${1 | 2 | 3}.${"title" | "body"}`
  | `benefit.${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13}`
  | `value.${1 | 2 | 3 | 4}.${"title" | "body"}`
  | `journey.${1 | 2 | 3 | 4}.title`
  | `faq.${1 | 2 | 3 | 4}.q`;

export const CONTENT_DEFAULTS: Record<ContentKey, string> = (() => {
  const d: Record<string, string> = {
    ...BASE_DEFAULTS,
    "hero.title1": "ร่วมสร้างคุณค่า",
    "hero.title2": "เติบโตไปด้วยกัน",
    "hero.lead": "ค้นหาโอกาสร่วมงานกับกลุ่มบริษัทเจริญสิน และเป็นส่วนหนึ่งของการเติบโตที่มีความหมาย",
    "policy.intro": POLICY_INTRO,
  };
  POLICY_PILLARS.forEach((p, i) => (d[`policy.${i + 1}.body`] = p.body));
  TRAINING_PROGRAMS.forEach((p, i) => {
    d[`training.${i + 1}.title`] = p.title;
    d[`training.${i + 1}.body`] = p.body;
  });
  BENEFITS.forEach((b, i) => (d[`benefit.${i + 1}`] = b.label));
  CORE_VALUES.forEach((v, i) => {
    d[`value.${i + 1}.title`] = v.title;
    d[`value.${i + 1}.body`] = v.body;
  });
  JOURNEY_STEPS.forEach((s, i) => (d[`journey.${i + 1}.title`] = s.title));
  FAQ_ITEMS.forEach((f, i) => (d[`faq.${i + 1}.q`] = f.q));
  return d as Record<ContentKey, string>;
})();
