import type { LanguageCode } from "@/data/languages";

/* ==========================================================================
   /eservice — e-Service Hub phrases
   Thai key → [en, zh-CN, zh-TW, ja]. Brand rule: zh uses 陳振誠, never
   "Charoensin". Shared keys ("ทั้งหมด", "ล้างการค้นหา") live in
   phrases-downloads.ts. System names that are already English (E-Library …)
   need no entry — they fall back to the key.
   ========================================================================== */

type Lang = Exclude<LanguageCode, "th">;

const table: Record<string, [string, string, string, string]> = {
  // links to the page (Navbar utility bar + mobile menu, Footer bottom bar)
  "สำหรับพนักงาน": ["For employees", "员工专区", "員工專區", "従業員向け"],
  "บริการพนักงาน (e-Service)": ["Employee services (e-Service)", "员工服务 (e-Service)", "員工服務 (e-Service)", "従業員サービス (e-Service)"],
  // header
  "บริการงานภายใน": ["Internal services", "内部服务", "內部服務", "社内サービス"],
  "ศูนย์รวมระบบบริการสำหรับพนักงานในเครือเจริญสิน": [
    "One place for every service system for Charoensin Group employees",
    "陳振誠集團员工服务系统一站式入口",
    "陳振誠集團員工服務系統一站式入口",
    "チャルンシン・グループ従業員向けサービスシステムの総合窓口",
  ],
  // toolbar + states
  "ค้นหาชื่อระบบ": ["Search systems", "搜索系统名称", "搜尋系統名稱", "システム名で検索"],
  "หมวดระบบ": ["System categories", "系统分类", "系統分類", "システムカテゴリー"],
  "{n} ระบบ": ["{n} systems", "{n} 个系统", "{n} 個系統", "{n} システム"],
  "ไม่พบระบบที่ค้นหา": ["No systems match your search", "未找到相关系统", "未找到相關系統", "該当するシステムが見つかりません"],
  "ลองใช้คำอื่น หรือดูระบบทั้งหมด": [
    "Try another word, or see every system.",
    "请尝试其他关键词，或查看全部系统。",
    "請嘗試其他關鍵字，或查看全部系統。",
    "別のキーワードを試すか、すべてのシステムをご覧ください。",
  ],
  "ดูระบบทั้งหมด": ["See every system", "查看全部系统", "查看全部系統", "すべてのシステムを見る"],

  // categories (filter label + section heading)
  "งานไอทีและแจ้งซ่อม": ["IT and repairs", "IT 与报修", "IT 與報修", "IT・修理依頼"],
  "การเงินและจัดซื้อ": ["Finance and purchasing", "财务与采购", "財務與採購", "経理・購買"],
  "การเงิน เบิกจ่าย และจัดซื้อ": ["Finance, claims and purchasing", "财务、报销与采购", "財務、報銷與採購", "経理・精算・購買"],
  "งานบริหารทั่วไป": ["General administration", "综合行政", "綜合行政", "総務"],
  "งานบริหารทั่วไปและจองทรัพยากร": [
    "General administration and bookings",
    "综合行政与资源预约",
    "綜合行政與資源預約",
    "総務・リソース予約",
  ],
  "เอกสารและคลังความรู้": ["Documents and knowledge", "文件与知识库", "文件與知識庫", "文書・ナレッジ"],
  "ระบบเอกสารและคลังความรู้": ["Documents and knowledge base", "文件与知识库系统", "文件與知識庫系統", "文書・ナレッジベース"],

  // IT
  "ใช้บริการ Helpdesk": ["Helpdesk", "Helpdesk 服务台", "Helpdesk 服務台", "ヘルプデスク"],
  "แจ้งปัญหาและขอรับบริการด้านไอที": ["Report a problem or request IT support", "报告问题并申请 IT 支持", "回報問題並申請 IT 支援", "トラブル報告・IT サポート依頼"],
  "ระบบยืม-คืน อุปกรณ์ IT": ["IT equipment loans", "IT 设备借还", "IT 設備借還", "IT 機器の貸出・返却"],
  "ยืมและคืนอุปกรณ์ไอทีของบริษัท": ["Borrow and return company IT equipment", "借用与归还公司 IT 设备", "借用與歸還公司 IT 設備", "会社の IT 機器の貸出と返却"],
  "คู่มือใช้งานระบบ": ["System manuals", "系统使用手册", "系統使用手冊", "システム利用マニュアル"],
  "รวมคู่มือการใช้งานระบบต่างๆ": ["User guides for every system", "各系统使用指南汇总", "各系統使用指南彙整", "各システムの利用ガイド集"],

  // Finance
  "ระบบเบิกเงินทดรองจ่าย": ["Cash advances", "备用金申请", "備用金申請", "仮払金申請"],
  "ขอเบิกและเคลียร์เงินทดรองจ่าย": ["Request and clear cash advances", "申请与核销备用金", "申請與核銷備用金", "仮払金の申請と精算"],
  "ระบบเบิกสวัสดิการพนักงาน": ["Employee welfare claims", "员工福利申领", "員工福利申領", "福利厚生の申請"],
  "เบิกสวัสดิการตามสิทธิ์พนักงาน": ["Claim the benefits you're entitled to", "按员工权益申领福利", "依員工權益申領福利", "従業員の権利に基づく福利厚生の申請"],
  "ระบบเบิกตัวอย่างสินค้า": ["Product sample requests", "样品领用", "樣品領用", "商品サンプル申請"],
  "ขอเบิกตัวอย่างสินค้าเพื่อใช้งาน": ["Request product samples for work", "申请领用产品样品", "申請領用產品樣品", "業務用の商品サンプルを申請"],
  "ระบบจัดซื้อ Request": ["Purchase requests", "采购申请", "採購申請", "購買依頼"],
  "ส่งคำขอจัดซื้อและติดตามสถานะ": ["Send purchase requests and track their status", "提交采购申请并跟踪进度", "提交採購申請並追蹤進度", "購買依頼の提出と状況確認"],

  // General administration
  "รายชื่อพนักงาน": ["Employee directory", "员工通讯录", "員工通訊錄", "従業員名簿"],
  "ค้นหาข้อมูลติดต่อพนักงานในเครือ": ["Find contact details for group employees", "查找集团员工联系方式", "查詢集團員工聯絡方式", "グループ従業員の連絡先を検索"],
  "จองห้องประชุม": ["Meeting room booking", "会议室预约", "會議室預約", "会議室予約"],
  "ดูตารางและจองห้องประชุม": ["Check the schedule and book a room", "查看日程并预约会议室", "查看時程並預約會議室", "予定の確認と会議室の予約"],
  "จองรถยนต์": ["Car booking", "车辆预约", "車輛預約", "社用車予約"],
  "จองรถส่วนกลางสำหรับงานบริษัท": ["Book a pool car for company business", "预约公务用车", "預約公務用車", "業務用の共用車を予約"],
  "ระบบโอนย้ายทรัพย์สิน": ["Asset transfers", "资产调拨", "資產調撥", "資産移管"],
  "แจ้งโอนย้ายทรัพย์สินระหว่างหน่วยงาน": ["Move assets between departments", "部门间资产调拨申报", "部門間資產調撥申報", "部署間の資産移管を申請"],
  "ระบบขอข้อมูลบริการออนไลน์": ["Online information requests", "在线资料申请", "線上資料申請", "オンライン情報依頼"],
  "ส่งคำขอข้อมูลและบริการออนไลน์": ["Request information and services online", "在线提交资料与服务申请", "線上提交資料與服務申請", "情報・サービスをオンラインで依頼"],
  "ระบบ CPR-NCR": ["CPR-NCR", "CPR-NCR 系统", "CPR-NCR 系統", "CPR-NCR システム"],
  "แจ้งและติดตามการแก้ไขข้อบกพร่อง": ["Report nonconformities and track corrections", "报告不符合项并跟踪整改", "回報不符合事項並追蹤改善", "不適合の報告と是正の追跡"],

  // Documents and knowledge (names stay in English)
  "ลงทะเบียนและควบคุมเอกสาร": ["Register and control documents", "文件登记与管控", "文件登記與管控", "文書の登録と管理"],
  "ห้องสมุดเอกสารขององค์กร": ["The organisation's document library", "企业文件图书馆", "企業文件圖書館", "社内文書ライブラリー"],
  "คลังความรู้และบทเรียนจากงาน": ["Knowledge and lessons learned", "知识库与工作经验", "知識庫與工作經驗", "ナレッジと業務の学び"],
  "แบบฟอร์มออนไลน์พร้อมใช้": ["Ready-to-use online forms", "即用型在线表单", "即用型線上表單", "すぐに使えるオンラインフォーム"],
  "หนังสือและวารสารแบบเปิดอ่าน": ["Books and journals to flip through", "可翻阅的电子书刊", "可翻閱的電子書刊", "めくって読める書籍・社内報"],
};

const LANGS: Lang[] = ["en", "zh-CN", "zh-TW", "ja"];
export const eservicePhrases = Object.fromEntries(
  LANGS.map((l, i) => [l, Object.fromEntries(Object.entries(table).map(([k, v]) => [k, v[i]]))]),
) as Record<Lang, Record<string, string>>;
