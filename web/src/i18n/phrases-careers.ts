import type { LanguageCode } from "@/data/languages";

/* ==========================================================================
   /careers, /careers/[slug] and the application form — phrases
   Thai key → [en, zh-CN, zh-TW, ja], or a single string = English only (the
   lookup then falls back to English for zh / ja).
   Brand rule: zh uses 陳振誠集團, never "Charoensin"; ja uses
   チャルンシン・グループ. Job titles and duties that HR wrote in English stay
   as written. Menu labels (ตำแหน่งงาน, การอบรมและสัมมนา …) live in menu.ts.
   ========================================================================== */

type Lang = Exclude<LanguageCode, "th">;
type Entry = [string, string, string, string] | string;

const table: Record<string, Entry> = {
  // ---- hero ----
  "ร่วมสร้างคุณค่า": ["Building value,", "共创价值", "共創價值", "価値をともに創り"],
  "เติบโตไปด้วยกัน": ["growing together", "携手成长", "攜手成長", "ともに成長する"],
  "ค้นหาโอกาสร่วมงานกับกลุ่มบริษัทเจริญสิน และเป็นส่วนหนึ่งของการเติบโตที่มีความหมาย": [
    "Find your opportunity at Charoensin Group and be part of growth that matters.",
    "在陳振誠集團寻找您的职业机会，成为有意义的成长的一部分。",
    "在陳振誠集團尋找您的職涯機會，成為有意義的成長的一部分。",
    "チャルンシン・グループで活躍の場を見つけ、意義ある成長の一員になりませんか。",
  ],
  "ค้นหาตำแหน่งงาน": ["Search positions", "搜索职位", "搜尋職缺", "職種を検索"],
  "ค้นหาตำแหน่ง หรือบริษัท": ["Search by position or company", "搜索职位或公司", "搜尋職缺或公司", "職種・会社名で検索"],
  "ค้นหา": ["Search", "搜索", "搜尋", "検索"],
  "เปิดรับ {n} ตำแหน่ง": ["{n} open positions", "{n} 个职位招聘中", "{n} 個職缺招募中", "募集中 {n} 職種"],
  "รับสมัครด่วน {n} ตำแหน่ง": ["{n} urgent", "{n} 个急聘", "{n} 個急徵", "急募 {n} 職種"],
  "ดูตำแหน่งงานว่าง": ["View open positions", "查看招聘职位", "查看職缺", "募集職種を見る"],
  "รู้จักค่านิยมของเรา": ["Our values", "了解我们的价值观", "了解我們的價值觀", "私たちの価値観"],
  "ทีมงานรุ่นใหม่ของกลุ่มบริษัทเจริญสิน": [
    "Young team members of Charoensin Group",
    "陳振誠集團的年轻团队",
    "陳振誠集團的年輕團隊",
    "チャルンシン・グループの若手チーム",
  ],
  "ทีมงานกลุ่มบริษัทเจริญสินในชุดยูนิฟอร์ม": [
    "Charoensin Group team members in uniform",
    "身着制服的陳振誠集團团队",
    "身著制服的陳振誠集團團隊",
    "ユニフォーム姿のチャルンシン・グループのチーム",
  ],

  // ---- section nav ----
  "หัวข้อในหน้านี้": ["On this page", "本页内容", "本頁內容", "このページの内容"],
  "ค่านิยมองค์กร": ["Our values", "企业价值观", "企業價值觀", "企業の価値観"],
  "ขั้นตอนการสมัคร": ["How to apply", "应聘流程", "應徵流程", "応募の流れ"],
  "สวัสดิการ": ["Benefits", "福利待遇", "福利待遇", "福利厚生"],

  // ---- positions ----
  "ตำแหน่งงานที่เปิดรับ": ["Open positions", "招聘职位", "招募職缺", "募集中の職種"],
  "แสดง {n} ตำแหน่ง": ["Showing {n} positions", "显示 {n} 个职位", "顯示 {n} 個職缺", "{n} 職種を表示"],
  "กรองตามบริษัท": ["Filter by company", "按公司筛选", "依公司篩選", "会社で絞り込む"],
  "เจริญสิน โฮลดิ้ง": ["Charoensin Holding", "陳振誠控股", "陳振誠控股", "チャルンシン・ホールディング"],
  "ทีทีเอ็น นันวูเว่น": ["TTN Nonwoven", "TTN Nonwoven", "TTN Nonwoven", "TTN Nonwoven"],
  "รับสมัครด่วน": ["Urgent hiring", "急聘", "急徵", "急募"],
  "รับสมัครด่วน ({n})": ["Urgent ({n})", "急聘（{n}）", "急徵（{n}）", "急募（{n}）"],
  "ยังไม่มีตำแหน่งที่ตรงกับการค้นหา": [
    "No positions match your search",
    "没有符合条件的职位",
    "沒有符合條件的職缺",
    "条件に合う職種はありません",
  ],
  "ลองเลือกบริษัทอื่น หรือล้างคำค้นหา": [
    "Try another company or clear the search.",
    "请尝试选择其他公司或清除搜索词。",
    "請嘗試選擇其他公司或清除搜尋字詞。",
    "別の会社を選ぶか、検索語をクリアしてください。",
  ],
  "ดูตำแหน่งทั้งหมด": ["View all positions", "查看全部职位", "查看全部職缺", "すべての職種を見る"],
  "รายการตำแหน่งงานอ้างอิงจากระบบ E-Service ของฝ่ายทรัพยากรบุคคล": [
    "Positions follow the HR department's E-Service system.",
    "职位信息以人力资源部 E-Service 系统为准。",
    "職缺資訊以人力資源部 E-Service 系統為準。",
    "募集職種は人事部の E-Service システムに基づいています。",
  ],
  "เปิดระบบ E-Service": ["Open E-Service", "打开 E-Service", "開啟 E-Service", "E-Service を開く"],

  // ---- job facts (values written by HR) ----
  "งานประจำ": ["Full-time", "全职", "全職", "正社員"],
  "ปริญญาตรีขึ้นไป": ["Bachelor's degree or higher", "本科及以上", "大學及以上", "大卒以上"],
  "2 - 10 ปี": ["2 – 10 years", "2 – 10 年", "2 – 10 年", "2 ~ 10 年"],
  "1 - 10 ปี": ["1 – 10 years", "1 – 10 年", "1 – 10 年", "1 ~ 10 年"],
  "1 - 5 ปี": ["1 – 5 years", "1 – 5 年", "1 – 5 年", "1 ~ 5 年"],
  "1 - 6 ปี": ["1 – 6 years", "1 – 6 年", "1 – 6 年", "1 ~ 6 年"],
  "25,000 - 50,000 บาท/เดือน + Commission": [
    "THB 25,000 – 50,000 / month + commission",
    "每月 25,000 – 50,000 泰铢 + 佣金",
    "每月 25,000 – 50,000 泰銖 + 佣金",
    "月給 25,000 ~ 50,000 バーツ + コミッション",
  ],
  "15,000 - 25,000 บาท/เดือน": [
    "THB 15,000 – 25,000 / month",
    "每月 15,000 – 25,000 泰铢",
    "每月 15,000 – 25,000 泰銖",
    "月給 15,000 ~ 25,000 バーツ",
  ],
  "ขึ้นอยู่กับคุณสมบัติและประสบการณ์": [
    "Based on qualifications and experience",
    "视资历与经验而定",
    "視資歷與經驗而定",
    "資格・経験により決定",
  ],
  "โรงงานอุตสาหกรรมกลุ่มเจริญสิน ถ.พานทอง บ้านบึง จ.ชลบุรี": [
    "Charoensin Group industrial plant, Phan Thong–Ban Bueng Road, Chon Buri",
    "陳振誠集團工业园，春武里府攀通–班武路",
    "陳振誠集團工業園，春武里府攀通–班武路",
    "チャルンシン・グループ工場（チョンブリー県 パーントーン–バーンブン通り）",
  ],
  "อาคารเจริญสิน ซ.สุขุมวิท22 กทม.": [
    "Charoensin Building, Sukhumvit 22, Bangkok",
    "曼谷素坤逸 22 巷 陳振誠大厦",
    "曼谷素坤逸 22 巷 陳振誠大樓",
    "バンコク スクンビット 22 チャルンシン・ビル",
  ],
  "วันจันทร์ - ศุกร์ เวลา 8.30 - 17.00 น.": [
    "Monday – Friday, 8:30 – 17:00",
    "周一至周五 8:30 – 17:00",
    "週一至週五 8:30 – 17:00",
    "月曜 ~ 金曜 8:30 ~ 17:00",
  ],
  "สอบถามฝ่ายทรัพยากรบุคคล": ["Ask the HR department", "请咨询人力资源部", "請洽人力資源部", "人事部にお問い合わせください"],
  "บริษัท ทีทีเอ็น นันวูเว่น โซลูชั่น จำกัด": "TTN Nonwoven Solution Co., Ltd.",
  "บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน) - โรงงานบ้านบึง": [
    "CPL Group Public Company Limited – Ban Bueng plant",
    "CPL Group Public Company Limited – 班武工厂",
    "CPL Group Public Company Limited – 班武工廠",
    "CPL Group Public Company Limited – バーンブン工場",
  ],
  "บริษัท ซีพีแอล กรุ๊ป จำกัด (มหาชน) - สุขุมวิท 22": [
    "CPL Group Public Company Limited – Sukhumvit 22",
    "CPL Group Public Company Limited – 素坤逸 22",
    "CPL Group Public Company Limited – 素坤逸 22",
    "CPL Group Public Company Limited – スクンビット 22",
  ],

  // ---- job titles ----
  "เจ้าหน้าที่ทรัพยากรบุคคล/ธุรการ": ["HR / Administration Officer", "人力资源／行政专员", "人力資源／行政專員", "人事・総務担当"],
  "เจ้าหน้าที่ จป.วิชาชีพ": ["Safety Officer (Professional Level)", "专业级安全主任", "專業級安全主任", "安全衛生管理者（専門職レベル）"],
  "เจ้าหน้าที่สื่อสารองค์กรและสื่อมัลติมีเดีย": [
    "Corporate Communications & Multimedia Officer",
    "企业传播与多媒体专员",
    "企業傳播與多媒體專員",
    "広報・マルチメディア担当",
  ],

  // ---- job duties / qualifications (English; zh / ja fall back to English) ----
  "รับผิดชอบในการบริหารงานด้านการสรรหาว่าจ้าง ประสานงานกับหน่วยงานต่าง ๆ ในการดำเนินการคัดเลือก":
    "Manage recruitment and hiring, coordinating with departments throughout the selection process",
  "จัดเตรียมเอกสารการจ้างงานการรับ - จ่าย เงินสดย่อย จัดทำรายงานที่เกี่ยวข้องกับการรับ - จ่าย เงินสดย่อย และรับวางบิล ตลอดจนงานด้านธุรการ เพื่อสนับสนุนการทำงานของหน่วยงานต่าง ๆ":
    "Prepare employment documents, handle petty cash receipts and payments with the related reports, receive billing, and provide administrative support to other departments",
  "ไม่จำกัดเพศ อายุ 25 ปีขึ้นไป": "Any gender, aged 25 or over",
  "จบปริญญาตรี สาขาการบริหารทรัพยากรมนุษย์/บริหารธุรกิจ/หรือสาขาอื่นที่เกี่ยวข้อง":
    "Bachelor's degree in human resource management, business administration or a related field",
  "มีประสบการณ์การทำงานด้านการสรรหาว่าจ้าง-งานทรัพยากรบุคคลไม่น้อยกว่า 1 ปี":
    "At least 1 year of experience in recruitment or human resources",
  "มีความรู้เรื่องระเบียบการบริหารค่าจ้าง และสวัสดิการของบริษัท": "Knowledge of payroll administration rules and company benefits",
  "มีความรู้เรื่องการหักภาษี ณ ที่จ่าย และเงื่อนไขการรับวางบิลและการเบิก - จ่ายเงินสดย่อย":
    "Knowledge of withholding tax, billing terms and petty cash disbursement",
  "มีทักษะคอมพิวเตอร์พื้นฐาน": "Basic computer skills",
  "ตรวจสอบ วิเคราะห์ เสนอแนวทางแก้ไข ติดตาม รวมทั้งกำหนดมาตรการป้องกันหรือขั้นตอนการทำงานอย่างปลอดภัยเสนอต่อนายจ้าง":
    "Inspect, analyse, propose and follow up corrective actions, and set preventive measures or safe work procedures for the employer",
  "กำกับดูแลงานด้านความปลอดภัย อาชีวอนามัย และสภาพแวดล้อมในการทำงาน เสนอแนะต่อนายจ้างให้ปฏิบัติตามที่กฎหมายกำหนด":
    "Oversee occupational safety, health and the working environment, and advise the employer on legal compliance",
  "ดำเนินการตรวจสอบ ประเมินความเสี่ยง และกำหนดขั้นตอนด้านความปลอดภัยในการปฏิบัติงาน":
    "Carry out inspections and risk assessments, and define operational safety procedures",
  "สรุปรายงานความปลอดภัยให้แก่หน่วยงานในสังกัดทราบทุกเดือน": "Report safety performance to the departments concerned every month",
  "งานอื่น ๆ ที่เกี่ยวข้องตามที่ได้รับมอบหมาย": "Other related duties as assigned",
  "ไม่จำกัดเพศ อายุ 25 - 40 ปี": "Any gender, aged 25 – 40",
  "วุฒิปริญญาตรี สาขาที่เกี่ยวข้องกับงานด้านความปลอดภัย (มีเอกสารรับรองจากมหาวิทยาลัย/หน่วยงาน) สาธารณสุขศาสตร์ (อาชีวอนามัยและความปลอดภัย) / สาขาวิศวกรรมศาสตร์ (มีหลักสูตรและเอกสารอบรมด้านความปลอดภัย)":
    "Bachelor's degree in a safety-related field (with certification from the university or agency): public health (occupational health and safety) or engineering (with safety coursework and training certificates)",
  "มีความรู้ความชำนาญในการจัดทำแผนงาน มีความขยันอดทนในหน้าที่ที่ได้รับมอบหมาย":
    "Skilled in planning; diligent and persistent in assigned duties",
  "สามารถใช้โปรแกรมคอมพิวเตอร์ MS Office ได้คล่องแคล่ว": "Proficient in MS Office",
  "สามารถแก้ไขปัญหาเฉพาะหน้าได้ดี มีมนุษย์สัมพันธ์ที่ดีต่อเพื่อนร่วมงานและผู้บังคับบัญชา":
    "Good at solving problems on the spot; works well with colleagues and supervisors",
  "ประสบการณ์ 1-2 ปีขึ้นไปด้าน จป.วิชาชีพ (มีใบรับรอง จป.วิชาชีพ)":
    "1–2 years or more as a professional-level safety officer (with certificate)",
  "มีความรู้เรื่องมาตรฐาน ISO9001, ISO14001, ISO45001, TIS18001 อย่างใดอย่างหนึ่งหรือทั้งหมด":
    "Knowledge of one or more of ISO 9001, ISO 14001, ISO 45001 and TIS 18001",
  "ออกแบบกราฟิก / ตัดต่อวิดีโอ / ผลิตสื่อเพื่อใช้ภายในและภายนอกองค์กร":
    "Graphic design, video editing and media production for internal and external use",
  "ทำงานร่วมกับ HR เพื่อสื่อสาร วางแผน Employer Branding และกิจกรรมต่าง ๆ":
    "Work with HR on communication, employer branding plans and activities",
  "ดูแลสื่อประชาสัมพันธ์ ข่าวสาร กิจกรรม และแคมเปญของกลุ่มบริษัท": "Look after the group's PR media, news, activities and campaigns",
  "ปริญญาตรี สาขานิเทศศาสตร์ ศิลปะการออกแบบ การตลาด หรือที่เกี่ยวข้อง":
    "Bachelor's degree in communication arts, design, marketing or a related field",
  "มีทักษะด้านกราฟิกดีไซน์และตัดต่อวิดีโอ": "Graphic design and video editing skills",
  "คิดสร้างสรรค์ ทำงานเป็นทีม และสื่อสารได้ดี": "Creative, a team player and a good communicator",
  "บุคลิกภาพดีจะพิจารณาเป็นพิเศษ": "A good personality is an advantage",

  // ---- policy + training ----
  "กลุ่มบริษัทเจริญสินเป็นผู้นำธุรกิจหลากหลายแขนง อาทิ เครื่องหนัง เคมีภัณฑ์ พลาสติก รองเท้านิรภัย อสังหาริมทรัพย์ และผ้านันวูเว่น ที่มุ่งมั่นสร้างสรรค์คุณค่าให้กับประเทศไทยมายาวนานกว่า 7 ทศวรรษ ผู้บริหารและพนักงานของเรายึดหลักปรัชญาการทำงาน คือ ซื่อสัตย์ อดทน อ่อนน้อมถ่อมตน และสามัคคี พร้อมนำธรรมาภิบาลมาปฏิบัติใช้ในองค์กร":
    [
      "Charoensin Group leads in many fields — leather, chemicals, plastics, safety footwear, real estate and nonwoven textiles — and has created value for Thailand for more than seven decades. Our executives and employees work by one philosophy: honesty, perseverance, humility and unity, with good governance practised throughout the organisation.",
      "陳振誠集團在皮革、化工、塑料、安全鞋、房地产及无纺布等多个领域居于领先地位，七十多年来持续为泰国创造价值。管理层与员工秉持诚信、坚韧、谦逊、团结的工作理念，并在组织内践行良好治理。",
      "陳振誠集團在皮革、化工、塑膠、安全鞋、房地產及不織布等多個領域居於領先地位，七十多年來持續為泰國創造價值。管理層與員工秉持誠信、堅韌、謙遜、團結的工作理念，並在組織內實踐良好治理。",
      "チャルンシン・グループは、皮革、化学品、プラスチック、安全靴、不動産、不織布など多様な分野をリードし、70 年以上にわたりタイに価値を届けてきました。経営陣と従業員は「誠実・忍耐・謙虚・団結」の理念のもと、組織全体でグッドガバナンスを実践しています。",
    ],
  "ทำงานอย่างโปร่งใสตามหลักธรรมาภิบาล รักษาความไว้วางใจของลูกค้า คู่ค้า และเพื่อนร่วมงาน": ["Transparent work under good governance, keeping the trust of customers, partners and colleagues.","依循良好治理透明行事，守护客户、合作伙伴与同事的信任。","依循良好治理透明行事，守護客戶、合作夥伴與同事的信任。","グッドガバナンスに基づき透明性をもって働き、顧客・取引先・同僚の信頼を守ります。"],
  "ใส่ใจรายละเอียด พัฒนาวิธีทำงานอย่างต่อเนื่อง และส่งมอบงานที่ได้มาตรฐาน": ["Care for detail, keep improving how we work, and deliver work that meets the standard.","注重细节，持续改进工作方式，交付符合标准的成果。","注重細節，持續改進工作方式，交付符合標準的成果。","細部にこだわり、仕事の進め方を改善し続け、基準を満たす成果を届けます。"],
  "เปิดโอกาสให้เรียนรู้ แบ่งปัน และเติบโตไปพร้อมกับองค์กรในทุกช่วงของอาชีพ": ["Room to learn, share and grow alongside the organisation at every stage of your career.","在职业生涯的每个阶段，都有学习、分享并与组织共同成长的机会。","在職涯的每個階段，都有學習、分享並與組織共同成長的機會。","キャリアのあらゆる段階で、学び、共有し、組織とともに成長する機会があります。"],
  "ซื่อสัตย์ รับผิดชอบ และรักษาคำมั่นสัญญา": [
    "Honest, accountable, and true to our word",
    "诚信、负责、信守承诺",
    "誠信、負責、信守承諾",
    "誠実に、責任を持ち、約束を守る",
  ],
  "มุ่งมั่นในคุณภาพของทุกสิ่งที่เราทำ": [
    "Committed to quality in everything we do",
    "对所做的每一件事追求品质",
    "對所做的每一件事追求品質",
    "すべての仕事で品質を追求する",
  ],
  "สร้างคุณค่าผ่านความร่วมมือที่แข็งแกร่ง": [
    "Creating value through strong collaboration",
    "以紧密合作创造价值",
    "以緊密合作創造價值",
    "強い協働を通じて価値を生み出す",
  ],
  "เราลงทุนในการเรียนรู้ของพนักงานทุกระดับ เพื่อให้ทุกคนเติบโตในสายงานของตัวเอง": [
    "We invest in learning at every level, so everyone can grow in their own field.",
    "我们投资于各级员工的学习，让每个人都能在自己的专业领域成长。",
    "我們投資於各級員工的學習，讓每個人都能在自己的專業領域成長。",
    "あらゆる階層の学びに投資し、一人ひとりが自分の分野で成長できるよう支援します。",
  ],
  "ปฐมนิเทศพนักงานใหม่": ["New employee orientation", "新员工入职培训", "新進員工訓練", "新入社員オリエンテーション"],
  "รู้จักองค์กร ค่านิยม และความปลอดภัยในการทำงานตั้งแต่วันแรก": [
    "The organisation, our values and workplace safety from day one.",
    "从第一天起了解公司、价值观与工作安全。",
    "從第一天起了解公司、價值觀與工作安全。",
    "初日から組織・価値観・職場の安全について学びます。",
  ],
  "อบรมทักษะวิชาชีพ": ["Professional skills training", "专业技能培训", "專業技能培訓", "専門スキル研修"],
  "หลักสูตรภายในและภายนอกตามสายงานและมาตรฐานคุณภาพ": [
    "In-house and external courses by function and quality standard.",
    "按岗位与质量标准开设的内部及外部课程。",
    "依職務與品質標準開設的內部及外部課程。",
    "職種と品質基準に応じた社内・社外研修。",
  ],
  "สัมมนาและพัฒนาผู้นำ": ["Seminars and leadership development", "研讨会与领导力发展", "研討會與領導力發展", "セミナー・リーダー育成"],
  "เตรียมความพร้อมสู่บทบาทหัวหน้างานและผู้บริหาร": [
    "Preparing people for supervisory and management roles.",
    "为担任主管与管理职务做好准备。",
    "為擔任主管與管理職務做好準備。",
    "監督者・管理職への準備を支援します。",
  ],
  "ดูประกาศและข่าวการอบรม": ["See announcements and training news", "查看公告与培训消息", "查看公告與培訓消息", "お知らせ・研修情報を見る"],

  // ---- benefits ----
  "สวัสดิการของเรา": ["Our benefits", "我们的福利", "我們的福利", "福利厚生"],
  "สวัสดิการ {n} รายการ เพื่อคุณภาพชีวิตและการพัฒนาไปด้วยกัน": [
    "{n} benefits for quality of life and growing together.",
    "{n} 项福利，助力生活品质与共同成长。",
    "{n} 項福利，助力生活品質與共同成長。",
    "生活の質とともに成長するための {n} の福利厚生。",
  ],
  "กองทุนสำรองเลี้ยงชีพ": ["Provident fund", "公积金", "公積金", "退職積立基金"],
  "การฝึกอบรมและพัฒนาพนักงาน": ["Training and development", "员工培训与发展", "員工培訓與發展", "研修・人材育成"],
  "ทำงานสัปดาห์ละ 5 วัน": ["5-day work week", "每周工作 5 天", "每週工作 5 天", "週 5 日勤務"],
  "ค่ารักษาพยาบาล": ["Medical expenses", "医疗费用", "醫療費用", "医療費補助"],
  "ประกันสังคม": ["Social security", "社会保险", "社會保險", "社会保険"],
  "ประกันอุบัติเหตุ": ["Accident insurance", "意外保险", "意外保險", "傷害保険"],
  "เครื่องแบบพนักงาน": ["Staff uniform", "员工制服", "員工制服", "ユニフォーム支給"],
  "ของแจกตามเทศกาลต่างๆ": ["Festive gifts", "节日礼品", "節日禮品", "季節の贈り物"],
  "ค่าน้ำมันรถ, ค่าเดินทาง": ["Fuel and travel allowance", "油费与交通补贴", "油資與交通補貼", "ガソリン代・交通費"],
  "ค่าเสื่อมยานพาหนะ": ["Vehicle depreciation allowance", "车辆折旧补贴", "車輛折舊補貼", "車両減価手当"],
  "ลาบวช": ["Ordination leave", "出家假", "出家假", "出家休暇"],
  "เงินช่วยเหลือฌาปนกิจ": ["Funeral assistance", "丧葬补助", "喪葬補助", "葬祭見舞金"],
  "เงินช่วยเหลืออื่นๆ": ["Other allowances", "其他补助", "其他補助", "その他の手当"],
  "สวัสดิการอาจแตกต่างกันตามบริษัทและตำแหน่งงาน": [
    "Benefits may vary by company and position.",
    "福利可能因公司及职位而异。",
    "福利可能因公司及職位而異。",
    "福利厚生は会社・職種により異なる場合があります。",
  ],

  // ---- values ----
  "ค่านิยมที่เชื่อมเราให้ก้าวไปด้วยกัน": [
    "The values that move us forward together",
    "凝聚我们共同前行的价值观",
    "凝聚我們共同前行的價值觀",
    "私たちをひとつにし、ともに前へ進む価値観",
  ],
  "หลักคิดในการทำงานที่สร้างความไว้วางใจและคุณค่าในระยะยาว": [
    "Working principles that build trust and long-term value.",
    "建立信任与长期价值的工作理念。",
    "建立信任與長期價值的工作理念。",
    "信頼と長期的な価値を築く仕事の考え方。",
  ],
  "ลากเพื่อหมุนสัญลักษณ์ · 360°": ["Drag to rotate the emblem · 360°", "拖动以旋转标志 · 360°", "拖曳以旋轉標誌 · 360°", "ドラッグでシンボルを回転 · 360°"],
  "สัญลักษณ์ S ของกลุ่มบริษัทเจริญสิน": ["The Charoensin Group S emblem", "陳振誠集團 S 标志", "陳振誠集團 S 標誌", "チャルンシン・グループの S シンボル"],
  "ความรับผิดชอบต่อผลลัพธ์ของงาน": ["Accountability for results", "对工作成果负责", "對工作成果負責", "成果への責任"],
  "แนวคิดที่ทุกฝ่ายได้ประโยชน์": ["A mindset where everyone benefits", "各方共赢的理念", "各方共贏的理念", "全員が利益を得る考え方"],
  "การปรับปรุงและพัฒนาอย่างต่อเนื่อง": ["Continuous improvement and development", "持续改进与发展", "持續改進與發展", "継続的な改善と発展"],
  "คุณภาพต้องมาก่อน": ["Quality comes first", "品质第一", "品質第一", "品質第一"],
  "องค์กรยึดมั่นในความรับผิดชอบต่อหน้าที่และผลลัพธ์ของงานที่ได้รับมอบหมาย พนักงานต้องสามารถอธิบายการตัดสินใจ การดำเนินงาน และผลที่เกิดขึ้นได้อย่างโปร่งใส กล้ายอมรับความรับผิดชอบทั้งในความสำเร็จและข้อผิดพลาด โดยไม่หลีกเลี่ยงหรือโยนความผิดให้ผู้อื่น ผู้บริหารต้องมีความรับผิดชอบโดยตรงต่อผลงานของทีม สร้างวัฒนธรรมที่ส่งเสริมความซื่อสัตย์ ความตรงไปตรงมา และความเป็นเจ้าของในงาน เพื่อให้การทำงานขององค์กรเกิดความน่าเชื่อถือและยั่งยืน":
    [
      "We hold ourselves responsible for our duties and for the results of the work entrusted to us. Employees can explain their decisions, actions and outcomes openly, and own both successes and mistakes without avoiding or shifting blame. Managers answer directly for their team's performance and build a culture of honesty, candour and ownership, so the organisation's work is credible and lasting.",
      "集团坚持对职责与所承担工作的成果负责。员工应能透明地说明自己的决策、执行过程与结果，勇于承担成功与失误的责任，不回避、不推诿。管理者须对团队业绩直接负责，营造崇尚诚信、坦率与主人翁精神的文化，使组织的工作可信且可持续。",
      "集團堅持對職責與所承擔工作的成果負責。員工應能透明地說明自己的決策、執行過程與結果，勇於承擔成功與失誤的責任，不迴避、不推諉。管理者須對團隊績效直接負責，營造崇尚誠信、坦率與當責精神的文化，使組織的工作可信且可持續。",
      "私たちは、任された職務とその成果に責任を持ちます。従業員は自らの判断・行動・結果を透明性をもって説明し、成功も失敗も受け止め、責任を回避したり他者に転嫁したりしません。管理職はチームの成果に直接責任を負い、誠実さ・率直さ・当事者意識を育む文化を築くことで、信頼され持続する組織運営を実現します。",
    ],
  "องค์กรส่งเสริมวิธีคิดและการตัดสินใจที่คำนึงถึงประโยชน์ของทุกฝ่ายที่เกี่ยวข้อง ไม่มองความสำเร็จในลักษณะที่ฝ่ายหนึ่งได้ประโยชน์โดยอีกฝ่ายต้องสูญเสีย แต่มุ่งสร้างทางออกที่ทุกฝ่ายสามารถเติบโตและก้าวไปข้างหน้าร่วมกันในระยะยาว วัฒนธรรมการทำงานภายใต้แนวคิดนี้ช่วยเสริมสร้างความร่วมมือ ความไว้วางใจ และความสัมพันธ์ที่มั่นคงกับพนักงาน คู่ค้า และผู้มีส่วนได้ส่วนเสียทั้งหมด":
    [
      "We encourage thinking and decisions that consider the interests of everyone involved. Success is not one side gaining while another loses; we look for solutions that let every party grow and move forward together over the long term. Working this way strengthens cooperation, trust and lasting relationships with employees, partners and all stakeholders.",
      "集团倡导兼顾各相关方利益的思维与决策方式。成功不是一方得益而另一方受损，而是寻求让各方都能长期共同成长、共同前行的方案。在这一理念下的工作文化，有助于加强与员工、合作伙伴及所有利益相关方之间的合作、信任与稳固关系。",
      "集團倡導兼顧各相關方利益的思維與決策方式。成功不是一方得益而另一方受損，而是尋求讓各方都能長期共同成長、共同前行的方案。在這一理念下的工作文化，有助於加強與員工、合作夥伴及所有利害關係人之間的合作、信任與穩固關係。",
      "私たちは、関わるすべての人の利益を考慮した考え方と意思決定を大切にします。一方が得をし他方が損をする成功ではなく、全員が長期的にともに成長し前進できる解決策を目指します。この考え方に基づく働き方が、従業員・取引先・すべてのステークホルダーとの協力、信頼、安定した関係を強めます。",
    ],
  "องค์กรเชื่อมั่นว่าความเป็นเลิศไม่ได้เกิดจากการเปลี่ยนแปลงครั้งใหญ่เพียงครั้งเดียว แต่เกิดจากการพัฒนาเล็กๆ อย่างสม่ำเสมอและไม่หยุดยั้ง เพื่อยกระดับคุณภาพ ประสิทธิภาพ กระบวนการทำงาน และผลลัพธ์ทางธุรกิจให้ดีขึ้นอย่างต่อเนื่อง องค์กรสนับสนุนให้พนักงานทุกคนมีส่วนร่วมในการเสนอแนวคิด เรียนรู้จากประสบการณ์ และร่วมกันขับเคลื่อนการพัฒนา เพื่อสร้างความสามารถในการแข่งขันอย่างยั่งยืน":
    [
      "We believe excellence does not come from one big change, but from small improvements made steadily and without pause — raising quality, efficiency, processes and business results over time. Every employee is encouraged to offer ideas, learn from experience and drive improvement together, building lasting competitiveness.",
      "集团相信，卓越并非源于一次重大变革，而是来自持续不断的点滴改进，从而不断提升质量、效率、工作流程与经营成果。集团鼓励每一位员工提出想法、从经验中学习并共同推动改进，以建立可持续的竞争力。",
      "集團相信，卓越並非源於一次重大變革，而是來自持續不斷的點滴改進，從而不斷提升品質、效率、工作流程與經營成果。集團鼓勵每一位員工提出想法、從經驗中學習並共同推動改進，以建立可持續的競爭力。",
      "卓越性は一度の大きな変革からではなく、小さな改善を絶えず積み重ねることから生まれると私たちは考えます。品質、効率、業務プロセス、事業成果を継続的に高めていきます。全従業員がアイデアを出し、経験から学び、ともに改善を推進することで、持続的な競争力を築きます。",
    ],
  "องค์กรให้ความสำคัญกับคุณภาพของสินค้า งาน และกระบวนการเป็นอันดับแรกในการตัดสินใจทุกระดับ ไม่ลดทอนคุณภาพเพื่อแลกกับความรวดเร็ว ต้นทุน หรือความสะดวกในระยะสั้น การยึดคุณภาพเป็นศูนย์กลางสะท้อนถึงความรับผิดชอบต่อลูกค้า คู่ค้า และสังคม โดยมุ่งสร้างคุณค่าในระยะยาว และความเชื่อมั่นที่มั่นคงต่อองค์กรในทุกมิติ":
    [
      "The quality of our products, work and processes comes first in decisions at every level. We do not trade quality for speed, cost or short-term convenience. Putting quality at the centre reflects our responsibility to customers, partners and society, and builds long-term value and firm confidence in the organisation.",
      "在各级决策中，集团始终把产品、工作与流程的质量放在首位，不以牺牲质量换取速度、成本或短期便利。以质量为核心，体现了我们对客户、合作伙伴与社会的责任，致力于创造长期价值，并在各方面建立对集团的坚实信心。",
      "在各級決策中，集團始終把產品、工作與流程的品質放在首位，不以犧牲品質換取速度、成本或短期便利。以品質為核心，體現了我們對客戶、合作夥伴與社會的責任，致力於創造長期價值，並在各方面建立對集團的堅實信心。",
      "あらゆる階層の意思決定において、製品・仕事・プロセスの品質を最優先します。スピードやコスト、短期的な利便性のために品質を犠牲にしません。品質を中心に据えることは、お客様・取引先・社会への責任の表れであり、長期的な価値と揺るぎない信頼を築きます。",
    ],

  // ---- journey + FAQ ----
  "ขั้นตอนการสมัครงาน": ["How to apply", "应聘流程", "應徵流程", "応募の流れ"],
  "เลือกบริษัทและตำแหน่ง": ["Choose a company and position", "选择公司与职位", "選擇公司與職缺", "会社と職種を選ぶ"],
  "กรอกข้อมูลและส่งใบสมัคร": ["Fill in your details and apply", "填写资料并提交申请", "填寫資料並送出應徵", "情報を入力して応募する"],
  "พิจารณาและสัมภาษณ์": ["Review and interview", "审核与面试", "審核與面試", "選考・面接"],
  "แจ้งผลการพิจารณา": ["Result notification", "通知结果", "通知結果", "結果のご連絡"],
  "เลือกบริษัทและตำแหน่งที่สนใจจากรายการตำแหน่งงานที่เปิดรับ": [
    "Pick the company and position you are interested in from the open positions.",
    "从招聘职位中选择您感兴趣的公司与职位。",
    "從招募職缺中選擇您感興趣的公司與職缺。",
    "募集中の職種から、興味のある会社と職種を選びます。",
  ],
  "กรอกข้อมูลติดต่อ แนะนำตัว และแนบเรซูเม่ผ่านแบบฟอร์มออนไลน์": [
    "Enter your contact details, introduce yourself and attach your resume in the online form.",
    "通过在线表单填写联系方式、自我介绍并上传简历。",
    "透過線上表單填寫聯絡方式、自我介紹並上傳履歷。",
    "オンラインフォームで連絡先と自己紹介を入力し、履歴書を添付します。",
  ],
  "ฝ่ายทรัพยากรบุคคลพิจารณาคุณสมบัติและนัดสัมภาษณ์ผู้ที่ผ่านการคัดเลือก": [
    "HR reviews qualifications and invites shortlisted applicants to an interview.",
    "人力资源部审核资历，并邀请通过筛选的应聘者面试。",
    "人力資源部審核資歷，並邀請通過篩選的應徵者面試。",
    "人事部が書類選考を行い、通過された方に面接のご案内をします。",
  ],
  "แจ้งผลการพิจารณาทางโทรศัพท์หรืออีเมลที่ให้ไว้": [
    "You are told the result by the phone number or email you gave.",
    "我们将通过您提供的电话或电子邮箱通知结果。",
    "我們將透過您提供的電話或電子郵件通知結果。",
    "ご登録の電話番号またはメールアドレスに結果をご連絡します。",
  ],
  "เลือกตำแหน่งและเริ่มสมัคร": ["Choose a position and apply", "选择职位并开始申请", "選擇職缺並開始應徵", "職種を選んで応募する"],
  "คำถามที่พบบ่อย": ["Frequently asked questions", "常见问题", "常見問題", "よくあるご質問"],
  "ไม่มีประสบการณ์หรือเพิ่งจบใหม่ สมัครได้ไหม?": [
    "Can I apply with no experience, or as a new graduate?",
    "没有经验或应届毕业生可以申请吗？",
    "沒有經驗或應屆畢業生可以應徵嗎？",
    "未経験・新卒でも応募できますか？",
  ],
  "ต้องเตรียมเอกสารอะไรบ้าง?": ["Which documents do I need?", "需要准备哪些文件？", "需要準備哪些文件？", "どのような書類が必要ですか？"],
  "หลังสมัครจะได้รับการติดต่อเมื่อไร?": [
    "When will I hear back after applying?",
    "申请后何时会收到回复？",
    "應徵後何時會收到回覆？",
    "応募後、いつ頃連絡がありますか？",
  ],
  "สมัครแล้วต้องการแก้ไขข้อมูล ทำอย่างไร?": [
    "How do I change my details after applying?",
    "申请后如何修改资料？",
    "應徵後如何修改資料？",
    "応募後に情報を修正するには？",
  ],
  "สมัครได้ แต่ละตำแหน่งระบุประสบการณ์ที่ต้องการไว้ในรายละเอียดงาน": [
    "Yes. Each position states the experience it needs in the job details.",
    "可以。各职位所需经验已在职位详情中注明。",
    "可以。各職缺所需經驗已在職缺詳情中註明。",
    "応募できます。必要な経験は各職種の詳細に記載しています。",
  ],
  "เรซูเม่หรือประวัติการทำงานล่าสุด (PDF, Word หรือรูปภาพ ขนาดไม่เกิน 10 MB)": [
    "An up-to-date resume or CV (PDF, Word or image, up to 10 MB).",
    "最新的简历（PDF、Word 或图片，不超过 10 MB）。",
    "最新的履歷（PDF、Word 或圖片，不超過 10 MB）。",
    "最新の履歴書・職務経歴書（PDF、Word、画像、10 MB 以内）。",
  ],
  "ฝ่ายทรัพยากรบุคคลจะติดต่อกลับผู้สมัครที่ผ่านการคัดเลือกเบื้องต้น": [
    "HR contacts applicants who pass the initial screening.",
    "人力资源部将联系通过初步筛选的应聘者。",
    "人力資源部將聯繫通過初步篩選的應徵者。",
    "書類選考を通過された方に人事部よりご連絡します。",
  ],
  "ติดต่อฝ่ายทรัพยากรบุคคลพร้อมแจ้งเลขที่ใบสมัคร": [
    "Contact HR and quote your application number.",
    "请联系人力资源部并提供申请编号。",
    "請聯繫人力資源部並提供應徵編號。",
    "応募番号を添えて人事部までご連絡ください。",
  ],
  "ติดต่อฝ่ายสรรหา": ["Contact recruitment", "联系招聘团队", "聯繫招募團隊", "採用担当へのお問い合わせ"],
  "หากมีข้อสงสัยหรือติดขัดในการสมัครงาน": [
    "For questions or problems with your application",
    "如对申请有疑问或遇到问题",
    "如對應徵有疑問或遇到問題",
    "応募に関するご質問・お困りごとは",
  ],
  "จันทร์ – ศุกร์ 8:30 – 17:00 น.": ["Monday – Friday, 8:30 – 17:00", "周一至周五 8:30 – 17:00", "週一至週五 8:30 – 17:00", "月曜 ~ 金曜 8:30 ~ 17:00"],

  // ---- job detail ----
  "ตำแหน่งงานทั้งหมด": ["All positions", "全部职位", "全部職缺", "すべての職種"],
  "ประกาศเมื่อ": ["Posted", "发布于", "發布於", "掲載日"],
  "หน้าที่ความรับผิดชอบ": ["Responsibilities", "工作职责", "工作職責", "仕事内容"],
  "คุณสมบัติผู้สมัคร": ["Qualifications", "任职要求", "應徵條件", "応募資格"],
  "เกี่ยวกับบริษัท": ["About the company", "关于公司", "關於公司", "会社について"],
  "ที่ตั้งบริษัท": ["Workplace location", "工作地点", "工作地點", "勤務地"],
  "แผนที่": ["Map", "地图", "地圖", "地図"],
  "เปิดใน Google Maps": ["Open in Google Maps", "在 Google 地图中打开", "在 Google 地圖中開啟", "Google マップで開く"],
  "สรุปตำแหน่งงาน": ["Position summary", "职位概要", "職缺概要", "募集概要"],
  "เงินเดือน": ["Salary", "薪资", "薪資", "給与"],
  "สถานที่ปฏิบัติงาน": ["Work location", "工作地点", "工作地點", "勤務地"],
  "วัน - เวลาทำงาน": ["Working hours", "工作时间", "工作時間", "勤務時間"],
  "ประเภทงาน": ["Employment type", "工作类型", "工作類型", "雇用形態"],
  "ประสบการณ์": ["Experience", "工作经验", "工作經驗", "経験"],
  "วุฒิการศึกษา": ["Education", "学历", "學歷", "学歴"],
  "สมัครตำแหน่งนี้": ["Apply for this position", "申请此职位", "應徵此職缺", "この職種に応募する"],
  "ปิดรับสมัครแล้ว": ["Applications closed", "已停止招聘", "已停止招募", "募集終了"],
  "ดูประกาศต้นฉบับบน E-Service": ["View the original posting on E-Service", "在 E-Service 查看原始招聘信息", "在 E-Service 查看原始職缺資訊", "E-Service で元の求人を見る"],
  "ดูประกาศต้นฉบับ": ["View the original posting", "查看原始招聘信息", "查看原始職缺資訊", "元の求人を見る"],
  "ตำแหน่งอื่นที่น่าสนใจ": ["Other positions", "其他职位", "其他職缺", "その他の募集職種"],
  "ไม่พบตำแหน่งงานนี้": ["Position not found", "未找到该职位", "找不到該職缺", "この職種は見つかりません"],
  "กำลังโหลดตำแหน่งงาน...": ["Loading position…", "正在加载职位…", "正在載入職缺…", "職種を読み込み中…"],
  "ตำแหน่งนี้อาจปิดรับสมัครแล้ว": [
    "This position may no longer be open.",
    "该职位可能已停止招聘。",
    "該職缺可能已停止招募。",
    "この職種は募集を終了した可能性があります。",
  ],

  // ---- application form ----
  "แบบฟอร์มสมัครงาน": ["Job application", "应聘申请表", "應徵申請表", "応募フォーム"],
  "ปิดแบบฟอร์ม": ["Close the form", "关闭表单", "關閉表單", "フォームを閉じる"],
  "ปิดหน้าต่าง": ["Close", "关闭", "關閉", "閉じる"],
  "ตำแหน่งที่สมัคร": ["Position", "申请职位", "應徵職缺", "応募職種"],
  "ชื่อ-นามสกุล": ["Full name", "姓名", "姓名", "氏名"],
  "อีเมล": ["Email", "电子邮箱", "電子郵件", "メールアドレス"],
  "เบอร์โทรศัพท์": ["Phone number", "电话号码", "電話號碼", "電話番号"],
  "ตัวเลข 10 หลัก ขึ้นต้นด้วย 0": ["10 digits, starting with 0", "10 位数字，以 0 开头", "10 位數字，以 0 開頭", "0 から始まる 10 桁の数字"],
  "แนะนำตัวสั้นๆ": ["Short introduction", "简短自我介绍", "簡短自我介紹", "簡単な自己紹介"],
  "ประสบการณ์ ทักษะ หรือเหตุผลที่สนใจตำแหน่งนี้": [
    "Your experience, skills, or why this position interests you",
    "您的经验、技能或对此职位感兴趣的原因",
    "您的經驗、技能或對此職缺感興趣的原因",
    "ご経験、スキル、志望理由など",
  ],
  "แนบเรซูเม่": ["Attach resume", "上传简历", "上傳履歷", "履歴書を添付"],
  "รองรับ PDF, JPG, PNG, DOC, DOCX ขนาดไม่เกิน 10 MB": [
    "PDF, JPG, PNG, DOC or DOCX, up to 10 MB",
    "支持 PDF、JPG、PNG、DOC、DOCX，不超过 10 MB",
    "支援 PDF、JPG、PNG、DOC、DOCX，不超過 10 MB",
    "PDF・JPG・PNG・DOC・DOCX、10 MB 以内",
  ],
  "เลือกไฟล์": ["Choose a file", "选择文件", "選擇檔案", "ファイルを選択"],
  "ลบไฟล์แนบ": ["Remove the attachment", "移除附件", "移除附件", "添付ファイルを削除"],
  "ข้าพเจ้ายินยอมให้กลุ่มบริษัทเจริญสินเก็บและใช้ข้อมูลนี้เพื่อการพิจารณารับสมัครงาน": [
    "I consent to Charoensin Group collecting and using this information to consider my application.",
    "本人同意陳振誠集團收集并使用上述信息用于招聘审核。",
    "本人同意陳振誠集團蒐集並使用上述資訊用於招募審核。",
    "採用選考のため、チャルンシン・グループがこの情報を収集・利用することに同意します。",
  ],
  "ส่งใบสมัคร": ["Submit application", "提交申请", "送出應徵", "応募する"],
  "กำลังส่ง...": ["Sending…", "正在提交…", "正在送出…", "送信中…"],
  "กรุณาแก้ไขข้อมูลที่ไม่ถูกต้องก่อนส่ง": [
    "Fix the highlighted fields before sending.",
    "请先更正有误的内容再提交。",
    "請先更正有誤的內容再送出。",
    "送信前にエラーのある項目を修正してください。",
  ],
  "หรือสมัครผ่านระบบ E-Service ของฝ่ายทรัพยากรบุคคล": [
    "Or apply through the HR department's E-Service system.",
    "或通过人力资源部的 E-Service 系统申请。",
    "或透過人力資源部的 E-Service 系統應徵。",
    "または人事部の E-Service システムからご応募ください。",
  ],
  "ส่งใบสมัครเรียบร้อยแล้ว": ["Application sent", "申请已提交", "應徵已送出", "応募を受け付けました"],
  "กรุณาเก็บเลขที่ใบสมัครไว้สำหรับติดตามผล": [
    "Keep your application number to follow up.",
    "请保存申请编号以便查询结果。",
    "請保存應徵編號以便查詢結果。",
    "お問い合わせの際に必要ですので、応募番号を控えてください。",
  ],
  "จำเป็น": ["required", "必填", "必填", "必須"],

  // ---- form errors ----
  "กรุณากรอกข้อมูลช่องนี้": ["This field is required", "请填写此项", "請填寫此欄位", "この項目を入力してください"],
  "รูปแบบอีเมลไม่ถูกต้อง ต้องมีเครื่องหมาย @": [
    "Enter a valid email address (it must contain @)",
    "电子邮箱格式不正确，必须包含 @",
    "電子郵件格式不正確，必須包含 @",
    "メールアドレスの形式が正しくありません（@ が必要です）",
  ],
  "เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลัก และขึ้นต้นด้วย 0": [
    "The phone number must be 10 digits and start with 0",
    "电话号码须为 10 位数字，并以 0 开头",
    "電話號碼須為 10 位數字，並以 0 開頭",
    "電話番号は 0 から始まる 10 桁の数字で入力してください",
  ],
  "ข้อความสั้นเกินไป": ["This is too short", "内容太短", "內容太短", "入力が短すぎます"],
  "ข้อความยาวเกินกำหนด": ["This is too long", "内容超出长度限制", "內容超出長度限制", "入力が長すぎます"],
  "กรุณาทำเครื่องหมายยินยอมก่อนส่ง": ["Tick the consent box before sending", "提交前请勾选同意", "送出前請勾選同意", "送信前に同意欄にチェックを入れてください"],
  "รองรับเฉพาะไฟล์ PDF, JPG, PNG, DOC และ DOCX": [
    "Only PDF, JPG, PNG, DOC and DOCX files are accepted",
    "仅支持 PDF、JPG、PNG、DOC 和 DOCX 文件",
    "僅支援 PDF、JPG、PNG、DOC 和 DOCX 檔案",
    "PDF・JPG・PNG・DOC・DOCX のみ添付できます",
  ],
  "ไฟล์มีขนาดเกิน 10 MB": ["The file is larger than 10 MB", "文件超过 10 MB", "檔案超過 10 MB", "ファイルが 10 MB を超えています"],
  "คุณส่งใบสมัครตำแหน่งนี้ไปแล้ว กรุณารอ 15 นาทีก่อนส่งซ้ำ": [
    "You already applied for this position. Wait 15 minutes before sending again.",
    "您已申请过此职位，请 15 分钟后再试。",
    "您已應徵過此職缺，請 15 分鐘後再試。",
    "この職種にはすでに応募済みです。15 分後に再度お試しください。",
  ],
  "ส่งใบสมัครครบจำนวนที่กำหนดต่อวันแล้ว กรุณาลองใหม่ในวันถัดไป": [
    "You reached today's application limit. Try again tomorrow.",
    "今日申请次数已达上限，请明天再试。",
    "今日應徵次數已達上限，請明天再試。",
    "本日の応募上限に達しました。明日以降に再度お試しください。",
  ],
  "ส่งเร็วเกินไป กรุณาตรวจสอบข้อมูลแล้วลองอีกครั้ง": [
    "That was too fast. Check the details and try again.",
    "提交过快，请检查信息后重试。",
    "送出過快，請檢查資訊後重試。",
    "送信が早すぎます。内容を確認してもう一度お試しください。",
  ],
  "ตำแหน่งนี้ปิดรับสมัครแล้ว": ["This position is no longer open.", "该职位已停止招聘。", "該職缺已停止招募。", "この職種は募集を終了しました。"],
  "ระบบรับสมัครออนไลน์ยังไม่เปิดใช้งาน กรุณาสมัครผ่านระบบ E-Service": [
    "Online applications are not active yet. Apply through E-Service.",
    "在线申请尚未启用，请通过 E-Service 系统申请。",
    "線上應徵尚未啟用，請透過 E-Service 系統應徵。",
    "オンライン応募はまだ利用できません。E-Service からご応募ください。",
  ],
  "ส่งใบสมัครไม่สำเร็จ กรุณาลองอีกครั้ง": ["Could not send the application. Try again.", "申请提交失败，请重试。", "應徵送出失敗，請重試。", "応募を送信できませんでした。もう一度お試しください。"],
};

const LANGS: Lang[] = ["en", "zh-CN", "zh-TW", "ja"];
export const careerPhrases = Object.fromEntries(
  LANGS.map((l, i) => [
    l,
    Object.fromEntries(
      Object.entries(table).flatMap(([k, v]) => (typeof v === "string" ? (i === 0 ? [[k, v]] : []) : [[k, v[i]]])),
    ),
  ]),
) as Record<Lang, Record<string, string>>;
