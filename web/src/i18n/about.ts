import type { LanguageCode } from "@/data/languages";
import {
  aboutHeroData,
  aboutV2Data,
  coreValuesData,
  historyTimelineData,
  leadershipData,
  visionAndMissionData,
} from "@/data/about-data";

/* ==========================================================================
   About page (V.2) dictionary — th / en / zh-CN / zh-TW / ja
   --------------------------------------------------------------------------
   • `th` is built from src/data/about-data.ts, so the Thai copy keeps a
     single source of truth. Every other language overrides it key by key.
   • Lookup order (see useAboutCopy): chosen language → English → Thai.
   • Arrays merge by index (timeline steps, mission 6, values 4, conduct 5,
     board rows). zh / ja omit people's names, so they fall back to the
     English romanisation — Thai names are never given invented Chinese or
     Japanese renderings.
   • Translations and name romanisations are a first draft for review.
     Both Chinese variants use 陳振誠集團 for "Charoensin Group".
   ========================================================================== */

const { vision, mission } = visionAndMissionData;
const { codeOfConduct } = coreValuesData;
const L = leadershipData;
const chair = visionAndMissionData.chairmanMessage;

/** Timeline steps: real "content" rows from 2488 on that have a numeric year */
const timelineRows = historyTimelineData.rows.filter(
  (r) => r.type === "content" && /^\d+$/.test(r.yearNumber ?? "") && Number(r.yearNumber) >= aboutV2Data.timelineFrom,
);

const th = {
  meta: { pageLabel: "เกี่ยวกับเรา" },
  nav: {
    label: "เลือกหมวด",
    views: {
      history: "ประวัติความเป็นมา",
      vision: "วิสัยทัศน์ พันธกิจ และค่านิยม",
      leadership: "ผู้นำของเรา",
    },
    short: { history: "ประวัติ", vision: "วิสัยทัศน์", leadership: "ผู้นำ" },
  },
  hero: {
    kicker: aboutHeroData.historyKicker,
    title: aboutHeroData.historyTitle,
    brand: "Charoensin",
    since: "ตั้งแต่ พ.ศ. 2475",
    intro: aboutHeroData.historyIntro,
    imageAlt: historyTimelineData.banner.imageAlt,
    scroll: "เลื่อนเพื่อชมเส้นทาง",
  },
  timeline: {
    kicker: "เส้นทางแห่งการเติบโต",
    title: "จากโรงงานฟอกหนัง สู่กลุ่มธุรกิจชั้นนำ",
    eraLabel: "พ.ศ.",
    steps: timelineRows.map((r) => ({ title: r.title ?? "", description: r.description ?? "" })),
  },
  vision: {
    number: vision.number,
    kicker: vision.titleEn,
    title: vision.title,
    lead: vision.lead,
    imageAlt: vision.imageCaption,
    eyebrow: "VISION",
    aiBadge: "ภาพ AI",
    scrollCue: "เลื่อนลงสู่พันธกิจ",
  },
  mission: {
    number: mission.number,
    kicker: mission.titleEn,
    title: mission.title,
    hint: "ชี้หรือแตะแต่ละส่วนของวงกลมเพื่อเปิดดูรายละเอียด",
    showAll: "เปิดดูทั้งหมด",
    items: mission.items.map((m) => m.text),
  },
  values: {
    number: coreValuesData.number,
    kicker: coreValuesData.titleEn,
    title: coreValuesData.title,
    subtitle: coreValuesData.subtitle,
    intro: coreValuesData.intro,
    photoCaption: coreValuesData.oldPhotoCaption,
    items: coreValuesData.values.map((v) => ({ title: v.title, titleEn: v.titleEn, description: v.description })),
  },
  conduct: {
    eyebrow: codeOfConduct.eyebrow,
    title: codeOfConduct.title,
    titleEn: codeOfConduct.titleEn,
    description: codeOfConduct.description,
    linkText: codeOfConduct.linkText,
    principlesTitle: "หลักจรรยาบรรณ 5 ประการ",
    principles: aboutV2Data.conductPrinciples.map((p) => ({ title: p.title, text: p.text })),
  },
  chairman: {
    kicker: "Message from the Honorary Chairman",
    title: chair.title,
    name: chair.name,
    role: chair.role,
    paragraphs: chair.paragraphs,
  },
  board: {
    kicker: L.titleEn,
    title: "คณะกรรมการและคณะที่ปรึกษา",
    subtitle: L.subtitle,
    chairmanLabel: "ประธานกลุ่มเจริญสิน",
    boardLabel: "คณะกรรมการบริษัท",
    advisorsLabel: "คณะที่ปรึกษา",
    advisorsDescription: L.advisorsDescription,
    chairman: { name: L.groupChairman.name, role: L.groupChairman.role, bio: L.groupChairman.bio ?? "" },
    vice: L.viceChairmen.map((p) => ({ name: p.name, role: p.role, bio: p.bio ?? "" })),
    directors: L.executiveDirectors.map((p) => ({ name: p.name, role: p.role })),
    advisors: L.advisors.map((p) => ({ name: p.name, role: p.role, desc: p.desc ?? "" })),
  },
};

export type AboutDict = typeof th;

/** Deep-partial override shape for the other languages */
type Over<T> = T extends string
  ? string
  : T extends readonly (infer U)[]
    ? Over<U>[]
    : T extends object
      ? { [K in keyof T]?: Over<T[K]> }
      : T;

/* ---------------- English (also the fallback for every other language) ---------------- */
const en: Over<AboutDict> = {
  meta: { pageLabel: "About Us" },
  nav: {
    label: "Choose a section",
    views: { history: "Our History", vision: "Vision, Mission and Values", leadership: "Our Leadership" },
    short: { history: "History", vision: "Vision", leadership: "Leadership" },
  },
  hero: {
    kicker: "Our History",
    since: "Since 1932",
    intro:
      "Charoensin Group began doing business in Thailand in 1932, founded by a Chinese-Thai family with deep expertise in trade. The first generation held to virtue, honesty, perseverance and determination as the foundation on which the business has been built and developed ever since.",
    imageAlt: "Archival black-and-white photo of the original Charoensin factory buildings",
    scroll: "Scroll through our journey",
  },
  timeline: {
    kicker: "A path of growth",
    title: "From a tannery to a leading business group",
    eraLabel: "Year",
    steps: [
      {
        title: "The first tannery",
        description:
          "In 1945 Charoensin founded its first tannery as a family business — a milestone that laid foundations for Thai manufacturing. Under the second generation the business grew steadily and moved into finished footwear with two well-known brands: Manwood, known for durable formal leather shoes, and Pangolin, renowned for high-quality safety footwear. The group went on to expand into related industries such as synthetic fibres, chemicals, rubber and consumer goods, and successfully entered overseas markets.",
      },
      {
        title: "Pangolin Safety",
        description:
          "Pangolin Safety Co., Ltd. was founded to manufacture and distribute a full range of personal protective equipment to international standards.",
      },
      {
        title: "Safety footwear factory",
        description:
          "Safety Footwear Co., Ltd. was founded with registered capital of 10 million baht. In 2002 production capacity was expanded to support business growth, and the business moved into safety helmets, adding a helmet production line under the Pangolin brand. In 2011 Pangolin Safety Products Co., Ltd. was founded with registered capital of 20 million baht, and in 2017 it merged into CPL Group Public Company Limited through a transfer of its entire business.",
      },
      {
        title: "Charoensin Asset",
        description:
          "Charoensin Asset Co., Ltd. was founded, starting with rental rooms. Its first project, Charoensin Thani Bang Pu (the Sam Huang project), served people on low incomes and employees of the Bangpoo Industrial Estate. It grew into services for large residential communities in several provinces, such as Samut Prakan, Chonburi, Chachoengsao and Phuket, as well as property for sale and hotels and serviced apartments.",
      },
      {
        title: "CPL Group (Public)",
        description:
          "Becoming a public company: the Charoensin tannery listed on the Stock Exchange of Thailand as CPL Group Public Company Limited — a turning point that reflected its readiness to take the business to an international level.",
      },
      {
        title: "International standards",
        description:
          "Group companies hold internationally recognised standards, including ISO 9001:2015 (quality management), ISO 14001:2004 (environmental management) and ISO/TS 16949 (automotive quality management).",
      },
      {
        title: "Applied DB (ADB)",
        description:
          "Applied DB Public Company Limited (ADB) was officially established as a collaboration between Applied Chemical Industry Co., Ltd. and D.B. Chemical Industrial Co., Ltd. Its core business is the manufacture and sale of PVC compounds, industrial adhesives, sealants and related products.",
      },
    ],
  },
  vision: {
    kicker: "Corporate Vision",
    title: "Vision",
    lead: "To be a leading organisation that grows steadily, driven by innovation and modern management, and always ready for a rapidly changing world.",
    imageAlt: "Charoensin Group vision",
    aiBadge: "AI image",
    scrollCue: "Scroll to our mission",
  },
  mission: {
    kicker: "Corporate Mission",
    title: "Mission",
    hint: "Point to or tap each part of the wheel to reveal its details",
    showAll: "Show all",
    items: [
      "Drive innovation and modern technology to strengthen our competitiveness.",
      "Build efficient, transparent and flexible management that supports steady growth.",
      "Stay ready to adapt to a rapidly changing world.",
      "Raise the quality of our products, services and processes to international standards.",
      "Invest with vision in diverse businesses for long-term strength.",
      "Develop our people and culture to grow with change.",
    ],
  },
  values: {
    kicker: "Our Core Values",
    title: "The Charoensin Way of Working",
    subtitle:
      "Four values passed down through generations — the principles that guide our business and have kept us growing steadily for more than 90 years.",
    intro: "These values have been woven into the way our executives and employees at every level work, together with governance-based management, to strengthen efficiency, effectiveness and success in every dimension of the business.",
    photoCaption: "Archival photo of the group's early staff and pioneers",
    items: [
      { title: "Integrity", description: "Charoensin Group holds integrity as a fundamental principle required at every level of operations — among executives, employees and business partners alike. Every activity must rest on correctness, fairness and transparency, the foundation for a strong corporate culture that builds mutual trust and leads to lasting, long-term cooperation." },
      { title: "Humility", description: "Humility is a quality the organisation values, because it earns respect and affection from people around us, inside and outside the company. Every employee should act with courtesy, honour others and listen with an open mind, building good relationships and enabling willing, highly effective teamwork." },
      { title: "Perseverance", description: "In a business world full of challenges, perseverance is a quiet and valuable strength that lets our people face obstacles steadily, however difficult the situation. Keeping a steady mind and never giving up is what ultimately carries us past every problem, and it reflects an organisation that does not yield to hardship." },
      { title: "Unity", description: "Unity is the foundation of the organisation's stability and growth. Working closely, like a family, can be challenging, but by opening our minds, accepting different views and forgiving one another we foster real understanding and cooperation. Unity born of mutual respect and acceptance becomes the force that moves the organisation forward, steadily and sustainably." },
    ],
  },
  conduct: {
    eyebrow: "Governance and transparency",
    title: "Code of Business Conduct",
    description:
      "Charoensin Group is committed to doing business responsibly, transparently and fairly in line with international governance principles, treating every stakeholder equally.",
    linkText: "Download the full code of conduct",
    principlesTitle: "Five principles of conduct",
    principles: [
      { title: "Honest and transparent", text: "We do business with integrity and disclose accurate, complete and verifiable information." },
      { title: "Against corruption", text: "We never solicit, accept or offer bribes in any form, and we strictly follow the law." },
      { title: "Fair to partners and customers", text: "We compete freely and fairly, honour our contracts and protect trade secrets." },
      { title: "Respect for people", text: "We treat everyone equally, keep our workplaces safe and help our staff grow." },
      { title: "Responsible to society and the environment", text: "We reduce our environmental impact and create lasting value for communities." },
    ],
  },
  chairman: {
    title: "Message from the Honorary Chairman",
    name: "Dr. Thanong Bidaya",
    role: "Honorary Chairman",
    paragraphs: [
      "Charoensin Group grew from foundations of honesty, diligence and a commitment to creating value for Thai society. Over more than nine decades we have shown that we can adapt and stand firm through economic and social change.",
      "In today's more challenging and complex business world, we hold to the working philosophy handed down to us while embracing innovation, technology and modern management — moving every part of our business forward sustainably, from property, leather and footwear to textiles, chemicals and new investments.",
      "I am confident that through the cooperation of our board, executives and every employee, and the valued support of our partners and customers, Charoensin Group will continue to grow strongly and create shared value for Thai society.",
    ],
  },
  board: {
    kicker: "Leadership Team",
    title: "Board of Directors and Advisors",
    subtitle:
      "The directors and executives of Charoensin Group — people of expertise and experience who together drive the organisation into the future.",
    chairmanLabel: "Chairman of Charoensin Group",
    boardLabel: "Board of Directors",
    advisorsLabel: "Advisory Board",
    advisorsDescription:
      "Distinguished national experts in the environment, security, strategy, law and internal audit, advising us on transparent and effective management.",
    chairman: { name: "Rattanachai Wongcharoensin", role: "Group Chairman, Charoensin Group", bio: "" },
    vice: [
      { name: "Thawatchai Wongcharoensin", role: "Vice Chairman", bio: "" },
      { name: "Manit Wongcharoensin", role: "Vice Chairman", bio: "" },
      { name: "Wiwat Wongcharoensin", role: "Vice Chairman / Chief Executive Officer", bio: "" },
    ],
    directors: [
      { name: "Nutnapa Wongcharoensin", role: "Executive Director" },
      { name: "Dr. Kitichai Wongcharoensin", role: "Executive Director" },
      { name: "Puvasith Wongcharoensin", role: "Chief Finance Officer" },
      { name: "Wuttichai Wongcharoensin", role: "Executive Director" },
      { name: "Suwatchai Wongcharoensin", role: "Executive Director" },
      { name: "Natthakit Wongcharoensin", role: "Executive Director" },
      { name: "Dr. Itsara Wongcharoensin", role: "Executive Director" },
    ],
    advisors: [
      { name: "Dr. Kasemsun Chinnavaso", role: "Advisor", desc: "A national expert in the environment and natural resource management." },
      { name: "Pol. Gen. Damrongsak Kittiprapas", role: "Advisor", desc: "Former Commissioner-General of the Royal Thai Police, expert in security, public administration and governance." },
      { name: "Asst.Prof.Gen. Ruj Kasiwut, Ph.D.", role: "Advisor", desc: "An expert in strategy, planning and organisational innovation." },
      { name: "Sirat Tamsakul", role: "Advisor", desc: "An expert in business law, international trade and corporate governance." },
      { name: "Wijarn Phadungwithi", role: "Advisor", desc: "An expert in finance, accounting and internal audit." },
      { name: "Chalalai Suksathit", role: "Advisor", desc: "An expert in people development, corporate culture and human resource management." },
    ],
  },
};

/* ---------------- Simplified Chinese ---------------- */
const zhCN: Over<AboutDict> = {
  meta: { pageLabel: "关于我们" },
  nav: {
    label: "选择栏目",
    views: { history: "发展历程", vision: "愿景、使命与价值观", leadership: "领导团队" },
    short: { history: "历程", vision: "愿景", leadership: "领导" },
  },
  hero: {
    kicker: "发展历程",
    brand: "陳振誠集團",
    since: "始于 1932 年",
    intro:
      "陳振誠集團自 1932 年起在泰国开展业务，源于一个精于经商的华裔家族。第一代家族领导人秉持德行、诚信、勤奋与坚定的信念，以此为根基，持续创建并发展事业。",
    imageAlt: "陳振誠集團早期工厂建筑的黑白历史照片",
    scroll: "向下滚动，回顾我们的历程",
  },
  timeline: {
    kicker: "成长之路",
    title: "从制革厂到领先的企业集团",
    eraLabel: "年份",
    steps: [
      {
        title: "创立制革厂",
        description:
          "1945 年，集团以家族企业形式创办了第一家制革厂，为泰国制造业的发展奠定了重要基础。在第二代的努力下，事业稳步成长，并进入成品鞋领域，拥有两大知名品牌：以耐穿正装皮鞋见长的 Manwood，以及以高品质安全鞋闻名的 Pangolin。此后，集团进一步拓展至合成纤维、化工、橡胶及消费品等相关产业，并成功进入海外市场。",
      },
      { title: "Pangolin 安全用品", description: "成立 Pangolin Safety 有限公司，生产并销售符合国际标准的全系列个人防护装备。" },
      {
        title: "创建安全鞋工厂",
        description:
          "成立安全鞋有限公司，注册资本 1,000 万泰铢。2002 年扩大产能以支持业务增长，并拓展至安全帽领域，增设 Pangolin 品牌安全帽生产线。2011 年成立 Pangolin Safety Products 有限公司，注册资本 2,000 万泰铢；2017 年通过整体业务转让并入 CPL Group 大众有限公司。",
      },
      {
        title: "陳振誠资产",
        description:
          "成立陳振誠资产有限公司，以出租房业务起步。首个项目为邦浦 Charoensin Thani（三环项目），服务低收入人群及邦浦工业区员工，其后发展为大型住宅社区服务，覆盖北榄、春武里、北柳、普吉等多个府，并涉足出售型房地产以及酒店和服务式公寓业务。",
      },
      {
        title: "CPL 集团（大众公司）",
        description:
          "迈向大众公司：集团制革厂以 CPL Group 大众有限公司之名在泰国证券交易所上市，这一重要转折体现了企业迈向国际化的准备。",
      },
      {
        title: "国际标准",
        description:
          "集团旗下企业重视国际标准，包括 ISO 9001:2015 质量管理体系、ISO 14001:2004 环境管理体系，以及 ISO/TS 16949 汽车行业质量管理体系。",
      },
      {
        title: "Applied DB（ADB）",
        description:
          "Applied DB 大众有限公司（ADB）在 Applied Chemical Industry 有限公司与 D.B. Chemical Industrial 有限公司的合作下正式成立，主营 PVC 塑料粒料、工业胶黏剂、填缝密封产品及相关产品的生产与销售。",
      },
    ],
  },
  vision: {
    kicker: "企业愿景",
    title: "愿景",
    lead: "致力于成为稳健成长的领先企业，以创新与现代化管理为驱动，随时应对瞬息万变的世界。",
    imageAlt: "陳振誠集團愿景",
    aiBadge: "AI 生成图像",
    scrollCue: "向下滚动查看使命",
  },
  mission: {
    kicker: "企业使命",
    title: "使命",
    hint: "指向或轻触圆环的各部分以展开详情",
    showAll: "全部展开",
    items: [
      "推动创新与现代科技，提升竞争力。",
      "建立高效、透明、灵活的管理体系，支撑稳健成长。",
      "时刻准备适应快速变化的世界。",
      "将产品、服务与工作流程提升至国际标准。",
      "以远见投资多元业务，打造长期竞争力。",
      "培养人才与企业文化，与变化共同成长。",
    ],
  },
  values: {
    kicker: "核心价值观",
    title: "陳振誠集團的工作理念",
    subtitle: "代代相传的四项价值，是我们的精神支柱与经营准则，支撑集团稳健发展逾 90 年。",
    intro: "这些价值观已融入各级管理层与员工的工作方式，并与遵循公司治理原则的管理相结合，以提升业务各方面的效率、效能与成功。",
    photoCaption: "集团早期员工与创业先驱的历史照片",
    items: [
      { title: "诚信", description: "集团将诚信视为各层面运营的基本原则，无论是管理层、员工还是商业伙伴。一切活动都必须建立在正确、公平与透明的基础之上，这是打造坚实企业文化、增进彼此信任、实现长期可持续合作的重要基石。" },
      { title: "谦逊", description: "谦逊是组织所重视的品质，因为它能赢得组织内外人士的尊重与喜爱。每位员工都应以礼待人、尊重他人、虚心倾听，以增进良好关系，促进积极高效的团队协作。" },
      { title: "坚韧", description: "在充满挑战的商业世界中，坚韧是一种宝贵而沉静的力量，让员工无论处境多艰难都能稳健面对困难。保持坚定的心态、不畏阻碍，终将克服一切问题，也体现了组织不向困难低头的精神。" },
      { title: "团结", description: "团结是组织稳定与成长的基石。虽然家人般亲近的工作方式可能带来挑战，但只要敞开心扉、接纳不同意见并相互包容，就能促成真正的理解与合作。源于相互尊重与接纳的团结，将成为推动组织稳健、可持续前进的力量。" },
    ],
  },
  conduct: {
    eyebrow: "公司治理与透明",
    title: "商业道德与合作伙伴准则",
    titleEn: "Code of Conduct & Corporate Governance",
    description: "陳振誠集團致力于按照国际公司治理原则，以负责、透明、公平的方式经营，平等对待所有利益相关方。",
    linkText: "下载完整商业道德准则",
    principlesTitle: "五项道德原则",
    principles: [
      { title: "诚信透明", text: "诚实经营，披露准确、完整、可核查的信息。" },
      { title: "反腐倡廉", text: "不索取、不收受、不提供任何形式的贿赂，严格遵守法律。" },
      { title: "公平对待伙伴与客户", text: "自由公平竞争，信守合约，保护商业机密。" },
      { title: "尊重人权，关爱员工", text: "平等对待每一个人，保障安全，促进员工成长。" },
      { title: "对社会与环境负责", text: "减少环境影响，与社区共创可持续价值。" },
    ],
  },
  chairman: {
    kicker: "Message from the Honorary Chairman",
    title: "名誉主席致辞",
    role: "名誉主席",
    paragraphs: [
      "陳振誠集團植根于诚信、勤勉与为泰国社会创造价值的信念。九十多年来，我们证明了自身在经济与社会变迁中灵活应变、屹立不倒的能力。",
      "在商业环境日益复杂、充满挑战的今天，我们依然坚守代代相传的工作理念，同时拥抱创新、科技与现代管理，推动房地产、皮革与鞋业、纺织、化工及各项新投资等所有业务持续稳健发展。",
      "我坚信，凭借董事会、管理层与全体员工的同心协力，以及合作伙伴与客户的宝贵支持，陳振誠集團必将持续壮大，为泰国社会创造共同价值。",
    ],
  },
  board: {
    kicker: "Leadership Team",
    title: "董事会与顾问团",
    subtitle: "陳振誠集團的董事与高管，凭借专业与经验，携手推动企业迈向未来。",
    chairmanLabel: "陳振誠集團主席",
    boardLabel: "董事会",
    advisorsLabel: "顾问团",
    advisorsDescription: "顾问团由环境、安全、战略、法律及内部审计等领域的国家级专家组成，为透明高效的管理提供建议。",
    chairman: { role: "陳振誠集團董事长", bio: "" },
    vice: [
      { role: "副董事长", bio: "" },
      { role: "副董事长", bio: "" },
      { role: "副董事长 / 首席执行官", bio: "" },
    ],
    directors: [{ role: "执行董事" }, { role: "首席财务官" }, { role: "执行董事" }, { role: "执行董事" }, { role: "执行董事" }, { role: "执行董事" }, { role: "执行董事" }],
    advisors: [
      { role: "顾问", desc: "国家级环境与自然资源管理专家。" },
      { role: "顾问", desc: "前泰国国家警察总监，安全、公共行政与治理专家。" },
      { role: "顾问", desc: "战略、规划与组织创新专家。" },
      { role: "顾问", desc: "商业法、国际贸易与公司治理专家。" },
      { role: "顾问", desc: "财务、会计与内部审计专家。" },
      { role: "顾问", desc: "人才发展、企业文化与人力资源管理专家。" },
    ],
  },
};

/* ---------------- Traditional Chinese ---------------- */
const zhTW: Over<AboutDict> = {
  meta: { pageLabel: "關於我們" },
  nav: {
    label: "選擇欄目",
    views: { history: "發展歷程", vision: "願景、使命與價值觀", leadership: "領導團隊" },
    short: { history: "歷程", vision: "願景", leadership: "領導" },
  },
  hero: {
    kicker: "發展歷程",
    brand: "陳振誠集團",
    since: "始於 1932 年",
    intro:
      "陳振誠集團自 1932 年起在泰國經營事業，源於一個精於經商的華裔家族。第一代家族領導人秉持德行、誠信、勤奮與堅定的信念，以此為根基，持續創建並發展事業。",
    imageAlt: "陳振誠集團早期工廠建築的黑白歷史照片",
    scroll: "向下捲動，回顧我們的歷程",
  },
  timeline: {
    kicker: "成長之路",
    title: "從製革廠到領先的企業集團",
    eraLabel: "年份",
    steps: [
      {
        title: "創立製革廠",
        description:
          "1945 年，集團以家族企業形式創辦第一家製革廠，為泰國製造業的發展奠定重要基礎。在第二代的努力下，事業穩步成長，並進入成品鞋領域，擁有兩大知名品牌：以耐穿正裝皮鞋見長的 Manwood，以及以高品質安全鞋聞名的 Pangolin。此後，集團進一步拓展至合成纖維、化工、橡膠及消費品等相關產業，並成功進入海外市場。",
      },
      { title: "Pangolin 安全用品", description: "成立 Pangolin Safety 有限公司，生產並銷售符合國際標準的全系列個人防護裝備。" },
      {
        title: "創建安全鞋工廠",
        description:
          "成立安全鞋有限公司，註冊資本 1,000 萬泰銖。2002 年擴大產能以支持業務成長，並拓展至安全帽領域，增設 Pangolin 品牌安全帽生產線。2011 年成立 Pangolin Safety Products 有限公司，註冊資本 2,000 萬泰銖；2017 年透過整體業務轉讓併入 CPL Group 大眾有限公司。",
      },
      {
        title: "陳振誠資產",
        description:
          "成立陳振誠資產有限公司，以出租房業務起步。首個專案為邦浦 Charoensin Thani（三環專案），服務低收入族群及邦浦工業區員工，其後發展為大型住宅社區服務，涵蓋北欖、春武里、北柳、普吉等多個府，並涉足出售型不動產以及飯店和服務式公寓業務。",
      },
      {
        title: "CPL 集團（大眾公司）",
        description:
          "邁向大眾公司：集團製革廠以 CPL Group 大眾有限公司之名在泰國證券交易所上市，這一重要轉折體現了企業邁向國際化的準備。",
      },
      {
        title: "國際標準",
        description:
          "集團旗下企業重視國際標準，包括 ISO 9001:2015 品質管理系統、ISO 14001:2004 環境管理系統，以及 ISO/TS 16949 汽車產業品質管理系統。",
      },
      {
        title: "Applied DB（ADB）",
        description:
          "Applied DB 大眾有限公司（ADB）在 Applied Chemical Industry 有限公司與 D.B. Chemical Industrial 有限公司的合作下正式成立，主營 PVC 塑膠粒料、工業膠黏劑、填縫密封產品及相關產品的生產與銷售。",
      },
    ],
  },
  vision: {
    kicker: "企業願景",
    title: "願景",
    lead: "致力成為穩健成長的領先企業，以創新與現代化管理為驅動，隨時因應瞬息萬變的世界。",
    imageAlt: "陳振誠集團願景",
    aiBadge: "AI 生成圖像",
    scrollCue: "向下捲動查看使命",
  },
  mission: {
    kicker: "企業使命",
    title: "使命",
    hint: "指向或輕觸圓環的各部分以展開詳情",
    showAll: "全部展開",
    items: [
      "推動創新與現代科技，提升競爭力。",
      "建立高效、透明、靈活的管理體系，支撐穩健成長。",
      "時刻準備適應快速變化的世界。",
      "將產品、服務與工作流程提升至國際標準。",
      "以遠見投資多元事業，打造長期競爭力。",
      "培養人才與企業文化，與變化共同成長。",
    ],
  },
  values: {
    kicker: "核心價值觀",
    title: "陳振誠集團的工作理念",
    subtitle: "代代相傳的四項價值，是我們的精神支柱與經營準則，支撐集團穩健發展逾 90 年。",
    intro: "這些價值觀已融入各層級管理者與員工的工作方式，並與遵循公司治理原則的管理相結合，以提升事業各面向的效率、效能與成功。",
    photoCaption: "集團早期員工與創業先驅的歷史照片",
    items: [
      { title: "誠信", description: "集團將誠信視為各層面營運的基本原則，無論是管理階層、員工或商業夥伴。一切活動都必須建立在正確、公平與透明的基礎之上，這是打造堅實企業文化、增進彼此信任、實現長期永續合作的重要基石。" },
      { title: "謙遜", description: "謙遜是組織所重視的特質，因為它能贏得組織內外人士的尊重與喜愛。每位員工都應以禮待人、尊重他人、虛心傾聽，以增進良好關係，促進積極高效的團隊合作。" },
      { title: "堅韌", description: "在充滿挑戰的商業世界中，堅韌是一種珍貴而沉靜的力量，讓員工無論處境多艱難都能穩健面對困難。保持堅定的心態、不畏阻礙，終將克服一切問題，也體現組織不向困難低頭的精神。" },
      { title: "團結", description: "團結是組織穩定與成長的基石。雖然家人般親近的工作方式可能帶來挑戰，但只要敞開心胸、接納不同意見並相互包容，就能促成真正的理解與合作。源於相互尊重與接納的團結，將成為推動組織穩健、永續前進的力量。" },
    ],
  },
  conduct: {
    eyebrow: "公司治理與透明",
    title: "商業道德與合作夥伴準則",
    titleEn: "Code of Conduct & Corporate Governance",
    description: "陳振誠集團致力依循國際公司治理原則，以負責、透明、公平的方式經營，平等對待所有利害關係人。",
    linkText: "下載完整商業道德準則",
    principlesTitle: "五項道德原則",
    principles: [
      { title: "誠信透明", text: "誠實經營，揭露正確、完整、可查核的資訊。" },
      { title: "反貪腐", text: "不索取、不收受、不提供任何形式的賄賂，嚴格遵守法律。" },
      { title: "公平對待夥伴與客戶", text: "自由公平競爭，信守合約，保護營業秘密。" },
      { title: "尊重人權，關懷員工", text: "平等對待每一個人，保障安全，促進員工成長。" },
      { title: "對社會與環境負責", text: "減少環境衝擊，與社區共創永續價值。" },
    ],
  },
  chairman: {
    kicker: "Message from the Honorary Chairman",
    title: "名譽主席致辭",
    role: "名譽主席",
    paragraphs: [
      "陳振誠集團植根於誠信、勤勉與為泰國社會創造價值的信念。九十多年來，我們證明了自身在經濟與社會變遷中靈活應變、屹立不搖的能力。",
      "在商業環境日益複雜、充滿挑戰的今天，我們依然堅守代代相傳的工作理念，同時擁抱創新、科技與現代管理，推動不動產、皮革與鞋業、紡織、化工及各項新投資等所有事業持續穩健發展。",
      "我堅信，憑藉董事會、管理層與全體員工的同心協力，以及合作夥伴與客戶的寶貴支持，陳振誠集團必將持續壯大，為泰國社會創造共同價值。",
    ],
  },
  board: {
    kicker: "Leadership Team",
    title: "董事會與顧問團",
    subtitle: "陳振誠集團的董事與高階主管，憑藉專業與經驗，攜手推動企業邁向未來。",
    chairmanLabel: "陳振誠集團主席",
    boardLabel: "董事會",
    advisorsLabel: "顧問團",
    advisorsDescription: "顧問團由環境、安全、策略、法律及內部稽核等領域的國家級專家組成，為透明高效的管理提供建議。",
    chairman: { role: "陳振誠集團董事長", bio: "" },
    vice: [
      { role: "副董事長", bio: "" },
      { role: "副董事長", bio: "" },
      { role: "副董事長 / 執行長", bio: "" },
    ],
    directors: [{ role: "執行董事" }, { role: "首席財務官" }, { role: "執行董事" }, { role: "執行董事" }, { role: "執行董事" }, { role: "執行董事" }, { role: "執行董事" }],
    advisors: [
      { role: "顧問", desc: "國家級環境與自然資源管理專家。" },
      { role: "顧問", desc: "前泰國國家警察總監，安全、公共行政與治理專家。" },
      { role: "顧問", desc: "策略、規劃與組織創新專家。" },
      { role: "顧問", desc: "商業法、國際貿易與公司治理專家。" },
      { role: "顧問", desc: "財務、會計與內部稽核專家。" },
      { role: "顧問", desc: "人才發展、企業文化與人力資源管理專家。" },
    ],
  },
};

/* ---------------- Japanese ---------------- */
const ja: Over<AboutDict> = {
  meta: { pageLabel: "私たちについて" },
  nav: {
    label: "セクションを選択",
    views: { history: "沿革", vision: "ビジョン・ミッション・価値観", leadership: "経営陣" },
    short: { history: "沿革", vision: "ビジョン", leadership: "経営陣" },
  },
  hero: {
    kicker: "沿革",
    since: "1932年創業",
    intro:
      "チャルンシン・グループは1932年、商いに長けた中国系の一族によってタイで事業を始めました。創業世代は徳、誠実さ、勤勉、そして揺るぎない決意を礎とし、事業を築き、発展させてきました。",
    imageAlt: "チャルンシン創業当時の工場建物のモノクロ写真",
    scroll: "スクロールして歩みをたどる",
  },
  timeline: {
    kicker: "成長の歩み",
    title: "なめし革工場から、タイを代表する企業グループへ",
    eraLabel: "年",
    steps: [
      {
        title: "なめし革工場を創業",
        description:
          "1945年、家族経営として最初のなめし革工場を創業し、タイの製造業発展の礎を築きました。第二世代のもとで事業は着実に成長し、完成品の靴へと進出。耐久性の高いフォーマル革靴のManwoodと、高品質な安全靴で知られるPangolinの二大ブランドを擁します。その後、合成繊維、化学品、ゴム、消費財などの関連産業へ事業を広げ、海外市場でも成功を収めました。",
      },
      { title: "パンゴリン・セーフティ", description: "Pangolin Safety Co., Ltd.を設立し、国際規格に適合した個人用保護具を総合的に製造・販売。" },
      {
        title: "安全靴工場を設立",
        description:
          "資本金1,000万バーツで安全靴の会社を設立。2002年には事業の成長に対応するため生産能力を拡大し、安全ヘルメット分野へ展開してPangolinブランドのヘルメット生産ラインを増設しました。2011年に資本金2,000万バーツでPangolin Safety Products Co., Ltd.を設立し、2017年に全事業の譲渡によりCPL Group Public Company Limitedに統合されました。",
      },
      {
        title: "チャルンシン・アセット",
        description:
          "チャルンシン・アセット社を設立し、賃貸住宅事業から出発しました。第1号プロジェクトのCharoensin Thani Bang Pu（サムフアン・プロジェクト）は、低所得者とバンプー工業団地の従業員に住まいを提供。その後、サムットプラーカーン、チョンブリー、チャチューンサオ、プーケットなど複数の県で大規模な住宅コミュニティのサービスへと発展し、分譲不動産やホテル・サービスアパートメント事業にも展開しています。",
      },
      {
        title: "CPLグループ（上場）",
        description:
          "上場企業への移行：チャルンシンのなめし革工場がCPL Group Public Company Limitedとしてタイ証券取引所に上場。国際水準へ事業を高める準備が整ったことを示す大きな転機となりました。",
      },
      {
        title: "国際規格",
        description:
          "グループ各社は、ISO 9001:2015（品質マネジメント）、ISO 14001:2004（環境マネジメント）、ISO/TS 16949（自動車産業品質マネジメント）などの国際規格を重視しています。",
      },
      {
        title: "アプライドDB（ADB）",
        description:
          "Applied Chemical Industry Co., Ltd.とD.B. Chemical Industrial Co., Ltd.の協力のもと、Applied DB Public Company Limited（ADB）が正式に設立されました。PVCコンパウンド、工業用接着剤、シーリング材および関連製品の製造・販売を主な事業としています。",
      },
    ],
  },
  vision: {
    kicker: "企業ビジョン",
    title: "ビジョン",
    lead: "イノベーションと先進的な経営を原動力に、着実に成長するリーディングカンパニーを目指し、急速に変化する世界に常に備えます。",
    imageAlt: "チャルンシン・グループのビジョン",
    aiBadge: "AI生成画像",
    scrollCue: "ミッションへスクロール",
  },
  mission: {
    kicker: "企業ミッション",
    title: "ミッション",
    hint: "円の各部分にカーソルを合わせるかタップして詳細を開く",
    showAll: "すべて表示",
    items: [
      "イノベーションと最新技術を推進し、競争力を高める。",
      "効率的で透明性が高く柔軟な経営体制を築き、着実な成長を支える。",
      "急速に変化する世界に適応できる体制を整える。",
      "製品・サービス・業務プロセスの品質を国際水準へ高める。",
      "先見性をもって多様な事業に投資し、長期的な強さを築く。",
      "人材と企業文化を育み、変化とともに成長する。",
    ],
  },
  values: {
    kicker: "コアバリュー",
    title: "チャルンシンの仕事の哲学",
    subtitle: "世代を超えて受け継がれてきた4つの価値観。90年以上にわたる着実な成長を支えてきた、心の拠り所であり経営の指針です。",
    intro: "これらの価値観は、あらゆる階層の経営陣と従業員の行動指針として根づいており、ガバナンスを重視した経営とともに、事業のあらゆる面で効率・有効性・成功を高めています。",
    photoCaption: "グループ創成期の社員と先駆者たちの歴史写真",
    items: [
      { title: "誠実", description: "当グループは、経営陣、従業員、ビジネスパートナーを問わず、あらゆる階層の業務において誠実さを基本原則としています。すべての活動は正しさ・公正さ・透明性に基づき、強い企業文化の礎を築き、互いの信頼を育み、長期的で持続的な協力につながります。" },
      { title: "謙虚", description: "謙虚さは、組織の内外から敬意と親しみを得る大切な資質です。従業員一人ひとりが礼儀正しく、他者を尊重し、心を開いて耳を傾けることで、良好な関係を築き、前向きで効果的な協働を実現します。" },
      { title: "忍耐", description: "困難に満ちたビジネスの世界において、忍耐は静かで価値ある力です。どんなに状況が厳しくても、揺るがぬ心で障害に立ち向かい、あきらめないことが、あらゆる問題を乗り越える鍵であり、困難に屈しない組織の精神を表しています。" },
      { title: "団結", description: "団結は組織の安定と成長の基盤です。家族のような近い関係での仕事には難しさもありますが、心を開き、異なる意見を受け入れ、互いを許し合うことで、真の理解と協力が生まれます。互いへの敬意と受容から生まれる団結が、組織を着実かつ持続的に前進させる原動力となります。" },
    ],
  },
  conduct: {
    eyebrow: "ガバナンスと透明性",
    title: "企業行動規範",
    description:
      "チャルンシン・グループは、国際的なガバナンス原則に基づき、責任ある透明で公正な事業運営を行い、すべてのステークホルダーを平等に尊重します。",
    linkText: "企業行動規範（全文）をダウンロード",
    principlesTitle: "5つの行動原則",
    principles: [
      { title: "誠実と透明性", text: "誠実に事業を行い、正確で完全かつ検証可能な情報を開示します。" },
      { title: "腐敗防止", text: "いかなる形の賄賂も要求・受領・供与せず、法令を厳格に遵守します。" },
      { title: "取引先とお客様への公正", text: "自由で公正な競争を行い、契約を守り、営業秘密を保護します。" },
      { title: "人権の尊重と従業員への配慮", text: "すべての人を平等に扱い、安全を守り、従業員の成長を支えます。" },
      { title: "社会と環境への責任", text: "環境への影響を減らし、地域社会とともに持続的な価値を創ります。" },
    ],
  },
  chairman: {
    title: "名誉会長メッセージ",
    role: "名誉会長",
    paragraphs: [
      "チャルンシン・グループは、誠実さと勤勉さ、そしてタイ社会に価値を生み出すという志を礎に成長してきました。90年以上にわたり、経済と社会の変化の中でも柔軟に適応し、揺るがずに歩んできました。",
      "ビジネス環境がますます複雑で厳しさを増す今日も、受け継いできた仕事の哲学を守りながら、イノベーション、テクノロジー、新しい経営手法を積極的に取り入れ、不動産、皮革・靴、繊維、化学品、新規投資のすべての事業を持続的に前進させています。",
      "取締役会、経営陣、全従業員の協力、そしてパートナーとお客様の温かいご支援により、チャルンシン・グループはこれからも力強く成長し、タイ社会とともに価値を創り続けると確信しています。",
    ],
  },
  board: {
    kicker: "Leadership Team",
    title: "取締役会・顧問団",
    subtitle: "豊かな知見と経験をもつチャルンシン・グループの取締役と経営陣が、ともに組織を未来へ導きます。",
    chairmanLabel: "チャルンシン・グループ会長",
    boardLabel: "取締役会",
    advisorsLabel: "顧問団",
    advisorsDescription: "環境、安全保障、戦略、法律、内部監査など各分野の国内有数の有識者が、透明で効果的な経営に向けて助言します。",
    chairman: { role: "チャルンシン・グループ会長", bio: "" },
    vice: [
      { role: "副会長", bio: "" },
      { role: "副会長", bio: "" },
      { role: "副会長 / 最高経営責任者", bio: "" },
    ],
    directors: [{ role: "執行取締役" }, { role: "最高財務責任者" }, { role: "執行取締役" }, { role: "執行取締役" }, { role: "執行取締役" }, { role: "執行取締役" }, { role: "執行取締役" }],
    advisors: [
      { role: "顧問", desc: "環境および天然資源管理の国内有数の専門家。" },
      { role: "顧問", desc: "元タイ国家警察長官。安全保障、行政、ガバナンスの専門家。" },
      { role: "顧問", desc: "戦略、計画立案、組織イノベーションの専門家。" },
      { role: "顧問", desc: "企業法務、国際貿易、コーポレートガバナンスの専門家。" },
      { role: "顧問", desc: "財務、会計、内部監査の専門家。" },
      { role: "顧問", desc: "人材開発、企業文化、人事管理の専門家。" },
    ],
  },
};

export const aboutDict: { th: AboutDict } & Record<Exclude<LanguageCode, "th">, Over<AboutDict>> = {
  th,
  en,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  ja,
};
