/**
 * Careers data.
 *
 * Positions: the live list is the Supabase table `job_positions`
 * (supabase/migrations/003_careers.sql). FALLBACK_POSITIONS is the same four
 * rows, copied from HR's E-Service on 2026-12-04 — it is what the static
 * export renders, and what visitors see if Supabase cannot be reached.
 *
 * Page copy (values, benefits, journey, FAQ) follows the mycareer2026 draft.
 * Texts the draft marks "รอ HR ยืนยัน" carry a default here and can be
 * overridden from `site_contents` (page = 'careers') — see CONTENT_DEFAULTS.
 *
 * All strings are Thai source text; components translate with t().
 */

export type CompanyKey = "csh" | "cpl" | "ttn" | "other";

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
  eserviceUrl: string | null;
  /** ISO date */
  postedAt: string | null;
}

export const ESERVICE_ALL_URL = "https://eservice.charoensingroup.com/e-recruit/position-all/all";

export const COMPANY_FILTERS: { key: "all" | CompanyKey; label: string }[] = [
  { key: "all", label: "ทั้งหมด" },
  { key: "csh", label: "เจริญสิน โฮลดิ้ง" },
  { key: "cpl", label: "ซีพีแอล กรุ๊ป" },
  { key: "ttn", label: "ทีทีเอ็น นันวูเว่น" },
];

const HQ_MAP = "กลุ่มบริษัทเจริญสิน อาคารเจริญสิน 318/10-22 ถนนสุขุมวิท 22 คลองเตย กรุงเทพ 10110";
const PLANT_MAP = "โรงงานอุตสาหกรรมกลุ่มเจริญสิน ถนนพานทอง-บ้านบึง ชลบุรี";

export const FALLBACK_POSITIONS: JobPosition[] = [
  {
    slug: "sales-coordinator-japanese-speaking",
    title: "Sales Coordinator – Japanese Speaking",
    companyKey: "ttn",
    companyName: "บริษัท ทีทีเอ็น นันวูเว่น โซลูชั่น จำกัด",
    urgent: true,
    employmentType: "งานประจำ",
    experience: "2 - 10 ปี",
    education: "ปริญญาตรีขึ้นไป",
    salary: "25,000 - 50,000 บาท/เดือน + Commission",
    location: "Charoensin Building, Sukhumvit 22, Bangkok",
    workHours: "Monday – Friday, 08:30 AM – 05:00 PM",
    mapQuery: HQ_MAP,
    responsibilities: [
      "Support the sales team by maintaining relationships with existing customers and assisting in identifying new business opportunities",
      "Coordinate and communicate effectively with Japanese clients, ensuring timely and professional responses",
      "Assist in developing and executing sales and marketing activities to align with company goals",
      "Collaborate closely with internal departments (e.g. logistics, production, accounting) to ensure accurate order processing and customer satisfaction",
      "Prepare and manage sales documents, quotations, presentations, and basic market analysis reports",
    ],
    qualifications: [
      "Proficiency in Japanese language (JLPT N2 level is highly preferred)",
      "Prior experience working with Japanese companies or within Japanese corporate culture",
      "Experience in the automotive industry is a strong advantage",
      "Good command of English (able to communicate effectively)",
      "Strong communication and negotiation skills",
      "Proactive, responsible, and able to work well under pressure",
      "Ability to work independently and as part of a team",
    ],
    about:
      "We are a leading manufacturer of needle-punched nonwoven fabrics, widely used as key components in various industries, especially in the automotive sector—including applications in airplanes, trains, and vehicle interiors. We also produce Polyester Staple Fiber (PSF), a short synthetic fiber extensively used in the mattress industry.",
    eserviceUrl: "https://eservice.charoensingroup.com/e-recruit/position/2",
    postedAt: "2025-12-04",
  },
  {
    slug: "hr-admin-officer",
    title: "เจ้าหน้าที่ทรัพยากรบุคคล/ธุรการ",
    companyKey: "ttn",
    companyName: "บริษัท ทีทีเอ็น นันวูเว่น โซลูชั่น จำกัด",
    urgent: true,
    employmentType: "งานประจำ",
    experience: "1 - 10 ปี",
    education: "ปริญญาตรีขึ้นไป",
    salary: "ขึ้นอยู่กับคุณสมบัติและประสบการณ์",
    location: "โรงงานอุตสาหกรรมกลุ่มเจริญสิน ถ.พานทอง บ้านบึง จ.ชลบุรี",
    workHours: null,
    mapQuery: PLANT_MAP,
    responsibilities: [
      "รับผิดชอบในการบริหารงานด้านการสรรหาว่าจ้าง ประสานงานกับหน่วยงานต่าง ๆ ในการดำเนินการคัดเลือก",
      "จัดเตรียมเอกสารการจ้างงานการรับ - จ่าย เงินสดย่อย จัดทำรายงานที่เกี่ยวข้องกับการรับ - จ่าย เงินสดย่อย และรับวางบิล ตลอดจนงานด้านธุรการ เพื่อสนับสนุนการทำงานของหน่วยงานต่าง ๆ",
    ],
    qualifications: [
      "ไม่จำกัดเพศ อายุ 25 ปีขึ้นไป",
      "จบปริญญาตรี สาขาการบริหารทรัพยากรมนุษย์/บริหารธุรกิจ/หรือสาขาอื่นที่เกี่ยวข้อง",
      "มีประสบการณ์การทำงานด้านการสรรหาว่าจ้าง-งานทรัพยากรบุคคลไม่น้อยกว่า 1 ปี",
      "มีความรู้เรื่องระเบียบการบริหารค่าจ้าง และสวัสดิการของบริษัท",
      "มีความรู้เรื่องการหักภาษี ณ ที่จ่าย และเงื่อนไขการรับวางบิลและการเบิก - จ่ายเงินสดย่อย",
      "มีทักษะคอมพิวเตอร์พื้นฐาน",
    ],
    about: null,
    eserviceUrl: "https://eservice.charoensingroup.com/e-recruit/position/3",
    postedAt: "2025-12-04",
  },
  {
    slug: "safety-officer-professional",
    title: "เจ้าหน้าที่ จป.วิชาชีพ",
    companyKey: "cpl",
    companyName: "บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน) - โรงงานบ้านบึง",
    urgent: true,
    employmentType: "งานประจำ",
    experience: "1 - 5 ปี",
    education: "ปริญญาตรีขึ้นไป",
    salary: "ขึ้นอยู่กับคุณสมบัติและประสบการณ์",
    location: "โรงงานอุตสาหกรรมกลุ่มเจริญสิน ถ.พานทอง บ้านบึง จ.ชลบุรี",
    workHours: null,
    mapQuery: PLANT_MAP,
    responsibilities: [
      "ตรวจสอบ วิเคราะห์ เสนอแนวทางแก้ไข ติดตาม รวมทั้งกำหนดมาตรการป้องกันหรือขั้นตอนการทำงานอย่างปลอดภัยเสนอต่อนายจ้าง",
      "กำกับดูแลงานด้านความปลอดภัย อาชีวอนามัย และสภาพแวดล้อมในการทำงาน เสนอแนะต่อนายจ้างให้ปฏิบัติตามที่กฎหมายกำหนด",
      "ดำเนินการตรวจสอบ ประเมินความเสี่ยง และกำหนดขั้นตอนด้านความปลอดภัยในการปฏิบัติงาน",
      "สรุปรายงานความปลอดภัยให้แก่หน่วยงานในสังกัดทราบทุกเดือน",
      "งานอื่น ๆ ที่เกี่ยวข้องตามที่ได้รับมอบหมาย",
    ],
    qualifications: [
      "ไม่จำกัดเพศ อายุ 25 - 40 ปี",
      "วุฒิปริญญาตรี สาขาที่เกี่ยวข้องกับงานด้านความปลอดภัย (มีเอกสารรับรองจากมหาวิทยาลัย/หน่วยงาน) สาธารณสุขศาสตร์ (อาชีวอนามัยและความปลอดภัย) / สาขาวิศวกรรมศาสตร์ (มีหลักสูตรและเอกสารอบรมด้านความปลอดภัย)",
      "มีความรู้ความชำนาญในการจัดทำแผนงาน มีความขยันอดทนในหน้าที่ที่ได้รับมอบหมาย",
      "สามารถใช้โปรแกรมคอมพิวเตอร์ MS Office ได้คล่องแคล่ว",
      "สามารถแก้ไขปัญหาเฉพาะหน้าได้ดี มีมนุษย์สัมพันธ์ที่ดีต่อเพื่อนร่วมงานและผู้บังคับบัญชา",
      "ประสบการณ์ 1-2 ปีขึ้นไปด้าน จป.วิชาชีพ (มีใบรับรอง จป.วิชาชีพ)",
      "มีความรู้เรื่องมาตรฐาน ISO9001, ISO14001, ISO45001, TIS18001 อย่างใดอย่างหนึ่งหรือทั้งหมด",
    ],
    about: null,
    eserviceUrl: "https://eservice.charoensingroup.com/e-recruit/position/4",
    postedAt: "2025-12-04",
  },
  {
    slug: "corporate-communications-multimedia-officer",
    title: "เจ้าหน้าที่สื่อสารองค์กรและสื่อมัลติมีเดีย",
    companyKey: "cpl",
    companyName: "บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน) - สุขุมวิท 22",
    urgent: false,
    employmentType: "งานประจำ",
    experience: "1 - 6 ปี",
    education: "ปริญญาตรีขึ้นไป",
    salary: "15,000 - 25,000 บาท/เดือน",
    location: "อาคารเจริญสิน ซ.สุขุมวิท22 กทม.",
    workHours: "วันจันทร์ - ศุกร์ เวลา 8.30 - 17.00 น.",
    mapQuery: HQ_MAP,
    responsibilities: [
      "ออกแบบกราฟิก / ตัดต่อวิดีโอ / ผลิตสื่อเพื่อใช้ภายในและภายนอกองค์กร",
      "ทำงานร่วมกับ HR เพื่อสื่อสาร วางแผน Employer Branding และกิจกรรมต่าง ๆ",
      "ดูแลสื่อประชาสัมพันธ์ ข่าวสาร กิจกรรม และแคมเปญของกลุ่มบริษัท",
    ],
    qualifications: [
      "ปริญญาตรี สาขานิเทศศาสตร์ ศิลปะการออกแบบ การตลาด หรือที่เกี่ยวข้อง",
      "มีทักษะด้านกราฟิกดีไซน์และตัดต่อวิดีโอ",
      "คิดสร้างสรรค์ ทำงานเป็นทีม และสื่อสารได้ดี",
      "บุคลิกภาพดีจะพิจารณาเป็นพิเศษ",
    ],
    about: null,
    eserviceUrl: "https://eservice.charoensingroup.com/e-recruit/position/1",
    postedAt: "2025-12-03",
  },
];

export const getFallbackPosition = (slug: string) => FALLBACK_POSITIONS.find((p) => p.slug === slug);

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

/** The 13 benefits listed on HR's E-Service; `icon` is a lucide-react name resolved in the component */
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
export const CONTENT_DEFAULTS = {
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

export type ContentKey = keyof typeof CONTENT_DEFAULTS;
