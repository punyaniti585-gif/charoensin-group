import type { LanguageCode } from "@/data/languages";
import {
  globalCopy,
  growthMilestones,
  manifesto,
  manifestoStats,
  philosophies,
  philosophyCopy,
  venturesCopy,
} from "@/data/home-data";
import { heroCopy, heroPillars } from "@/components/home/hero-data";

/* ==========================================================================
   Home page dictionary — th / en / zh-CN / zh-TW / ja
   --------------------------------------------------------------------------
   • `th` is built from the existing Thai data files, so the Thai copy has a
     single source of truth. Every other language overrides it key by key.
   • Lookup order (see useHomeCopy): chosen language → English → Thai, so a
     missing line falls back to English and never throws.
   • Arrays are matched by index (stats 4, strengths 3, milestones 3,
     philosophy items 4). Pillars are keyed by business-group id.
   • Translations are a first draft for review by native speakers. Both
     Chinese variants use the group's Chinese name 陳振誠集團 (as on the HQ
     sign) wherever English says "Charoensin" / "Charoensin Group",
     including the giant hero wordmark (hero.display).
   ========================================================================== */

const pillarsTh = Object.fromEntries(heroPillars.map((p) => [p.id, { name: p.nameTh, tagline: p.tagline }]));

/** Countries on the footprint map (lower-case ISO codes, same order as the
    map's country bar). Every figure that says how many countries comes from
    this list, so adding or removing one keeps them in step. */
const countriesTh: Record<string, { name: string; desc: string }> = {
  th: { name: "ไทย", desc: "สำนักงานใหญ่และฐานธุรกิจหลักของกลุ่มเจริญสิน" },
  cn: { name: "จีน", desc: "ตลาดส่งออก" },
  tw: { name: "ไต้หวัน", desc: "ตลาดส่งออก" },
  mm: { name: "พม่า", desc: "ตลาดส่งออก" },
  la: { name: "ลาว", desc: "ตลาดส่งออก" },
  kh: { name: "กัมพูชา", desc: "ตลาดส่งออก" },
  my: { name: "มาเลเซีย", desc: "ตลาดส่งออก" },
  sg: { name: "สิงคโปร์", desc: "ตลาดส่งออก" },
  vn: { name: "เวียดนาม", desc: "ตลาดส่งออก" },
  id: { name: "อินโดนีเซีย", desc: "ตลาดส่งออก" },
  jp: { name: "ญี่ปุ่น", desc: "ตลาดส่งออก" },
  eu: { name: "ยุโรป", desc: "ตลาดส่งออก" },
  us: { name: "อเมริกา", desc: "ตลาดส่งออก" },
};
/** Shown on the map as export regions, not counted as countries */
const REGIONS = ["eu", "us"];
/** Countries on the map including Thailand (11), and its two-digit form for the stats band ("11") */
const COUNTRY_COUNT = Object.keys(countriesTh).filter((k) => !REGIONS.includes(k)).length;
const countryCount2 = String(COUNTRY_COUNT).padStart(2, "0");
/** Countries exported to (without Thailand) */
const EXPORT_COUNT = COUNTRY_COUNT - 1;

const th = {
  hero: {
    script: heroCopy.script,
    /** Giant hero wordmark */
    display: heroCopy.display,
    eyebrow: heroCopy.eyebrow,
    title: heroCopy.title,
    tagline: heroCopy.tagline,
    contact: heroCopy.contactLabel,
    menu: "Menu",
    pillars: pillarsTh as Record<string, { name: string; tagline: string }>,
  },
  manifesto: {
    tag: manifesto.tag,
    title: manifesto.title,
    vision: manifesto.vision,
    story: manifesto.story,
    cta: manifesto.cta.label,
    statsLabel: "สถิติเจริญสิน",
    strengths: [
      { value: "05", label: "เสาหลักอุตสาหกรรม" },
      { value: countryCount2, label: "ประเทศ รวมถึงยุโรปและอเมริกา" },
      { value: "24", label: "บริษัทและแบรนด์ในเครือ" },
    ],
    stats: manifestoStats.map((s) => ({ unit: s.unit, label: s.label, note: s.note })),
  },
  global: {
    eyebrow: globalCopy.eyebrow,
    title: globalCopy.title,
    lead: globalCopy.lead.replace("{n}", String(EXPORT_COUNT)),
    sub: globalCopy.sub,
    growthTitle: globalCopy.growthTitle,
    growthSub: globalCopy.growthSub,
    /** {y} = the milestone year below */
    yearLabel: "ปี พ.ศ. {y}",
    milestones: growthMilestones.map((m) => ({ year: m.year, desc: m.desc })),
    /** Map section (FootprintMap) — country keys are lower-case ISO codes */
    map: {
      label: "แผนที่ฐานธุรกิจและตลาดส่งออกของกลุ่มบริษัทเจริญสิน",
      choose: "เลือกประเทศ",
      zoomIn: "ซูมเข้า",
      zoomOut: "ซูมออก",
      reset: "กลับมุมมองภาพรวม",
      countries: countriesTh,
    },
  },
  philosophy: {
    eyebrow: philosophyCopy.eyebrow,
    title: philosophyCopy.title,
    lead: philosophyCopy.lead,
    items: philosophies.map((p) => ({ title: p.title, desc: p.desc })),
  },
  ventures: {
    eyebrow: venturesCopy.eyebrow,
    title: venturesCopy.title,
    lead: venturesCopy.lead,
    details: "ดูรายละเอียด",
  },
  news: {
    eyebrow: "NEWS & ACTIVITIES",
    title: "ข่าวสารและกิจกรรม",
    sub: "ติดตามความเคลื่อนไหว ประกาศองค์กร และกิจกรรมเพื่อสังคมล่าสุดจากกลุ่มบริษัทเจริญสิน",
    cta: "ดูข่าวสารและกิจกรรมทั้งหมด",
    prev: "ข่าวก่อนหน้า",
    next: "ข่าวถัดไป",
    seeMore: "ดูเพิ่มเติม",
    like: "ถูกใจ",
    comment: "แสดงความคิดเห็น",
    share: "แชร์",
    openFb: "เปิดโพสต์บน Facebook",
  },
};

export type HomeDict = typeof th;

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

const en: DeepPartial<HomeDict> = {
  hero: {
    eyebrow: "Our Businesses",
    title: "Charoensin's 5 Core Business Groups",
    tagline: "Creating value, growing with stability",
    contact: "Contact us",
    menu: "Menu",
    pillars: {
      "real-estate": { name: "Real Estate", tagline: "Residential and commercial development" },
      "leather-footwear": { name: "Leather & Footwear", tagline: "Tanned leather and global safety gear" },
      "non-woven": { name: "Textiles", tagline: "Fibres and non-woven textiles" },
      chemical: { name: "Chemicals & Industry", tagline: "Adhesives, sealants and synthetic rubber" },
      other: { name: "Other Businesses", tagline: "Finance, energy and social enterprise" },
    },
  },
  manifesto: {
    tag: "ABOUT CHAROENSIN GROUP",
    title: "About Charoensin Group",
    vision:
      "Charoensin Group began doing business in Thailand in 1932 as a family business grounded in integrity, honesty and perseverance. Starting out in trading and leather tanning, the Group has since grown and diversified into a wide range of businesses spanning manufacturing, real estate and consumer products, including food and beverage.",
    story:
      "Drawing on long-accumulated experience and expertise, the Group is committed to strengthening its business capabilities, applying technology and innovation, and building partnerships to elevate its products and services — creating value for customers, business partners, employees and society, and driving the organisation toward stable and sustainable growth.",
    cta: "Learn more about us",
    statsLabel: "Charoensin in numbers",
    strengths: [
      { label: "Industrial pillars" },
      { label: "Countries, plus Europe and America" },
      { label: "Companies and brands" },
    ],
    stats: [
      { unit: "years", label: "Established", note: "More than eight decades of stability" },
      { unit: "clients", label: "Our customers", note: "Who trust our products and services" },
      { unit: "people", label: "Our employees", note: "Professionals driving the organisation" },
      { unit: "%", label: "Satisfaction rate", note: "The highest standards of quality and satisfaction" },
    ],
  },
  global: {
    title: "Charoensin Group's Business Base",
    lead: `Exporting from Thailand to ${EXPORT_COUNT} Asian countries, as well as Europe and America`,
    sub: "Connecting partners and distributors across continents to build stability and confidence worldwide.",
    growthTitle: "Growth Across Our Group",
    growthSub: "Steady, sustainable and continuous growth",
    yearLabel: "Year {y}",
    milestones: [
      { year: "2023", desc: "A stable foundation for growth, and restructuring for sustainability" },
      { year: "2024", desc: "Proactive regional market expansion and green innovation" },
      { year: "2025", desc: "A leap toward global growth, driving the circular economy" },
    ],
    map: {
      label: "Map of Charoensin Group's business base and export markets",
      choose: "Choose a country",
      zoomIn: "Zoom in",
      zoomOut: "Zoom out",
      reset: "Reset view",
      countries: {
        th: { name: "Thailand", desc: "Headquarters and the Group's main business base" },
        cn: { name: "China", desc: "Export market" },
        tw: { name: "Taiwan", desc: "Export market" },
        mm: { name: "Myanmar", desc: "Export market" },
        la: { name: "Laos", desc: "Export market" },
        kh: { name: "Cambodia", desc: "Export market" },
        my: { name: "Malaysia", desc: "Export market" },
        sg: { name: "Singapore", desc: "Export market" },
        vn: { name: "Vietnam", desc: "Export market" },
        id: { name: "Indonesia", desc: "Export market" },
        jp: { name: "Japan", desc: "Export market" },
        eu: { name: "Europe", desc: "Export market" },
        us: { name: "America", desc: "Export market" },
      },
    },
  },
  philosophy: {
    eyebrow: "CORE VALUES",
    title: "Core Values",
    lead: "The principles and practices that shape how we work together, delivering lasting value to every sector.",
    items: [
      { title: "Accountability", desc: "We own our work and its results, keep our commitments fully and transparently, and stand behind every decision — building lasting trust with customers, partners and society." },
      { title: "Win-Win Mindset", desc: "We create shared value in every relationship — with customers, partners, our people and society — through fair, supportive collaboration so that everyone grows together securely." },
      { title: "Continuous Improvement", desc: "We keep learning, reviewing and improving the way we work, applying technology and innovation to raise our efficiency and operating standards without pause." },
      { title: "Quality First", desc: "We care about every detail and every step of our work to deliver products and services that are high-quality, up to standard and safe — so customers and consumers can always rely on them." },
    ],
  },
  ventures: {
    title: "Businesses Driving the Future",
    lead: "Creating value in every dimension through the excellence of our flagship businesses and Charoensin partners.",
    details: "View details",
  },
  news: {
    eyebrow: "NEWS & ACTIVITIES",
    title: "News & Activities",
    sub: "Follow the latest updates, corporate announcements and social activities from Charoensin Group.",
    cta: "View all news and activities",
    prev: "Previous news",
    next: "Next news",
    seeMore: "See more",
    like: "Like",
    comment: "Comment",
    share: "Share",
    openFb: "Open post on Facebook",
  },
};

const zhCN: DeepPartial<HomeDict> = {
  hero: {
    eyebrow: "核心业务",
    display: "陳振誠集團",
    title: "陳振誠集團 五大核心业务",
    tagline: "创造价值，稳健成长",
    contact: "联系我们",
    menu: "菜单",
    pillars: {
      "real-estate": { name: "房地产", tagline: "住宅与商业空间开发" },
      "leather-footwear": { name: "皮革与鞋业", tagline: "鞣制皮革与国际安全防护用品" },
      "non-woven": { name: "纺织", tagline: "纤维与无纺布" },
      chemical: { name: "化工与工业", tagline: "胶粘剂、密封胶与合成橡胶" },
      other: { name: "其他业务", tagline: "金融、能源与社会企业" },
    },
  },
  manifesto: {
    tag: "集团简介",
    title: "关于陳振誠集團",
    vision:
      "陳振誠集團自1932年起在泰国开展业务，源自一家坚守道德、诚信与勤奋的家族企业。集团以贸易和制革业起步，此后不断发展壮大，业务拓展至制造业、房地产以及日用品与食品等消费品领域。",
    story:
      "凭借长期积累的经验与专业能力，集团致力于提升业务实力，应用技术与创新，并与合作伙伴携手，不断提升产品与服务水平，为客户、合作伙伴、员工及社会创造价值，推动企业实现稳健、可持续的发展。",
    cta: "了解更多",
    statsLabel: "陳振誠集團数据一览",
    strengths: [
      { label: "产业支柱" },
      { label: "个国家和地区，并覆盖欧洲与美国" },
      { label: "旗下公司与品牌" },
    ],
    stats: [
      { unit: "年", label: "创立至今", note: "逾八十年的稳健根基" },
      { unit: "位", label: "我们的客户", note: "信赖我们产品与服务的客户" },
      { unit: "人", label: "我们的员工", note: "推动企业发展的专业人才" },
      { unit: "%", label: "满意度", note: "最高的质量与满意度标准" },
    ],
  },
  global: {
    eyebrow: "全球业务网络",
    title: "陳振誠集團业务版图",
    lead: `从泰国出口至亚洲${EXPORT_COUNT}个国家和地区，以及欧洲和美国`,
    sub: "连接跨洲的合作伙伴与经销商，在国际上建立稳定与信任。",
    growthTitle: "集团业务增长概览",
    growthSub: "稳健、可持续的持续增长",
    yearLabel: "{y}年",
    milestones: [
      { desc: "稳定增长的根基，并为可持续发展调整结构" },
      { desc: "积极拓展区域市场，发展绿色创新" },
      { desc: "迈向国际的跨越式增长目标，推动循环经济" },
    ],
    map: {
      label: "陳振誠集團业务基地与出口市场地图",
      choose: "选择国家",
      zoomIn: "放大",
      zoomOut: "缩小",
      reset: "重置视图",
      countries: {
        th: { name: "泰国", desc: "集团总部与核心业务基地" },
        cn: { name: "中国", desc: "出口市场" },
        tw: { name: "台湾", desc: "出口市场" },
        mm: { name: "缅甸", desc: "出口市场" },
        la: { name: "老挝", desc: "出口市场" },
        kh: { name: "柬埔寨", desc: "出口市场" },
        my: { name: "马来西亚", desc: "出口市场" },
        sg: { name: "新加坡", desc: "出口市场" },
        vn: { name: "越南", desc: "出口市场" },
        id: { name: "印度尼西亚", desc: "出口市场" },
        jp: { name: "日本", desc: "出口市场" },
        eu: { name: "欧洲", desc: "出口市场" },
        us: { name: "美国", desc: "出口市场" },
      },
    },
  },
  philosophy: {
    eyebrow: "核心价值观",
    title: "企业价值观",
    lead: "凝聚协作的理念与行为准则，为各方创造长久价值。",
    items: [
      { title: "对工作成果负责", desc: "主动承担工作及其成果，完整、透明地兑现承诺，并为每一项决定负责，与客户、合作伙伴及社会建立长久信任。" },
      { title: "互利共赢", desc: "在与客户、合作伙伴、员工及社会的每一段关系中共创价值，以公平、互助的合作实现共同、稳健的成长。" },
      { title: "持续改进", desc: "不断学习、检视并改进工作方式，应用技术与创新，持续提升效率与运营标准。" },
      { title: "品质第一", desc: "关注每个细节与每个工作环节，提供优质、合规且安全的产品与服务，让客户与消费者始终放心信赖。" },
    ],
  },
  ventures: {
    eyebrow: "旗舰业务",
    title: "驱动未来的业务",
    lead: "通过旗舰业务与陳振誠集團合作伙伴的卓越表现，在各个层面共创价值。",
    details: "查看详情",
  },
  news: {
    eyebrow: "最新动态",
    title: "新闻与活动",
    sub: "关注陳振誠集團的最新动态、企业公告与社会公益活动。",
    cta: "查看全部新闻与活动",
    prev: "上一条",
    next: "下一条",
    seeMore: "查看更多",
    like: "赞",
    comment: "评论",
    share: "分享",
    openFb: "在 Facebook 上查看帖子",
  },
};

const zhTW: DeepPartial<HomeDict> = {
  hero: {
    eyebrow: "核心事業",
    display: "陳振誠集團",
    title: "陳振誠集團 五大核心事業",
    tagline: "創造價值，穩健成長",
    contact: "聯絡我們",
    menu: "選單",
    pillars: {
      "real-estate": { name: "不動產", tagline: "住宅與商業空間開發" },
      "leather-footwear": { name: "皮革與鞋業", tagline: "鞣製皮革與國際安全防護用品" },
      "non-woven": { name: "紡織", tagline: "纖維與不織布" },
      chemical: { name: "化工與工業", tagline: "黏著劑、密封膠與合成橡膠" },
      other: { name: "其他事業", tagline: "金融、能源與社會企業" },
    },
  },
  manifesto: {
    tag: "集團簡介",
    title: "關於陳振誠集團",
    vision:
      "陳振誠集團自1932年起在泰國經營事業，源自一家堅守道德、誠信與勤奮的家族企業。集團以貿易與製革業起步，此後持續發展壯大，事業拓展至製造業、不動產以及日用品與食品等消費品領域。",
    story:
      "憑藉長期累積的經驗與專業能力，集團致力於提升事業實力，導入技術與創新，並與合作夥伴攜手，持續提升產品與服務，為客戶、合作夥伴、員工及社會創造價值，推動企業邁向穩健且永續的成長。",
    cta: "了解更多",
    statsLabel: "陳振誠集團數據一覽",
    strengths: [
      { label: "產業支柱" },
      { label: "個國家和地區，並涵蓋歐洲與美國" },
      { label: "旗下公司與品牌" },
    ],
    stats: [
      { unit: "年", label: "創立至今", note: "逾八十年的穩健根基" },
      { unit: "位", label: "我們的客戶", note: "信賴我們產品與服務的客戶" },
      { unit: "人", label: "我們的員工", note: "推動企業發展的專業人才" },
      { unit: "%", label: "滿意度", note: "最高的品質與滿意度標準" },
    ],
  },
  global: {
    eyebrow: "全球事業網絡",
    title: "陳振誠集團事業版圖",
    lead: `從泰國出口至亞洲${EXPORT_COUNT}個國家和地區，以及歐洲和美國`,
    sub: "連結跨洲的合作夥伴與經銷商，在國際間建立穩定與信任。",
    growthTitle: "集團事業成長概覽",
    growthSub: "穩健、永續的持續成長",
    yearLabel: "{y}年",
    milestones: [
      { desc: "穩定成長的根基，並為永續發展調整結構" },
      { desc: "積極拓展區域市場，發展綠色創新" },
      { desc: "邁向國際的跨越式成長目標，推動循環經濟" },
    ],
    map: {
      label: "陳振誠集團事業基地與出口市場地圖",
      choose: "選擇國家",
      zoomIn: "放大",
      zoomOut: "縮小",
      reset: "重設檢視",
      countries: {
        th: { name: "泰國", desc: "集團總部與核心事業基地" },
        cn: { name: "中國", desc: "出口市場" },
        tw: { name: "台灣", desc: "出口市場" },
        mm: { name: "緬甸", desc: "出口市場" },
        la: { name: "寮國", desc: "出口市場" },
        kh: { name: "柬埔寨", desc: "出口市場" },
        my: { name: "馬來西亞", desc: "出口市場" },
        sg: { name: "新加坡", desc: "出口市場" },
        vn: { name: "越南", desc: "出口市場" },
        id: { name: "印尼", desc: "出口市場" },
        jp: { name: "日本", desc: "出口市場" },
        eu: { name: "歐洲", desc: "出口市場" },
        us: { name: "美國", desc: "出口市場" },
      },
    },
  },
  philosophy: {
    eyebrow: "核心價值觀",
    title: "企業價值觀",
    lead: "凝聚協作的理念與行為準則，為各方創造長久價值。",
    items: [
      { title: "對工作成果負責", desc: "主動承擔工作及其成果，完整、透明地兌現承諾，並為每一項決定負責，與客戶、合作夥伴及社會建立長久信任。" },
      { title: "互利共贏", desc: "在與客戶、合作夥伴、員工及社會的每一段關係中共創價值，以公平、互助的合作實現共同、穩健的成長。" },
      { title: "持續改善", desc: "不斷學習、檢視並改善工作方式，導入技術與創新，持續提升效率與營運標準。" },
      { title: "品質第一", desc: "關注每個細節與每個工作環節，提供優質、合乎標準且安全的產品與服務，讓客戶與消費者始終安心信賴。" },
    ],
  },
  ventures: {
    eyebrow: "旗艦事業",
    title: "驅動未來的事業",
    lead: "透過旗艦事業與陳振誠集團合作夥伴的卓越表現，在各個層面共創價值。",
    details: "查看詳情",
  },
  news: {
    eyebrow: "最新動態",
    title: "新聞與活動",
    sub: "關注陳振誠集團的最新動態、企業公告與社會公益活動。",
    cta: "查看全部新聞與活動",
    prev: "上一則",
    next: "下一則",
    seeMore: "查看更多",
    like: "讚",
    comment: "留言",
    share: "分享",
    openFb: "在 Facebook 上查看貼文",
  },
};

const ja: DeepPartial<HomeDict> = {
  hero: {
    eyebrow: "事業紹介",
    title: "チャルンシン・グループの5つの中核事業",
    tagline: "価値を創造し、着実に成長する",
    contact: "お問い合わせ",
    menu: "メニュー",
    pillars: {
      "real-estate": { name: "不動産", tagline: "住宅・商業施設の開発" },
      "leather-footwear": { name: "皮革・履物", tagline: "なめし革と国際基準の安全用品" },
      "non-woven": { name: "繊維", tagline: "繊維と不織布" },
      chemical: { name: "化学・工業", tagline: "接着剤・シーリング材・合成ゴム" },
      other: { name: "その他の事業", tagline: "金融・エネルギー・社会貢献事業" },
    },
  },
  manifesto: {
    tag: "企業情報",
    title: "チャルンシン・グループについて",
    vision:
      "チャルンシン・グループは、1932年にタイで事業を開始しました。徳義、誠実さ、勤勉を重んじる家族経営から出発し、商業と製革業を起点に、製造業、不動産、日用品・食品などの消費財へと多角的に事業を広げてきました。",
    story:
      "長年にわたり培ってきた経験と専門性を活かし、事業基盤の強化、技術とイノベーションの活用、パートナーとの協業を通じて製品とサービスの価値を高め、お客様、取引先、従業員、そして社会に価値を提供するとともに、安定的かつ持続的な成長を目指しています。",
    cta: "詳しく見る",
    statsLabel: "数字で見るチャルンシン",
    strengths: [
      { label: "産業分野" },
      { label: "か国、さらに欧州・米国" },
      { label: "グループ企業・ブランド" },
    ],
    stats: [
      { unit: "年", label: "創業から", note: "80年以上にわたる安定の基盤" },
      { unit: "社", label: "お客様", note: "製品とサービスを信頼いただいているお客様" },
      { unit: "名", label: "従業員", note: "組織を支えるプロフェッショナル" },
      { unit: "%", label: "顧客満足度", note: "最高水準の品質と満足度" },
    ],
  },
  global: {
    eyebrow: "グローバルネットワーク",
    title: "チャルンシン・グループの事業拠点",
    lead: `タイからアジア${EXPORT_COUNT}か国、さらにヨーロッパとアメリカへ輸出しています`,
    sub: "大陸を越えてパートナーと販売代理店を結び、国際的な安定と信頼を築いています。",
    growthTitle: "グループ事業の成長",
    growthSub: "着実で持続的な成長",
    yearLabel: "{y}年",
    milestones: [
      { desc: "安定した成長基盤の確立と、持続可能性に向けた構造改革" },
      { desc: "地域市場への積極的な展開とグリーンイノベーションの推進" },
      { desc: "グローバルへの飛躍的成長と循環型経済の推進" },
    ],
    map: {
      label: "チャルンシン・グループの事業拠点と輸出市場の地図",
      choose: "国を選択",
      zoomIn: "拡大",
      zoomOut: "縮小",
      reset: "表示をリセット",
      countries: {
        th: { name: "タイ", desc: "本社およびグループの中核事業拠点" },
        cn: { name: "中国", desc: "輸出市場" },
        tw: { name: "台湾", desc: "輸出市場" },
        mm: { name: "ミャンマー", desc: "輸出市場" },
        la: { name: "ラオス", desc: "輸出市場" },
        kh: { name: "カンボジア", desc: "輸出市場" },
        my: { name: "マレーシア", desc: "輸出市場" },
        sg: { name: "シンガポール", desc: "輸出市場" },
        vn: { name: "ベトナム", desc: "輸出市場" },
        id: { name: "インドネシア", desc: "輸出市場" },
        jp: { name: "日本", desc: "輸出市場" },
        eu: { name: "ヨーロッパ", desc: "輸出市場" },
        us: { name: "アメリカ", desc: "輸出市場" },
      },
    },
  },
  philosophy: {
    eyebrow: "コアバリュー",
    title: "企業価値観",
    lead: "協働を支える考え方と行動指針。あらゆる分野に持続的な価値をお届けします。",
    items: [
      { title: "成果への責任", desc: "自らの仕事と成果に責任を持ち、約束を誠実かつ透明に果たし、すべての判断に責任を負うことで、お客様、取引先、社会との揺るぎない信頼を築きます。" },
      { title: "Win-Winの精神", desc: "お客様、取引先、従業員、社会とのあらゆる関係において価値を共創し、公正で支え合う協力を通じて、すべての関係者が共に着実に成長することを目指します。" },
      { title: "継続的改善", desc: "常に学び、見直し、仕事の進め方を改善し続けます。技術とイノベーションを活用し、効率と業務水準を絶えず高めていきます。" },
      { title: "品質第一", desc: "細部とすべての工程に心を配り、高品質で基準を満たし、安全な製品とサービスを提供することで、お客様と消費者に常に信頼していただけるよう努めます。" },
    ],
  },
  ventures: {
    eyebrow: "フラッグシップ事業",
    title: "未来を動かす事業",
    lead: "旗艦事業とチャルンシンのパートナー企業の卓越性を通じて、あらゆる面で価値を共創します。",
    details: "詳細を見る",
  },
  news: {
    eyebrow: "ニュース",
    title: "ニュース・活動",
    sub: "チャルンシン・グループの最新情報、企業からのお知らせ、社会貢献活動をご覧ください。",
    cta: "すべてのニュース・活動を見る",
    prev: "前へ",
    next: "次へ",
    seeMore: "もっと見る",
    like: "いいね！",
    comment: "コメント",
    share: "シェア",
    openFb: "Facebookで投稿を見る",
  },
};

export const homeDict: { th: HomeDict } & Partial<Record<LanguageCode, DeepPartial<HomeDict>>> = {
  th,
  en,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  ja,
};
