import type { Metadata } from "next";
import ComingSoon from "@/components/eservice/ComingSoon";

export const metadata: Metadata = { title: "บริการและเบิกจ่าย" };

export default function Page() {
  return <ComingSoon title="บริการและเบิกจ่าย" description="จองทรัพยากร เบิกจ่าย และแจ้งงานไอที" planned={["จองห้องประชุม", "จองรถยนต์", "เบิกสวัสดิการพนักงาน", "เบิกเงินทดรองจ่าย", "เบิกตัวอย่างสินค้า", "จัดซื้อ Request", "Helpdesk และแจ้งซ่อม", "ยืม-คืน อุปกรณ์ IT"]} />;
}
