import type { LanguageCode } from "@/data/languages";

/* ==========================================================================
   /downloads + "ดาวน์โหลดเอกสาร" links (utility bar, footer) — phrases
   Thai key → [en, zh-CN, zh-TW, ja]. Brand rule: zh uses 陳振誠, never
   "Charoensin". Older download-centre phrases live in phrases-about.ts.
   ========================================================================== */

type Lang = Exclude<LanguageCode, "th">;

const table: Record<string, [string, string, string, string]> = {
  "ดาวน์โหลดเอกสาร": ["Downloads", "资料下载", "資料下載", "資料ダウンロード"],
  // tabs + search
  "ทั้งหมด": ["All", "全部", "全部", "すべて"],
  "ข้อมูลองค์กรและแบรนด์": ["Corporate & brand", "企业与品牌资料", "企業與品牌資料", "企業・ブランド資料"],
  "ธรรมาภิบาลและจรรยาบรรณ": ["Governance & ethics", "治理与道德规范", "治理與道德規範", "ガバナンス・倫理"],
  "รายงานประจำปีและความยั่งยืน": ["Annual & sustainability reports", "年度与可持续发展报告", "年度與永續報告", "年次・サステナビリティ報告書"],
  "ค้นหาชื่อเอกสาร": ["Search documents", "搜索文件名称", "搜尋文件名稱", "資料名で検索"],
  "ล้างการค้นหา": ["Clear search", "清除搜索", "清除搜尋", "検索をクリア"],
  "ไม่พบเอกสารที่ค้นหา": ["No documents match your search", "未找到相关文件", "未找到相關文件", "該当する資料が見つかりません"],
  "หมวดเอกสาร": ["Document categories", "文件分类", "文件分類", "資料カテゴリー"],
  // card + modal
  "ดูตัวอย่าง": ["Preview", "预览", "預覽", "プレビュー"],
  "ดาวน์โหลดไฟล์": ["Download", "下载", "下載", "ダウンロード"],
  "ออนไลน์": ["Online", "在线", "線上", "オンライン"],
  "ประเภท": ["Type", "类型", "類型", "形式"],
  "หมวด": ["Category", "分类", "分類", "カテゴリー"],
  "ปีที่เผยแพร่": ["Published", "发布年份", "發布年份", "発行年"],
  "ขนาดไฟล์": ["File size", "文件大小", "檔案大小", "ファイルサイズ"],
  "สถานะ": ["Status", "状态", "狀態", "ステータス"],
  "พร้อมใช้งาน": ["Available", "可查阅", "可查閱", "公開中"],
  "ไฟล์จะเผยแพร่เร็วๆ นี้": [
    "This file will be published soon",
    "该文件即将发布",
    "該檔案即將發布",
    "このファイルは近日公開予定です",
  ],
  "เปิดในแท็บใหม่": ["Open in new tab", "在新标签页打开", "在新分頁開啟", "新しいタブで開く"],
  // preview window (document viewer)
  "คัดลอกลิงก์": ["Copy link", "复制链接", "複製連結", "リンクをコピー"],
  "คัดลอกลิงก์แล้ว": ["Link copied", "链接已复制", "連結已複製", "リンクをコピーしました"],
  "คัดลอกลิงก์ไม่สำเร็จ": ["Couldn't copy the link", "无法复制链接", "無法複製連結", "リンクをコピーできませんでした"],
  "อัปเดตล่าสุด": ["Last updated", "最近更新", "最近更新", "最終更新"],
  "เปิดดูเอกสาร": ["View document", "查看文件", "檢視文件", "資料を開く"],
  "ตัวอย่างเอกสาร": ["Document preview", "文件预览", "文件預覽", "資料プレビュー"],
  "กำลังโหลดเอกสาร…": ["Loading document…", "正在加载文件…", "正在載入文件…", "資料を読み込んでいます…"],
  "หากเอกสารไม่แสดง ให้เปิดในแท็บใหม่": [
    "If the document doesn't appear, open it in a new tab.",
    "如果文件未显示，请在新标签页打开。",
    "如果文件未顯示，請在新分頁開啟。",
    "資料が表示されない場合は、新しいタブで開いてください。",
  ],
  "เอกสารนี้เป็นหน้าเว็บภายนอก เปิดอ่านได้ในแท็บใหม่": [
    "This document is an external web page. Open it in a new tab to read it.",
    "此文件为外部网页，请在新标签页打开阅读。",
    "此文件為外部網頁，請在新分頁開啟閱讀。",
    "この資料は外部のウェブページです。新しいタブで開いてご覧ください。",
  ],
  "ไฟล์นี้ดูตัวอย่างในหน้านี้ไม่ได้ กรุณาดาวน์โหลดเพื่อเปิดอ่าน": [
    "This file can't be previewed here. Download it to read it.",
    "此文件无法在此预览，请下载后查看。",
    "此檔案無法在此預覽，請下載後查看。",
    "このファイルはここではプレビューできません。ダウンロードしてご覧ください。",
  ],
  "ปิด": ["Close", "关闭", "關閉", "閉じる"],
  "รายละเอียดเอกสาร": ["Document details", "文件详情", "文件詳情", "資料の詳細"],
  // new documents
  "โบรชัวร์ 5 เสาหลักธุรกิจ": ["5 Business Pillars brochure", "五大业务支柱宣传册", "五大事業支柱手冊", "5つの事業の柱 パンフレット"],
  "สรุปธุรกิจทั้ง 5 กลุ่ม ผลิตภัณฑ์ และบริษัทในเครือของกลุ่มบริษัทเจริญสิน": [
    "An overview of Charoensin Group's five business pillars, products and affiliated companies.",
    "陳振誠集團五大业务板块、产品及旗下公司概览。",
    "陳振誠集團五大事業板塊、產品及旗下公司概覽。",
    "チャルンシン・グループの5つの事業分野、製品、グループ企業の概要。",
  ],
  "ชุดโลโก้และอัตลักษณ์องค์กร (CI)": ["Logo & corporate identity kit (CI)", "标志与企业识别套件（CI）", "標誌與企業識別套件（CI）", "ロゴ・CIキット"],
  "ไฟล์โลโก้ สีประจำองค์กร และแนวทางการใช้งานสำหรับสื่อและพันธมิตร": [
    "Logo files, corporate colours and usage guidelines for media and partners.",
    "供媒体与合作伙伴使用的标志文件、企业标准色及使用规范。",
    "供媒體與合作夥伴使用的標誌檔案、企業標準色及使用規範。",
    "メディア・パートナー向けのロゴデータ、コーポレートカラー、使用ガイドライン。",
  ],
  "นโยบายต่อต้านคอร์รัปชัน": ["Anti-corruption policy", "反腐败政策", "反貪腐政策", "腐敗防止方針"],
  "แนวปฏิบัติในการป้องกันและต่อต้านการทุจริตคอร์รัปชันทุกรูปแบบ": [
    "Guidelines for preventing and opposing corruption in every form.",
    "预防和反对一切形式腐败的行为准则。",
    "預防和反對一切形式貪腐的行為準則。",
    "あらゆる形態の腐敗を防止・排除するための行動指針。",
  ],
  "คู่มือคู่ค้า": ["Supplier handbook", "供应商手册", "供應商手冊", "サプライヤーハンドブック"],
  "มาตรฐานและแนวทางการทำงานร่วมกันระหว่างกลุ่มบริษัทและคู่ค้า": [
    "Standards and guidelines for working together with the Group's suppliers.",
    "集团与供应商合作的标准与指引。",
    "集團與供應商合作的標準與指引。",
    "グループとサプライヤーが協働するための基準と指針。",
  ],
  "รายงานความยั่งยืน มูลนิธิวงษ์เจริญสิน": [
    "Wongcharoensin Foundation sustainability report",
    "陳振誠基金会可持续发展报告",
    "陳振誠基金會永續報告",
    "ウォンチャルンシン財団 サステナビリティ報告書",
  ],
  "กิจกรรมเพื่อสังคม การศึกษา และสิ่งแวดล้อมของมูลนิธิวงษ์เจริญสิน": [
    "The Wongcharoensin Foundation's social, education and environmental work.",
    "陳振誠基金会在社会公益、教育与环境方面的工作。",
    "陳振誠基金會在社會公益、教育與環境方面的工作。",
    "ウォンチャルンシン財団による社会貢献・教育・環境への取り組み。",
  ],
};

const LANGS: Lang[] = ["en", "zh-CN", "zh-TW", "ja"];
export const downloadPhrases = Object.fromEntries(
  LANGS.map((l, i) => [l, Object.fromEntries(Object.entries(table).map(([k, v]) => [k, v[i]]))]),
) as Record<Lang, Record<string, string>>;
