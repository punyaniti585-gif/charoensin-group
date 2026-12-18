/**
 * Businesses Data — 03. ธุรกิจของเรา (/businesses)
 *
 * Single source of truth for the Charoensin Group business portfolio:
 * 5 business groups and their companies (page-status.md 03.xx list, plus
 * Marni Pattaya hotel from the v3 source export).
 *
 * Content source: exports/charoensin-our-business-v3.html (copy, facts, images)
 * and docs/page-status.md (company list + existing detail pages).
 *
 * WordPress-ready: every record carries a stable `id` + `slug` and the shape
 * mirrors what a WP REST endpoint (e.g. /wp-json/wp/v2/business-groups) would
 * return. Components only read data through `getBusinessGroups()` /
 * `getBusinessPageData()`, so the static data below can later be swapped for
 * a fetch without touching the UI.
 */

import { businessesLink } from "./site-links";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** "hidden" is only ever set from the back office (site_contents company.<id>.status) */
export type CompanyStatus = "ready" | "pending" | "hidden";

export interface CompanyFact {
  value: string;
  label: string;
}

export interface Company {
  id: string;
  /** URL key of the company summary page: /businesses/[slug] */
  slug: string;
  nameTh: string;
  nameEn?: string;
  shortName: string;
  logo: string;
  /** Feature photo; falls back to the group image when absent */
  image?: string;
  /** Extra photos (e.g. Asset project types) */
  gallery?: { src: string; alt: string }[];
  tagline?: string;
  description?: string;
  facts?: CompanyFact[];
  /** Key strengths shown on /businesses/[slug] */
  strengths?: string[];
  /** Company's own website / official page */
  website?: string;
  /** Legacy WordPress company page (reference only; "ดูรายละเอียด" opens /businesses/[slug]) */
  detailHref?: string;
  /** "pending" = content not yet supplied by the company */
  status: CompanyStatus;
  /** Status line shown while pending, in place of "รอข้อมูลจากบริษัท" */
  pendingLabel?: string;
}

export interface BusinessGroup {
  /** Also used as the section anchor: /businesses#<id> */
  id: string;
  slug: string;
  number: string;
  nameTh: string;
  nameEn: string;
  tagline: string;
  description: string;
  image: string;
  imageAlt: string;
  highlights: string[];
  companies: Company[];
}

export interface BusinessStat {
  /** Card heading (moves to the top on hover) */
  title: string;
  value: number;
  suffix?: string;
  /** Unit under the number */
  unit: string;
  note?: string;
  /** Photo revealed on hover */
  image: string;
  imageAlt: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const IMG = "/img/businesses";
const WP = "https://csgok.sfinsulations.com";

// ---------------------------------------------------------------------------
// Business groups
// ---------------------------------------------------------------------------

export const businessGroups: BusinessGroup[] = [
  {
    id: "real-estate",
    slug: "real-estate",
    number: "01",
    nameTh: "ธุรกิจอสังหาริมทรัพย์",
    nameEn: "Real Estate & Hospitality",
    tagline: "พัฒนาอสังหาริมทรัพย์เชิงพาณิชย์และที่อยู่อาศัย",
    description:
      "ตั้งแต่ชุมชนห้องพักให้เช่าขนาดใหญ่ใกล้นิคมอุตสาหกรรม บ้านจัดสรร ที่ดิน โกดัง และอาคารพาณิชย์ ไปจนถึงโรงแรมบูทีคริมทะเลพัทยา",
    image: `${IMG}/tile-realestate.webp`,
    imageAlt: "โครงการอสังหาริมทรัพย์ของกลุ่มเจริญสิน",
    highlights: ["25 โครงการ", "ห้องพักกว่า 40,000 ห้อง", "ประสบการณ์กว่า 35 ปี"],
    companies: [
      {
        id: "csa",
        slug: "charoensin-asset",
        nameTh: "บริษัท เจริญสิน แอสเสท จำกัด",
        nameEn: "Charoensin Asset Co., Ltd.",
        shortName: "เจริญสิน แอสเสท",
        logo: "/img/affiliate-csa.png",
        image: `${IMG}/asset-condo.webp`,
        gallery: [
          { src: `${IMG}/asset-house.webp`, alt: "บ้านจัดสรร" },
          { src: `${IMG}/asset-land.webp`, alt: "ที่ดิน" },
          { src: `${IMG}/asset-warehouse.webp`, alt: "โกดัง" },
          { src: `${IMG}/asset-shophouse.webp`, alt: "อาคารพาณิชย์" },
        ],
        tagline: "25 โครงการ ห้องพักกว่า 40,000 ห้อง",
        description:
          "ดำเนินธุรกิจพัฒนาอสังหาริมทรัพย์และบริการห้องพักให้เช่ามากว่า 35 ปี มีความเชี่ยวชาญในการบริหารชุมชนขนาดใหญ่ สำหรับห้องพักให้เช่าผู้มีรายได้น้อย และลูกค้าทำงานในนิคมอุตสาหกรรม รวมถึงแหล่งท่องเที่ยวในประเทศไทย ซึ่งมีทำเลที่ตั้งในเขตชุมชน เมือง หรือใกล้ศูนย์กลางทางธุรกิจ สามารถเดินทางได้สะดวก",
        facts: [
          { value: "25", label: "โครงการ" },
          { value: "40,000+", label: "ห้องพัก" },
          { value: "35+", label: "ปีประสบการณ์" },
        ],
        website: "https://www.charoensin.co.th/",
        detailHref: `${WP}/charoensin-asset-2026.html`,
        strengths: ["ห้องพักให้เช่ากว่า 40,000 ห้องใน 25 โครงการ", "ประสบการณ์บริหารชุมชนขนาดใหญ่กว่า 35 ปี", "ทำเลใกล้นิคมอุตสาหกรรมและศูนย์กลางธุรกิจ"],
        status: "ready",
      },
      {
        id: "marni",
        slug: "marni-pattaya",
        nameTh: "โรงแรม มาร์นี่ พัทยา",
        nameEn: "Marni Pattaya",
        shortName: "มาร์นี่ พัทยา",
        logo: "/img/affiliate-marni.png",
        image: `${IMG}/marni.webp`,
        tagline: "ห้องพักและสวีท 40 ห้อง ที่พัทยา",
        description:
          "มอบประสบการณ์การพักผ่อนเหนือระดับ ด้วยห้องพักหลากหลายรูปแบบ ตั้งแต่ห้องดีลักซ์ขนาด 28 ตร.ม. ไปจนถึงสวีทหรูขนาด 176 ตร.ม. และพูลวิลล่าส่วนตัว ห้องพักทั้ง 40 ห้องออกแบบใหม่ในสไตล์ร่วมสมัย ทุกห้องมีพื้นที่กลางแจ้งส่วนตัว ทั้งระเบียงและเทอร์เรซ พร้อมวิวสระน้ำหรือวิวทะเลพัทยาบางส่วน",
        facts: [
          { value: "40", label: "ห้องพักและสวีท" },
          { value: "28–176", label: "ตร.ม. ต่อห้อง" },
        ],
        website: "https://www.marnipattaya.com/th/",
        strengths: ["ห้องพักและสวีท 40 ห้อง ออกแบบใหม่สไตล์ร่วมสมัย", "ทุกห้องมีระเบียงหรือเทอร์เรซส่วนตัว", "วิวสระน้ำและวิวทะเลพัทยา"],
        status: "ready",
      },
    ],
  },
  {
    id: "leather-footwear",
    slug: "leather-footwear",
    number: "02",
    nameTh: "ธุรกิจผลิตหนังและรองเท้า",
    nameEn: "Leather & Footwear",
    tagline: "ผลิตหนังฟอก อุปกรณ์เซฟตี้ และรองเท้าหนังคุณภาพสูง",
    description:
      "ห่วงโซ่อุตสาหกรรมหนังครบวงจร ตั้งแต่โรงฟอกหนังระดับโลก รองเท้าเซฟตี้มาตรฐานสากล ไปจนถึงแบรนด์รองเท้าหนังแท้สัญชาติไทย",
    image: `${IMG}/leather.webp`,
    imageAlt: "ธุรกิจหนัง CPL",
    highlights: ["โรงฟอกหนังชั้นนำของโลก", "สำนักงานตัวแทน 4 ประเทศ", "มาตรฐาน มอก. และ ISO"],
    companies: [
      {
        id: "cpl",
        slug: "cpl-group",
        nameTh: "บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน)",
        nameEn: "CPL Group Public Co., Ltd.",
        shortName: "CPL",
        logo: "/img/affiliate-cpl.png",
        image: `${IMG}/leather.webp`,
        tagline: "โรงฟอกหนังที่สมุทรปราการ ใกล้สนามบินสุวรรณภูมิ",
        description:
          "หนึ่งในบริษัทฟอกหนังชั้นนำของโลก ตั้งอยู่ที่จังหวัดสมุทรปราการ ห่างจากกรุงเทพมหานครประมาณ 20 กิโลเมตร ใกล้สนามบินสุวรรณภูมิ มีสำนักงานตัวแทนที่ประเทศจีน สหรัฐอเมริกา เวียดนาม และอินโดนีเซีย เพื่อการติดต่อสื่อสารอย่างใกล้ชิดและการบริการหลังการขายอย่างต่อเนื่อง",
        facts: [
          { value: "4", label: "ประเทศ สำนักงานตัวแทน" },
          { value: "20", label: "กม. จากกรุงเทพฯ" },
        ],
        website: "https://www.cpl.co.th/",
        detailHref: `${WP}/cpl-leather-2026.html`,
        strengths: ["หนึ่งในโรงฟอกหนังชั้นนำของโลก", "สำนักงานตัวแทนใน 4 ประเทศ", "ทำเลใกล้สนามบินสุวรรณภูมิ"],
        status: "ready",
      },
      {
        id: "pangolin",
        slug: "pangolin",
        nameTh: "แพงโกลิน — ธุรกิจอุปกรณ์เซฟตี้ (ซีพีแอล กรุ๊ป)",
        nameEn: "Pangolin Safety Products",
        shortName: "แพงโกลิน",
        logo: "/img/affiliate-pangolin.png",
        image: `${IMG}/pangolin.webp`,
        tagline: "รองเท้าเซฟตี้รายแรกของไทยที่ได้รับ มอก.",
        description:
          "ผู้ผลิตและจำหน่ายอุปกรณ์เซฟตี้ โดยเฉพาะรองเท้าเซฟตี้ เป็นบริษัทแรกในประเทศไทยที่ได้รับการรับรองมาตรฐานผลิตภัณฑ์อุตสาหกรรม มอก.523-2528 และมาตรฐานระบบบริหารคุณภาพ ISO 9001:2008 จาก Bureau Veritas อีกทั้งเป็นสมาชิกศูนย์เทคโนโลยี SATRA",
        facts: [
          { value: "มอก.", label: "523-2528" },
          { value: "ISO", label: "9001:2008" },
        ],
        website: "https://pangolin.co.th/",
        strengths: ["รองเท้าเซฟตี้รายแรกของไทยที่ได้รับ มอก.523-2528", "ระบบคุณภาพ ISO 9001:2008 จาก Bureau Veritas", "สมาชิกศูนย์เทคโนโลยี SATRA"],
        status: "ready",
      },
      {
        id: "manwood",
        slug: "manwood-intertrade",
        nameTh: "บริษัท แมนวูด อินเตอร์เทรด จำกัด",
        nameEn: "Manwood Intertrade Co., Ltd.",
        shortName: "แมนวูด",
        logo: "/img/logos/clean/manwood.png",
        image: `${IMG}/manwood.webp`,
        tagline: "รองเท้าหนังแท้แบรนด์ไทย",
        description:
          "ผู้นำด้านรองเท้าหนังแท้สัญชาติไทย ภายใต้แบรนด์ MANWOOD ที่ผสมผสานความประณีตและคุณภาพเหนือกาลเวลา ตั้งแต่การคัดสรรหนังแท้คุณภาพสูง การตัดเย็บอย่างประณีต ไปจนถึงการออกแบบที่ใส่ใจสรีระของผู้สวมใส่ เพื่อความมั่นใจและความสบายในทุกย่างก้าว",
        website: "https://www.facebook.com/Manwoodofficial/",
        detailHref: `${WP}/manwood-intertrade-2026.html`,
        strengths: ["รองเท้าหนังแท้แบรนด์ไทย MANWOOD", "คัดสรรหนังแท้คุณภาพสูง ตัดเย็บอย่างประณีต", "ออกแบบใส่ใจสรีระของผู้สวมใส่"],
        status: "ready",
      },
      { id: "luigi-batani", slug: "luigi-batani", nameTh: "ลุยจิ บาตานี (LUIGI BATANI)", nameEn: "Luigi Batani", shortName: "ลุยจิ บาตานี", logo: "/img/logos/clean/luigi-batani.png", status: "pending" },
      // Placeholder entries: real copy, photos and links are still to come from the brands
      { id: "galavela", slug: "galavela", nameTh: "กาลาเวลา (GALAVELA)", nameEn: "GALAVELA", shortName: "GALAVELA", logo: "/img/affiliate-galavela.png", description: "GALAVELA เป็นแบรนด์ในเครือกลุ่มบริษัทเจริญสิน ภายใต้ธุรกิจผลิตหนังและรองเท้า ข้อมูลฉบับสมบูรณ์จะเผยแพร่เร็วๆ นี้", status: "pending", pendingLabel: "อยู่ระหว่างอัปเดตข้อมูล" },
      { id: "ply", slug: "ply", nameTh: "พลาย (PLY)", nameEn: "PLY", shortName: "PLY", logo: "/img/affiliate-ply.png", description: "PLY เป็นแบรนด์ในเครือกลุ่มบริษัทเจริญสิน ภายใต้ธุรกิจผลิตหนังและรองเท้า ข้อมูลฉบับสมบูรณ์จะเผยแพร่เร็วๆ นี้", status: "pending", pendingLabel: "อยู่ระหว่างอัปเดตข้อมูล" },
    ],
  },
  {
    id: "non-woven",
    slug: "textiles",
    number: "03",
    nameTh: "ธุรกิจสิ่งทอ",
    nameEn: "Non-woven Textiles",
    tagline: "ผลิตและจัดจำหน่ายสิ่งทอครบวงจร",
    description:
      "ผู้เชี่ยวชาญผ้าใยสังเคราะห์และผ้าสักหลาด (non-woven) คุณภาพสูง ที่ได้รับความไว้วางใจจากแบรนด์ระดับโลกในหลากหลายอุตสาหกรรม",
    image: `${IMG}/textile.webp`,
    imageAlt: "ผ้าใยสังเคราะห์ TTN",
    highlights: ["ผลิตผ้าใยสังเคราะห์กว่า 35 ปี", "ลูกค้าแบรนด์ระดับโลก", "ตลาดในและต่างประเทศ"],
    companies: [
      {
        id: "ttn",
        slug: "ttn-nonwoven",
        nameTh: "บริษัท ทีทีเอ็น นันวูเว่น โซลูชั่น จำกัด",
        nameEn: "TTN Nonwoven Solution Co., Ltd.",
        shortName: "TTN",
        logo: "/img/affiliate-ttn.png",
        image: `${IMG}/textile.webp`,
        tagline: "ผลิตผ้าใยสังเคราะห์มากว่า 35 ปี",
        description:
          "ผู้นำด้านการผลิตผ้าใยสังเคราะห์และผ้าสักหลาด (felt) ในประเทศไทย ด้วยประสบการณ์มากกว่า 35 ปี ได้รับความไว้วางใจจากลูกค้าที่มีชื่อเสียงทั่วโลก และพัฒนาเทคนิคการผลิตวัสดุ non-woven คุณภาพสูงอย่างต่อเนื่อง",
        facts: [{ value: "35+", label: "ปีประสบการณ์" }],
        website: "https://www.ttnsnonwoven.com/",
        detailHref: `${WP}/ttn-nonwoven-2026.html`,
        strengths: ["ประสบการณ์ผลิตผ้าใยสังเคราะห์กว่า 35 ปี", "ได้รับความไว้วางใจจากลูกค้าทั่วโลก", "พัฒนาเทคนิคการผลิต non-woven อย่างต่อเนื่อง"],
        status: "ready",
      },
      {
        id: "smn",
        slug: "songmao-nonwoven",
        nameTh: "บริษัท ซงเม่า นันวูเว่น จำกัด",
        nameEn: "Song Mao Nonwoven Co., Ltd.",
        shortName: "ซงเม่า",
        logo: "/img/affiliate-smn.png",
        tagline: "ก่อตั้งมากว่า 25 ปี",
        description:
          "ผู้เชี่ยวชาญด้านการผลิตและจำหน่ายผ้าใยสังเคราะห์ทุกชนิดที่มีคุณภาพ มีผลิตภัณฑ์เส้นใยหลากหลายที่ตอบสนองความต้องการของกลุ่มอุตสาหกรรมต่างๆ และเป็นที่ยอมรับจากลูกค้าแบรนด์ดังระดับโลก",
        facts: [{ value: "25+", label: "ปีที่ก่อตั้ง" }],
        detailHref: `${WP}/songmao-nonwoven-2026.html`,
        strengths: ["ก่อตั้งมากว่า 25 ปี", "ผลิตภัณฑ์เส้นใยหลากหลายสำหรับหลายอุตสาหกรรม", "ได้รับการยอมรับจากแบรนด์ดังระดับโลก"],
        status: "ready",
      },
      {
        id: "ft",
        slug: "ft-nonwoven",
        nameTh: "บริษัท เอฟแอนด์ที นันวูเว่น โซลูชั่น จำกัด",
        nameEn: "F&T Nonwoven Solution Co., Ltd.",
        shortName: "เอฟแอนด์ที",
        logo: "/img/affiliate-ft.png",
        status: "pending",
      },
      {
        id: "hrt",
        slug: "hrt-nonwoven",
        nameTh: "บริษัท เอชอาร์ที นันวูเว่น จำกัด",
        nameEn: "HRT Nonwoven Co., Ltd.",
        shortName: "เอชอาร์ที",
        logo: "/img/logos/clean/hrt.png",
        tagline: "สิ่งทอ non-woven และผลิตภัณฑ์ที่เกี่ยวข้อง",
        description:
          "ประกอบธุรกิจอุตสาหกรรมทอผ้า อุตสาหกรรมผ้าที่ผลิตโดยไม่ผ่านกระบวนการถักทอ (non-woven) การผลิตเสื้อผ้า สิ่งทอ และผลิตภัณฑ์ที่เกี่ยวข้อง รวมถึงการผลิตและจำหน่ายผ้า เสื้อผ้า รองเท้า หมวก ร่ม และเครื่องประดับ",
        strengths: ["ผลิตสิ่งทอ non-woven ครบวงจร", "ต่อยอดสู่เสื้อผ้า รองเท้า หมวก และร่ม"],
        status: "ready",
      },
    ],
  },
  {
    id: "chemical",
    slug: "chemicals",
    number: "04",
    nameTh: "ธุรกิจเคมีภัณฑ์",
    nameEn: "Chemicals & Polymers",
    tagline: "ผลิตและจำหน่ายเคมีภัณฑ์เพื่ออุตสาหกรรม",
    description:
      "กาวอุตสาหกรรม เม็ดพลาสติกคอมปาวด์ ยางสังเคราะห์ และเคมีภัณฑ์สำหรับอุตสาหกรรมฟอกหนังและพิมพ์ผ้า พร้อมบริการแบบ One Stop Service",
    image: `${IMG}/chemical.webp`,
    imageAlt: "เคมีภัณฑ์ ADB",
    highlights: ["ADB จดทะเบียนในตลาด mai", "ร่วมทุนไทย–ไต้หวันตั้งแต่ 2533", "ตัวแทนแบรนด์เคมีระดับโลก"],
    companies: [
      {
        id: "adb",
        slug: "applied-db",
        nameTh: "บริษัท แอ็พพลาย ดีบี จำกัด (มหาชน)",
        nameEn: "Applied DB Public Co., Ltd. (ADB)",
        shortName: "ADB",
        logo: "/img/affiliate-adb.png",
        image: `${IMG}/chemical.webp`,
        tagline: "ก่อตั้งปี 2548 เข้าตลาด mai ปี 2560",
        description:
          "ก่อตั้งขึ้นเมื่อปี 2548 จากการควบรวมกิจการระหว่างบริษัท ดี.บี. เคมีคัล อินดัสเตรียล จำกัด ผู้ผลิตกาวอุตสาหกรรม และบริษัท แอ็พพลาย เคมีคอล อินดัสตรี้ จำกัด ผู้ผลิตเม็ดพลาสติกคอมปาวด์ ต่อมาแปรสภาพเป็นบริษัทมหาชนจำกัด และเข้าจดทะเบียนในตลาดหลักทรัพย์ เอ็ม เอ ไอ ในปี 2560",
        facts: [
          { value: "2548", label: "ปีที่ก่อตั้ง" },
          { value: "mai", label: "จดทะเบียนปี 2560" },
        ],
        website: "https://www.adb.co.th/",
        strengths: ["จดทะเบียนในตลาดหลักทรัพย์ เอ็ม เอ ไอ ปี 2560", "ผู้ผลิตกาวอุตสาหกรรมและเม็ดพลาสติกคอมปาวด์"],
        status: "ready",
      },
      {
        id: "eagle",
        slug: "eagle-chemical",
        nameTh: "บริษัท อีเกิ้ล เคมีคอล อินดัสตรี จำกัด",
        nameEn: "Eagle Chemical Industry Co., Ltd.",
        shortName: "อีเกิ้ล เคมีคอล",
        logo: "/img/logos/clean/eagle.png",
        tagline: "ร่วมทุนไทยและไต้หวัน ตั้งแต่ปี 2533",
        description:
          "บริษัทร่วมทุนระหว่างกลุ่มเจริญสินและหุ้นส่วนชาวไต้หวัน ตั้งแต่ปี พ.ศ. 2533 ดำเนินธุรกิจเคมีภัณฑ์สำหรับอุตสาหกรรมฟอกหนังและพิมพ์ผ้า ปัจจุบันเป็น One Stop Service ทั้งผลิตเองและเป็นตัวแทนจัดจำหน่ายเคมีภัณฑ์จากทั่วโลก เช่น Stahl, Lanxess, GSC, Alpa, Pulcra และ Bussetti พร้อมพัฒนาเทคนิคการผลิตหนังไปพร้อมกับลูกค้า",
        facts: [{ value: "2533", label: "เริ่มร่วมทุน" }],
        website: "https://www.eaglechem.co.th/",
        strengths: ["ร่วมทุนไทย–ไต้หวันตั้งแต่ปี 2533", "One Stop Service ทั้งผลิตเองและตัวแทนจำหน่าย", "ตัวแทนแบรนด์เคมีระดับโลก เช่น Stahl และ Lanxess"],
        status: "ready",
      },
      {
        id: "csr",
        slug: "cs-rubber",
        nameTh: "บริษัท ซี เอส รับเบอร์ อินดัสทรี่ จำกัด",
        nameEn: "CS Rubber Industry Co., Ltd.",
        shortName: "ซี เอส รับเบอร์",
        logo: "/img/affiliate-csr.png",
        website: "https://www.csrubber.co.th/",
        status: "pending",
      },
      {
        id: "unitel",
        slug: "cs-unitel",
        nameTh: "บริษัท ซีเอส ยูนิเทล เทคโนโลยี จำกัด",
        nameEn: "CS Unitel Technology Co., Ltd.",
        shortName: "ซีเอส ยูนิเทล",
        logo: "/img/affiliate-unitel.png",
        website: "https://www.csunitel.co.th/",
        status: "pending",
      },
      {
        id: "mitsufuku",
        slug: "cs-mitsufuku",
        nameTh: "บริษัท ซี เอส มิตซูฟุกุ อิลาสโตเมอร์ จำกัด",
        nameEn: "CS Mitsufuku Elastomer Co., Ltd.",
        shortName: "ซี เอส มิตซูฟุกุ",
        logo: "/img/affiliate-mitsufuku.png",
        website: "https://www.csmitsufuku.co.th/",
        status: "pending",
      },
      {
        id: "csj",
        slug: "csj-rubber-sheet",
        nameTh: "บริษัท ซีเอสเจ รับเบอร์ชีท จำกัด",
        nameEn: "CSJ Rubber Sheet Co., Ltd.",
        shortName: "ซีเอสเจ",
        logo: "/img/affiliate-csj.png",
        website: "https://www.csjrubbersheet.com/home-th/",
        status: "pending",
      },
    ],
  },
  {
    id: "other",
    slug: "other-ventures",
    number: "05",
    nameTh: "ธุรกิจอื่นๆ",
    nameEn: "Other Ventures",
    tagline: "ธุรกิจใหม่ และการลงทุนในอุตสาหกรรมอนาคต",
    description:
      "การลงทุนที่ต่อยอดความแข็งแกร่งของกลุ่ม ครอบคลุมบริการทางการเงิน ระบบสายไฟ เกษตรกรรม อาหาร การออกแบบอุตสาหกรรม และการรักษาความปลอดภัย",
    image: `${IMG}/other.webp`,
    imageAlt: "ธุรกิจอื่นๆ ของกลุ่มเจริญสิน",
    highlights: ["6 บริษัทในกลุ่ม", "การลงทุนในอุตสาหกรรมอนาคต"],
    companies: [
      { id: "ccap", slug: "charoensin-capital", nameTh: "บริษัท เจริญสิน แคปปิตอล จำกัด", nameEn: "Charoensin Capital Co., Ltd.", shortName: "เจริญสิน แคปปิตอล", logo: "/img/affiliate-ccap.png", website: "https://www.ccap.co.th/", status: "pending" },
      { id: "tws", slug: "thai-wiring-system", nameTh: "บริษัท ไทย ไวร์ริ่ง ซิสเต็ม จำกัด", nameEn: "Thai Wiring System Co., Ltd.", shortName: "ไทย ไวร์ริ่ง ซิสเต็ม", logo: "/img/affiliate-tws.png", website: "http://thaiwiring.com/", status: "pending" },
      { id: "caltree", slug: "saeng-burapa-plantation", nameTh: "บริษัท แสงบูรพา แพลนเทชั่น จำกัด", nameEn: "Saeng Burapa Plantation Co., Ltd.", shortName: "แสงบูรพา แพลนเทชั่น", logo: "/img/affiliate-caltree.png", status: "pending" },
      { id: "smartsense", slug: "smart-sense-industrial-design", nameTh: "บริษัท สมาร์ท เซนส์ อินดัสเตรียล ดีไซน์ จำกัด", nameEn: "Smart Sense Industrial Design Co., Ltd.", shortName: "สมาร์ท เซนส์", logo: "/img/affiliate-smartsense.png", status: "pending" },
      { id: "bbest", slug: "b-best-service", nameTh: "บริษัท รักษาความปลอดภัย บี-เบสท์ เซอร์วิส จำกัด", nameEn: "B-Best Service Security Co., Ltd.", shortName: "บี-เบสท์ เซอร์วิส", logo: "/img/affiliate-bbest.png", status: "pending" },
      { id: "chub", slug: "chubs", nameTh: "ชับส์ ไรซ์ เฟิร์ส (CHUB'S RICE FIRST)", nameEn: "CHUB'S RICE FIRST", shortName: "CHUB'S", logo: "/img/affiliate-chub.png", description: "CHUB'S เป็นแบรนด์ในเครือกลุ่มบริษัทเจริญสิน ภายใต้ธุรกิจอื่นๆ ข้อมูลฉบับสมบูรณ์จะเผยแพร่เร็วๆ นี้", status: "pending", pendingLabel: "อยู่ระหว่างอัปเดตข้อมูล" },
    ],
  },
];

// ---------------------------------------------------------------------------
// Page-level content
// ---------------------------------------------------------------------------

const companyCount = businessGroups.reduce((n, g) => n + g.companies.length, 0);

export const businessHero = {
  eyebrow: "Our Businesses",
  title: "ธุรกิจของเรา",
  subtitle:
    "5 กลุ่มธุรกิจที่เชื่อมโยงกันตลอดห่วงโซ่อุตสาหกรรม ขับเคลื่อนด้วยการส่งมอบคุณค่าและการเติบโตอย่างมั่นคง",
  /** Hero 3D cards — one per business group, in group order 01–05 */
  tiles: [
    { number: "01", group: "อสังหาริมทรัพย์", src: `${IMG}/asset-house.webp`, alt: "โครงการบ้านของเจริญสิน แอสเสท", label: "เจริญสิน แอสเสท", caption: "25 โครงการ กว่า 40,000 ห้อง", groupId: "real-estate" },
    { number: "02", group: "ผลิตหนังและรองเท้า", src: `${IMG}/leather.webp`, alt: "โรงฟอกหนัง ซีพีแอล", label: "ซีพีแอล", caption: "ฟอกหนัง สมุทรปราการ", groupId: "leather-footwear" },
    { number: "03", group: "สิ่งทอ", src: `${IMG}/textile.webp`, alt: "ผ้าใยสังเคราะห์ ทีทีเอ็น", label: "ทีทีเอ็น นันวูเว่น โซลูชั่น", caption: "ผ้าใยสังเคราะห์และผ้าสักหลาด", groupId: "non-woven" },
    { number: "04", group: "เคมีภัณฑ์", src: `${IMG}/chemical.webp`, alt: "เม็ดพลาสติกคอมปาวด์ ADB", label: "แอ็พพลาย ดีบี (ADB)", caption: "เข้าตลาด mai ปี 2560", groupId: "chemical" },
    { number: "05", group: "ธุรกิจอื่นๆ", src: `${IMG}/other.webp`, alt: "ธุรกิจอื่นๆ ของกลุ่มเจริญสิน", label: "เจริญสิน แคปปิตอล และอื่นๆ", caption: "6 บริษัท การลงทุนในอุตสาหกรรมอนาคต", groupId: "other" },
  ],
};

export const businessStats: BusinessStat[] = [
  { title: "กลุ่มธุรกิจหลัก", value: businessGroups.length, unit: "กลุ่มธุรกิจ", image: `${IMG}/building.webp`, imageAlt: "อาคารสำนักงานใหญ่กลุ่มเจริญสิน" },
  { title: "บริษัทในเครือ", value: companyCount, unit: "บริษัท", image: `${IMG}/other.webp`, imageAlt: "อุตสาหกรรมและเทคโนโลยีของบริษัทในเครือ" },
  { title: "ห้องพักในความดูแล", value: 40000, suffix: "+", unit: "ห้องพัก", note: "เจริญสิน แอสเสท", image: `${IMG}/asset-condo.webp`, imageAlt: "โครงการอพาร์ตเมนต์ของเจริญสิน แอสเสท" },
  { title: "ลูกค้าธุรกิจทั่วประเทศ", value: 9000, suffix: "+", unit: "ราย", image: `${IMG}/leather.webp`, imageAlt: "สายการผลิตในโรงงานของกลุ่มเจริญสิน" },
];

export const businessManifesto = {
  lead: "เจริญสินขับเคลื่อนธุรกิจด้วยการ",
  words: ["ส่งมอบคุณค่า", "สร้างคุณค่า", "เติบโตอย่างมั่นคง"],
  body: "ดำเนินธุรกิจด้วยการยึดหลัก 4 ข้อสำคัญ เพื่อพัฒนาบุคลากรและกระบวนการทำงานทั้งหมด เพื่อสร้างคุณค่าให้กับสังคม",
};

// ---------------------------------------------------------------------------
// Data access (swap these for WordPress REST fetches later)
// ---------------------------------------------------------------------------

export async function getBusinessGroups(): Promise<BusinessGroup[]> {
  return businessGroups;
}

export async function getBusinessPageData() {
  return {
    hero: businessHero,
    stats: businessStats,
    manifesto: businessManifesto,
    groups: businessGroups,
  };
}

/** Every company with its group, in page order */
export function getAllCompanies(): { company: Company; group: BusinessGroup }[] {
  return businessGroups.flatMap((group) => group.companies.map((company) => ({ company, group })));
}

export function getCompanyBySlug(slug: string) {
  return getAllCompanies().find((e) => e.company.slug === slug);
}

const groupByCompanyId = new Map(getAllCompanies().map((e) => [e.company.id, e.group.id]));

/**
 * Old `?company=` values that still resolve to a current company id —
 * MANWOOD / LUIGI BATANI used to be one combined entry (id `manwood`).
 */
const COMPANY_ALIASES: Record<string, string> = {
  "manwood-luigi-batani": "manwood",
  "manwood-luigi": "manwood",
  "manwood-intertrade": "manwood",
  luigi: "luigi-batani",
  luigibatani: "luigi-batani",
};

/** Current company id for a (possibly legacy) `?company=` value */
export function resolveCompanyId(id: string): string {
  const key = id.trim().toLowerCase();
  return COMPANY_ALIASES[key] ?? key;
}

/**
 * Businesses page URL for a company id: `?company=<id>` opens its tab and
 * `#<group>` scrolls to its group (see BusinessChapter). Unknown ids fall
 * back to the businesses page, at `fallbackGroup` when given.
 */
export function companyHref(id: string, fallbackGroup?: string): string {
  id = resolveCompanyId(id);
  const group = groupByCompanyId.get(id);
  return group ? businessesLink({ company: id, group }) : businessesLink({ group: fallbackGroup });
}

/** The 13 affiliate companies ("บริษัทในเครือ" list), in display order */
const AFFILIATES: { id: string; label: string }[] = [
  { id: "cpl", label: "บมจ. ซีพีแอล กรุ๊ป" },
  { id: "csa", label: "บจก. เจริญสิน แอสเสท" },
  { id: "adb", label: "บมจ. แอ็พพลาย ดีบี" },
  { id: "ttn", label: "บจก. ทีทีเอ็น นันวูเว่น โซลูชั่น" },
  { id: "smn", label: "บจก. ซงเม่า นันวูเว่น" },
  { id: "eagle", label: "บจก. อีเกิ้ล เคมีคอล อินดัสตรี" },
  { id: "csr", label: "บจก. ซีเอส รับเบอร์ อินดัสตรี" },
  { id: "unitel", label: "บจก. ซีเอส ยูนิเทล เทคโนโลยี" },
  { id: "mitsufuku", label: "บจก. ซีเอส มิตซูฟูกุ อีลาสโตเมอร์" },
  { id: "csj", label: "บจก. ซีเอสเจ รับเบอร์ชีท" },
  { id: "manwood", label: "บจก. แมนวูด อินเตอร์เทรด" },
  { id: "tws", label: "บจก. ไทย ไวร์ริ่ง ซิสเต็ม" },
  { id: "ccap", label: "บจก. เจริญสิน แคปปิตอล" },
];

export interface AffiliateLink {
  id: string;
  /** Short Thai legal name — also the i18n key */
  label: string;
  href: string;
  logo: string;
}

/** Affiliate companies with their summary-page link and logo */
export function getAffiliates(): AffiliateLink[] {
  const byId = new Map(getAllCompanies().map((e) => [e.company.id, e.company]));
  return AFFILIATES.map(({ id, label }) => {
    const c = byId.get(id);
    if (!c) throw new Error(`Affiliate ${id} is missing from businessGroups`);
    return { id, label, href: `/businesses/${c.slug}`, logo: c.logo };
  });
}

export interface CompanyPhoto {
  src: string;
  alt: string;
}

/** Main + gallery photos of a company (the group photo when it has none) */
export function companyPhotos(company: Company, group: BusinessGroup): CompanyPhoto[] {
  const photos: CompanyPhoto[] = [
    ...(company.image ? [{ src: company.image, alt: company.nameTh }] : []),
    ...(company.gallery ?? []),
  ];
  if (photos.length === 0) photos.push({ src: group.image, alt: company.nameTh });
  return photos;
}

export type BusinessPageData = Awaited<ReturnType<typeof getBusinessPageData>>;
