import type { LanguageCode } from "@/data/languages";

/* Status tracking (/track, components/track/*) and its entry points — phrases.
   Thai key → [en, zh-CN, zh-TW, ja]. */

type Lang = Exclude<LanguageCode, "th">;

const table: Record<string, [string, string, string, string]> = {
  // Entry points
  "ติดตามสถานะ": ["Track Status", "进度查询", "進度查詢", "状況確認"],
  "ตรวจสอบสถานะคำร้อง / ใบสมัครของคุณ": ["Check the status of your request or application", "查询您的申请或来信进度", "查詢您的申請或來信進度", "お問い合わせ・ご応募の状況を確認"],
  "ใช้เลขอ้างอิงที่ได้รับหลังส่งเรื่อง": ["Use the reference number you received after submitting", "使用提交后收到的编号", "使用提交後收到的編號", "送信後に届いた受付番号をご利用ください"],
  "ติดตามสถานะทันที": ["Track status now", "立即查询进度", "立即查詢進度", "今すぐ状況を確認"],

  // Page
  "กรอกเลขอ้างอิงที่ได้รับหลังส่งใบสมัครงาน ข้อความติดต่อ หรือเรื่องร้องเรียน เพื่อดูความคืบหน้าล่าสุด": [
    "Enter the reference number you received after sending a job application, a message or a report to see the latest progress.",
    "请输入提交求职申请、来信或举报后收到的编号,查看最新进度。",
    "請輸入提交求職申請、來信或舉報後收到的編號,查看最新進度。",
    "ご応募・お問い合わせ・通報の送信後に届いた受付番号を入力すると、最新の状況をご確認いただけます。",
  ],
  "เลขอ้างอิง": ["Reference number", "编号", "編號", "受付番号"],
  "ตรวจสอบสถานะ": ["Check status", "查询进度", "查詢進度", "状況を確認"],
  "เช่น": ["e.g.", "例如", "例如", "例:"],
  "หรือรหัส Ticket ID": ["or a Ticket ID", "或 Ticket ID", "或 Ticket ID", "またはチケットID"],
  "กำลังตรวจสอบ…": ["Checking…", "正在查询…", "正在查詢…", "確認しています…"],
  "รูปแบบเลขอ้างอิงไม่ถูกต้อง": ["That reference number isn't in the right format", "编号格式不正确", "編號格式不正確", "受付番号の形式が正しくありません"],
  "ไม่พบข้อมูลของเลขอ้างอิงนี้": ["We couldn't find that reference number", "未找到该编号的记录", "找不到該編號的紀錄", "この受付番号の情報が見つかりません"],
  "ขออภัย ขณะนี้ยังตรวจสอบสถานะไม่ได้": ["Sorry, the status can't be checked right now", "抱歉,目前无法查询进度", "抱歉,目前無法查詢進度", "申し訳ございません。現在、状況を確認できません"],
  "กรุณาลองใหม่อีกครั้งในภายหลัง หรือติดต่อเจ้าหน้าที่พร้อมแจ้งเลขอ้างอิงของคุณ": [
    "Try again later, or contact our staff and quote your reference number.",
    "请稍后再试,或联系工作人员并提供您的编号。",
    "請稍後再試,或聯絡工作人員並提供您的編號。",
    "しばらくしてからもう一度お試しいただくか、受付番号を添えて担当者までご連絡ください。",
  ],
  "กรุณาตรวจสอบตัวอักษรและตัวเลขอีกครั้ง เลขอ้างอิงมีรูปแบบ XXX-000000-XXXXXX และไม่มีเลข 0, 1 หรือตัวอักษร O, I ในชุดท้าย": [
    "Check the letters and digits again. A reference number looks like XXX-000000-XXXXXX, and its last part never contains 0, 1, O or I.",
    "请再次核对字母和数字。编号格式为 XXX-000000-XXXXXX,最后一段不含 0、1、O、I。",
    "請再次核對字母和數字。編號格式為 XXX-000000-XXXXXX,最後一段不含 0、1、O、I。",
    "英字と数字をもう一度ご確認ください。受付番号は XXX-000000-XXXXXX の形式で、末尾の部分に 0・1・O・I は含まれません。",
  ],
  "ติดต่อเจ้าหน้าที่": ["Contact our staff", "联系工作人员", "聯絡工作人員", "担当者に問い合わせる"],
  "ความเป็นส่วนตัว": ["Privacy", "隐私", "隱私", "プライバシー"],
  "หน้านี้แสดงเฉพาะสถานะ วันที่ และข้อความจากเจ้าหน้าที่ ไม่แสดงชื่อ เบอร์โทร อีเมล หรือรายละเอียดที่คุณส่งมา กรุณาเก็บเลขอ้างอิงไว้เป็นความลับ": [
    "This page shows only the status, the dates and any message from our staff. It never shows your name, phone number, e-mail or what you sent. Keep your reference number private.",
    "本页面仅显示进度、日期及工作人员的留言,不会显示您的姓名、电话、电子邮箱或提交的内容。请妥善保管您的编号。",
    "本頁面僅顯示進度、日期及工作人員的留言,不會顯示您的姓名、電話、電子郵件或提交的內容。請妥善保管您的編號。",
    "このページには状況・日付・担当者からのメッセージのみが表示され、お名前・電話番号・メールアドレス・送信内容は表示されません。受付番号は他の人に知らせないでください。",
  ],

  // Result card
  "ใบสมัครงาน": ["Job application", "求职申请", "求職申請", "求人応募"],
  "ติดต่อทั่วไป": ["General enquiry", "一般咨询", "一般諮詢", "一般お問い合わせ"],
  "เรื่องร้องเรียน": ["Complaint / report", "投诉举报", "投訴舉報", "通報・苦情"],
  "วันที่ส่งเรื่อง": ["Submitted", "提交日期", "提交日期", "送信日時"],
  "อัปเดตล่าสุด": ["Last updated", "最近更新", "最近更新", "最終更新"],
  "ขั้นตอนการดำเนินการ": ["Progress", "处理进度", "處理進度", "進行状況"],
  "เสร็จแล้ว": ["done", "已完成", "已完成", "完了"],
  "ขั้นตอนปัจจุบัน": ["current step", "当前步骤", "目前步驟", "現在のステップ"],
  "ยังไม่ถึง": ["not yet", "尚未进行", "尚未進行", "未着手"],
  "ข้อความจากเจ้าหน้าที่": ["Message from our staff", "工作人员留言", "工作人員留言", "担当者からのメッセージ"],

  // Steps and statuses — job application
  "ได้รับใบสมัคร": ["Application received", "已收到申请", "已收到申請", "応募受付"],
  "นัดสัมภาษณ์": ["Interview", "安排面试", "安排面試", "面接"],
  "แจ้งผลการคัดเลือก": ["Result", "通知结果", "通知結果", "結果のご連絡"],
  "ได้รับใบสมัครแล้ว": ["Application received", "已收到申请", "已收到申請", "応募を受け付けました"],
  "แจ้งผลแล้ว": ["Result sent", "已通知结果", "已通知結果", "結果をご連絡済み"],
  "เราได้รับใบสมัครของคุณแล้ว ฝ่ายบุคคลกำลังพิจารณา": [
    "We've received your application and our HR team is reviewing it.",
    "我们已收到您的申请,人力资源部正在审核。",
    "我們已收到您的申請,人力資源部正在審核。",
    "ご応募を受け付けました。人事担当が選考を進めています。",
  ],
  "ฝ่ายบุคคลจะติดต่อเพื่อนัดหมายสัมภาษณ์ตามช่องทางที่คุณให้ไว้": [
    "Our HR team will contact you to arrange an interview, using the contact details you gave.",
    "人力资源部将通过您提供的联系方式与您约定面试时间。",
    "人力資源部將透過您提供的聯絡方式與您約定面試時間。",
    "人事担当より、ご登録の連絡先へ面接日程のご連絡を差し上げます。",
  ],
  "การพิจารณาเสร็จสิ้นแล้ว ฝ่ายบุคคลจะแจ้งผลตามช่องทางที่คุณให้ไว้": [
    "The review is complete. Our HR team will let you know the result using the contact details you gave.",
    "审核已完成,人力资源部将通过您提供的联系方式通知结果。",
    "審核已完成,人力資源部將透過您提供的聯絡方式通知結果。",
    "選考が完了しました。結果は人事担当よりご登録の連絡先へお知らせします。",
  ],

  // Steps and statuses — contact message
  "ได้รับเรื่อง": ["Received", "已受理", "已受理", "受付"],
  "กำลังดำเนินการ": ["In progress", "处理中", "處理中", "対応中"],
  "ดำเนินการเสร็จสิ้น": ["Completed", "处理完成", "處理完成", "対応完了"],
  "ได้รับเรื่องแล้ว": ["Received", "已受理", "已受理", "受け付けました"],
  "เราได้รับข้อความของคุณแล้ว และจะส่งต่อให้ทีมงานที่เกี่ยวข้อง": [
    "We've received your message and will pass it to the right team.",
    "我们已收到您的来信,并将转交相关团队。",
    "我們已收到您的來信,並將轉交相關團隊。",
    "お問い合わせを受け付けました。担当部署へ引き継ぎます。",
  ],
  "ทีมงานกำลังดำเนินการเรื่องของคุณ และจะติดต่อกลับตามช่องทางที่คุณให้ไว้": [
    "Our team is working on your request and will get back to you using the contact details you gave.",
    "团队正在处理您的事项,并将通过您提供的联系方式回复。",
    "團隊正在處理您的事項,並將透過您提供的聯絡方式回覆。",
    "担当チームが対応を進めています。ご登録の連絡先へご連絡します。",
  ],
  "ทีมงานดำเนินการเรื่องของคุณเรียบร้อยแล้ว": [
    "Our team has finished handling your request.",
    "团队已处理完您的事项。",
    "團隊已處理完您的事項。",
    "お問い合わせへの対応が完了しました。",
  ],

  // Steps and statuses — complaint / whistleblowing report
  "อยู่ระหว่างตรวจสอบ": ["Under review", "调查中", "調查中", "調査中"],
  "ปิดเรื่อง": ["Closed", "结案", "結案", "終了"],
  "ปิดเรื่องแล้ว": ["Closed", "已结案", "已結案", "終了しました"],
  "เราได้รับเรื่องของคุณแล้ว ข้อมูลทั้งหมดถูกเก็บเป็นความลับ": [
    "We've received your report. Everything in it is kept confidential.",
    "我们已收到您的举报,所有信息均予以保密。",
    "我們已收到您的舉報,所有資訊均予以保密。",
    "通報を受け付けました。内容はすべて秘密として取り扱います。",
  ],
  "คณะกรรมการรับเรื่องร้องเรียนกำลังตรวจสอบข้อเท็จจริง": [
    "The complaints committee is looking into the facts.",
    "投诉受理委员会正在核查事实。",
    "投訴受理委員會正在核查事實。",
    "苦情受付委員会が事実関係を調査しています。",
  ],
  "การตรวจสอบเสร็จสิ้นและปิดเรื่องแล้ว": [
    "The review is complete and the case is closed.",
    "调查已完成,本案已结案。",
    "調查已完成,本案已結案。",
    "調査が完了し、本件は終了しました。",
  ],
};

const LANGS: Lang[] = ["en", "zh-CN", "zh-TW", "ja"];
export const trackPhrases = Object.fromEntries(
  LANGS.map((l, i) => [l, Object.fromEntries(Object.entries(table).map(([k, v]) => [k, v[i]]))]),
) as Record<Lang, Record<string, string>>;
