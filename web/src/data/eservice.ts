import {
  ArrowLeftRight,
  Banknote,
  BookOpen,
  BookOpenText,
  CalendarClock,
  Car,
  ClipboardCheck,
  FilePenLine,
  FileSearch,
  FileText,
  Headset,
  HeartHandshake,
  Laptop,
  Library,
  Lightbulb,
  Package,
  ShoppingCart,
  Users,
  type LucideIcon,
} from "lucide-react";

/* ==========================================================================
   /eservice — e-Service Hub (UI prototype)
   --------------------------------------------------------------------------
   The single source for every system shown on the page: name, one-line
   description, icon, category and link. No backend, database or API.

   To go live, replace each `url: "#"` with the real address, e.g.
     url: "https://eservice.charoensingroup.com/helpdesk"
   "#" keeps the card in place without navigating; an http(s) address opens
   in a new tab.

   `title`, `desc` and the category names are Thai and double as translation
   keys (src/i18n/phrases-eservice.ts). When adding a system, add its
   translations there too — a missing one falls back to the Thai text.
   ========================================================================== */

export type EserviceCategoryId = "it" | "finance" | "general" | "documents";

export type EserviceCategory = {
  id: EserviceCategoryId;
  /** Short name on the filter button */
  label: string;
  /** Full name on the section heading */
  title: string;
};

export type EserviceSystem = {
  id: string;
  category: EserviceCategoryId;
  title: string;
  desc: string;
  icon: LucideIcon;
  url: string;
};

/** Link placeholder until the real addresses are known */
export const ESERVICE_PLACEHOLDER_URL = "#";

export const eserviceCategories: EserviceCategory[] = [
  { id: "it", label: "งานไอทีและแจ้งซ่อม", title: "งานไอทีและแจ้งซ่อม" },
  { id: "finance", label: "การเงินและจัดซื้อ", title: "การเงิน เบิกจ่าย และจัดซื้อ" },
  { id: "general", label: "งานบริหารทั่วไป", title: "งานบริหารทั่วไปและจองทรัพยากร" },
  { id: "documents", label: "เอกสารและคลังความรู้", title: "ระบบเอกสารและคลังความรู้" },
];

export const eserviceSystems: EserviceSystem[] = [
  // ---- งานไอทีและแจ้งซ่อม ----
  { id: "helpdesk", category: "it", title: "ใช้บริการ Helpdesk", desc: "แจ้งปัญหาและขอรับบริการด้านไอที", icon: Headset, url: "#" },
  { id: "it-loan", category: "it", title: "ระบบยืม-คืน อุปกรณ์ IT", desc: "ยืมและคืนอุปกรณ์ไอทีของบริษัท", icon: Laptop, url: "#" },
  { id: "manual", category: "it", title: "คู่มือใช้งานระบบ", desc: "รวมคู่มือการใช้งานระบบต่างๆ", icon: BookOpen, url: "#" },

  // ---- การเงิน เบิกจ่าย และจัดซื้อ ----
  { id: "advance", category: "finance", title: "ระบบเบิกเงินทดรองจ่าย", desc: "ขอเบิกและเคลียร์เงินทดรองจ่าย", icon: Banknote, url: "#" },
  { id: "welfare", category: "finance", title: "ระบบเบิกสวัสดิการพนักงาน", desc: "เบิกสวัสดิการตามสิทธิ์พนักงาน", icon: HeartHandshake, url: "#" },
  { id: "sample", category: "finance", title: "ระบบเบิกตัวอย่างสินค้า", desc: "ขอเบิกตัวอย่างสินค้าเพื่อใช้งาน", icon: Package, url: "#" },
  { id: "purchase", category: "finance", title: "ระบบจัดซื้อ Request", desc: "ส่งคำขอจัดซื้อและติดตามสถานะ", icon: ShoppingCart, url: "#" },

  // ---- งานบริหารทั่วไปและจองทรัพยากร ----
  { id: "directory", category: "general", title: "รายชื่อพนักงาน", desc: "ค้นหาข้อมูลติดต่อพนักงานในเครือ", icon: Users, url: "#" },
  { id: "meeting-room", category: "general", title: "จองห้องประชุม", desc: "ดูตารางและจองห้องประชุม", icon: CalendarClock, url: "#" },
  { id: "car", category: "general", title: "จองรถยนต์", desc: "จองรถส่วนกลางสำหรับงานบริษัท", icon: Car, url: "#" },
  { id: "asset-transfer", category: "general", title: "ระบบโอนย้ายทรัพย์สิน", desc: "แจ้งโอนย้ายทรัพย์สินระหว่างหน่วยงาน", icon: ArrowLeftRight, url: "#" },
  { id: "online-request", category: "general", title: "ระบบขอข้อมูลบริการออนไลน์", desc: "ส่งคำขอข้อมูลและบริการออนไลน์", icon: FileSearch, url: "#" },
  { id: "cpr-ncr", category: "general", title: "ระบบ CPR-NCR", desc: "แจ้งและติดตามการแก้ไขข้อบกพร่อง", icon: ClipboardCheck, url: "#" },

  // ---- ระบบเอกสารและคลังความรู้ ----
  { id: "e-register", category: "documents", title: "E-Register", desc: "ลงทะเบียนและควบคุมเอกสาร", icon: FilePenLine, url: "#" },
  { id: "e-library", category: "documents", title: "E-Library", desc: "ห้องสมุดเอกสารขององค์กร", icon: Library, url: "#" },
  { id: "e-knowledge", category: "documents", title: "E-Knowledge", desc: "คลังความรู้และบทเรียนจากงาน", icon: Lightbulb, url: "#" },
  { id: "e-form", category: "documents", title: "E-Form", desc: "แบบฟอร์มออนไลน์พร้อมใช้", icon: FileText, url: "#" },
  { id: "e-flipbook", category: "documents", title: "E-Flipbook", desc: "หนังสือและวารสารแบบเปิดอ่าน", icon: BookOpenText, url: "#" },
];
