import type { LanguageCode } from "@/data/languages";

/* ==========================================================================
   /news, /news/[slug] and the home news section — phrases
   Thai key → [en, zh-CN, zh-TW, ja]. Story titles and excerpts live in
   phrases.ts ("News (Section 6)"); this file adds the page UI and the story
   body paragraphs. Brand rule: zh uses 陳振誠集團, never "Charoensin".
   ========================================================================== */

type Lang = Exclude<LanguageCode, "th">;

const table: Record<string, [string, string, string, string]> = {
  // ---- page UI ----
  "ติดตามความเคลื่อนไหว ประกาศองค์กร และกิจกรรมเพื่อสังคมล่าสุดจากกลุ่มบริษัทเจริญสิน": [
    "The latest updates, corporate announcements and community activities from Charoensin Group.",
    "关注陳振誠集團的最新动态、企业公告与社会公益活动。",
    "關注陳振誠集團的最新動態、企業公告與社會公益活動。",
    "チャルンシン・グループの最新ニュース、お知らせ、社会貢献活動をお届けします。",
  ],
  "ข่าวเด่น": ["Featured stories", "焦点新闻", "焦點新聞", "注目ニュース"],
  "หมวดหมู่": ["Category", "类别", "類別", "カテゴリー"],
  "ค้นหาหัวข้อหรือคำสำคัญ": ["Search titles or keywords", "搜索标题或关键词", "搜尋標題或關鍵字", "タイトル・キーワードで検索"],
  "ดูผลการค้นหา": ["Show results", "查看结果", "查看結果", "結果を見る"],
  "ล้างตัวกรอง": ["Clear filter", "清除筛选", "清除篩選", "絞り込みを解除"],
  "แกลเลอรีภาพ": ["Photo gallery", "图片集", "相簿", "フォトギャラリー"],
  "ภาพที่ {i}": ["Photo {i}", "第 {i} 张图片", "第 {i} 張圖片", "写真 {i}"],
  "ขยายภาพ": ["View larger", "放大查看", "放大檢視", "拡大して見る"],
  "ภาพก่อนหน้า": ["Previous photo", "上一张", "上一張", "前の写真"],
  "ภาพถัดไป": ["Next photo", "下一张", "下一張", "次の写真"],
  "อ่านข่าวเต็ม": ["Read the full story", "阅读全文", "閱讀全文", "記事を読む"],
  "อ่านรายละเอียด": ["Read more", "查看详情", "查看詳情", "詳しく読む"],
  "ข่าวสารทั้งหมด": ["All news", "全部新闻", "全部新聞", "ニュース一覧"],
  "กรองตามหมวดหมู่": ["Filter by category", "按类别筛选", "依類別篩選", "カテゴリーで絞り込む"],
  "ค้นหาข่าวสารและกิจกรรม": ["Search news and activities", "搜索新闻与活动", "搜尋新聞與活動", "ニュース・活動を検索"],
  "ล้างคำค้นหา": ["Clear search", "清除搜索", "清除搜尋", "検索をクリア"],
  "พบ {n} รายการ": ["{n} results", "共 {n} 条", "共 {n} 則", "{n} 件"],
  "ไม่พบข่าวที่ตรงกับเงื่อนไข ลองเปลี่ยนหมวดหมู่หรือคำค้นหา": [
    "No stories match. Try another category or search term.",
    "没有符合条件的新闻，请尝试其他类别或关键词。",
    "沒有符合條件的新聞，請嘗試其他類別或關鍵字。",
    "該当するニュースがありません。カテゴリーやキーワードを変えてお試しください。",
  ],
  "ข่าวสารและกิจกรรมทั้งหมด": ["All news and activities", "全部新闻与活动", "全部新聞與活動", "ニュース・活動一覧"],
  "ข่าวที่เกี่ยวข้อง": ["Related stories", "相关新闻", "相關新聞", "関連ニュース"],
  "แชร์ข่าวนี้": ["Share this story", "分享此新闻", "分享此新聞", "この記事をシェア"],
  "คัดลอกลิงก์แล้ว": ["Link copied", "链接已复制", "連結已複製", "リンクをコピーしました"],
  "เปิดลิงก์ต้นฉบับ": ["Open the original post", "打开原文链接", "開啟原文連結", "元の投稿を開く"],
  "ปิดหน้าต่างวิดีโอ": ["Close video", "关闭视频", "關閉影片", "動画を閉じる"],
  "เบราว์เซอร์ของคุณไม่รองรับการเล่นวิดีโอนี้": [
    "Your browser can't play this video.",
    "您的浏览器无法播放此视频。",
    "您的瀏覽器無法播放此影片。",
    "お使いのブラウザではこの動画を再生できません。",
  ],

  // ---- story bodies (news-data.ts → content) ----
  "กลุ่มบริษัทเจริญสินจัดกิจกรรมองค์กรเพื่อเสริมสร้างความสัมพันธ์ระหว่างพนักงานทุกกลุ่มธุรกิจ พร้อมถ่ายทอดค่านิยมองค์กรด้านความซื่อสัตย์และการใส่ใจคุณภาพ": [
    "Charoensin Group held a corporate activity to strengthen ties between employees across every business group, sharing our values of integrity and care for quality.",
    "陳振誠集團举办企业活动，加强各业务板块员工之间的联系，并传承诚信与重视品质的企业价值观。",
    "陳振誠集團舉辦企業活動，加強各事業群員工之間的聯繫，並傳承誠信與重視品質的企業價值觀。",
    "チャルンシン・グループは全事業の社員の絆を深める社内イベントを開催し、誠実さと品質へのこだわりという企業価値を共有しました。",
  ],
  "ติดตามภาพบรรยากาศและรายละเอียดเพิ่มเติมได้จากโพสต์ต้นฉบับบนเพจทางการของกลุ่มบริษัทเจริญสิน": [
    "See more photos and details in the original post on Charoensin Group's official page.",
    "更多现场照片与详情，请查看陳振誠集團官方主页的原帖。",
    "更多現場照片與詳情，請查看陳振誠集團官方專頁的原文。",
    "写真や詳細はチャルンシン・グループ公式ページの元投稿をご覧ください。",
  ],
  "บริษัทในเครือทั้ง 5 กลุ่มธุรกิจอัปเดตความคืบหน้าด้านการผลิต การขยายตลาด และการพัฒนาผลิตภัณฑ์ใหม่ เพื่อตอบโจทย์ลูกค้าในประเทศและต่างประเทศ": [
    "Companies across our five business groups share progress in production, market expansion and new product development for customers in Thailand and abroad.",
    "五大业务板块的成员企业更新了生产、市场拓展及新产品开发的进展，以满足国内外客户的需求。",
    "五大事業群的成員企業更新了生產、市場拓展及新產品開發的進展，以滿足國內外客戶的需求。",
    "5つの事業グループの各社が、生産、市場拡大、新製品開発の進捗をお知らせします。",
  ],
  "รายละเอียดฉบับเต็มสามารถอ่านได้จากโพสต์ต้นฉบับบนเพจทางการ": [
    "Read the full details in the original post on our official page.",
    "完整内容请查看官方主页的原帖。",
    "完整內容請查看官方專頁的原文。",
    "詳細は公式ページの元投稿をご覧ください。",
  ],
  "กลุ่มบริษัทเจริญสินเดินหน้าพัฒนานวัตกรรมควบคู่กับการดำเนินธุรกิจอย่างยั่งยืน ทั้งการลดของเสียในกระบวนการผลิตและการพัฒนาวัสดุที่เป็นมิตรต่อสิ่งแวดล้อม": [
    "Charoensin Group continues to pair innovation with sustainable business, cutting waste in production and developing environmentally friendly materials.",
    "陳振誠集團持续推动创新与可持续经营并行，减少生产过程中的废弃物，并开发环保材料。",
    "陳振誠集團持續推動創新與永續經營並行，減少生產過程中的廢棄物，並開發環保材料。",
    "チャルンシン・グループは、生産工程での廃棄物削減や環境に配慮した素材開発など、イノベーションと持続可能な経営を両立させています。",
  ],
  "อ่านรายละเอียดและชมภาพประกอบเพิ่มเติมได้จากโพสต์ต้นฉบับ": [
    "Read more and see the photos in the original post.",
    "更多详情与图片，请查看原帖。",
    "更多詳情與圖片，請查看原文。",
    "詳細と写真は元投稿をご覧ください。",
  ],
  "รวบรวมข่าวสารจากผู้บริหารและประกาศสำคัญของกลุ่มบริษัทเจริญสิน เพื่อให้พนักงาน คู่ค้า และผู้สนใจติดตามทิศทางขององค์กรได้อย่างใกล้ชิด": [
    "News from our executives and key announcements, so employees, partners and everyone interested can follow where Charoensin Group is heading.",
    "汇集陳振誠集團管理层动态与重要公告，方便员工、合作伙伴及关注者紧密了解集团的发展方向。",
    "彙集陳振誠集團管理層動態與重要公告，方便員工、合作夥伴及關注者緊密了解集團的發展方向。",
    "経営陣からのニュースと重要なお知らせをまとめ、社員・取引先・関心のある皆さまにグループの方向性をお伝えします。",
  ],
  "ดูประกาศทั้งหมดได้ที่หน้าข่าวสารและกิจกรรมบนเว็บไซต์เดิม": [
    "All announcements are also available on the News & Activities page of our previous website.",
    "全部公告亦可在旧网站的新闻与活动页面查看。",
    "全部公告亦可在舊網站的新聞與活動頁面查看。",
    "すべてのお知らせは旧ウェブサイトのニュース・活動ページでもご覧いただけます。",
  ],
  "กลุ่มบริษัทเจริญสินเปิดรับบุคลากรที่มีความสามารถเข้าร่วมเติบโตไปด้วยกัน พร้อมโอกาสในการพัฒนาทักษะผ่านการอบรมและสัมมนาอย่างต่อเนื่อง": [
    "Charoensin Group welcomes talented people to grow with us, with ongoing training and seminars to develop your skills.",
    "陳振誠集團诚邀优秀人才共同成长，并通过持续的培训与研讨提供技能发展机会。",
    "陳振誠集團誠邀優秀人才共同成長，並透過持續的培訓與研討提供技能發展機會。",
    "チャルンシン・グループは共に成長できる人材を募集しています。研修やセミナーを通じたスキルアップの機会もあります。",
  ],
  "ดูตำแหน่งงานที่เปิดรับและรายละเอียดการสมัครได้ที่หน้าร่วมงานกับเรา": [
    "See open positions and how to apply on our Careers page.",
    "招聘职位与申请方式请见“加入我们”页面。",
    "招募職缺與申請方式請見「加入我們」頁面。",
    "募集職種と応募方法は採用情報ページをご覧ください。",
  ],
  "มูลนิธิวงษ์เจริญสินดำเนินกิจกรรมเพื่อชุมชนและสังคมอย่างต่อเนื่อง โดยเฉพาะการส่งเสริมการศึกษาและคุณภาพชีวิตของเด็กในพื้นที่ห่างไกล": [
    "The Wongcharoensin Foundation runs ongoing community programmes, especially supporting education and quality of life for children in remote areas.",
    "Wongcharoensin 基金会持续开展社区与社会公益活动，尤其关注偏远地区儿童的教育与生活质量。",
    "Wongcharoensin 基金會持續推動社區與社會公益活動，特別關注偏遠地區兒童的教育與生活品質。",
    "ウォンチャルンシン財団は、特に遠隔地の子どもたちの教育と生活の質の向上を中心に、地域・社会貢献活動を続けています。",
  ],
  "เจริญสินดำเนินกิจกรรมเพื่อชุมชนและสังคมอย่างต่อเนื่อง โดยเฉพาะการส่งเสริมการศึกษาและคุณภาพชีวิตของเด็กในพื้นที่ห่างไกล": [
    "Charoensin runs ongoing community programmes, especially supporting education and quality of life for children in remote areas.",
    "陳振誠集團持续开展社区与社会公益活动，尤其关注偏远地区儿童的教育与生活质量。",
    "陳振誠集團持續推動社區與社會公益活動，特別關注偏遠地區兒童的教育與生活品質。",
    "チャルンシンは、特に遠隔地の子どもたちの教育と生活の質の向上を中心に、地域・社会貢献活動を続けています。",
  ],
  "ติดตามกิจกรรมทั้งหมดของมูลนิธิได้ที่หน้ามูลนิธิ": [
    "Follow all of the foundation's activities on the Foundation page.",
    "基金会的全部活动请见基金会页面。",
    "基金會的全部活動請見基金會頁面。",
    "財団の活動はすべて財団ページでご覧いただけます。",
  ],
};

const LANGS: Lang[] = ["en", "zh-CN", "zh-TW", "ja"];
export const newsPhrases = Object.fromEntries(
  LANGS.map((l, i) => [l, Object.fromEntries(Object.entries(table).map(([k, v]) => [k, v[i]]))]),
) as Record<Lang, Record<string, string>>;
