import type { Metadata } from "next";
import ComingSoon from "@/components/eservice/ComingSoon";

export const metadata: Metadata = { title: "ตั้งค่า" };

export default function Page() {
  return <ComingSoon title="ตั้งค่า" description="การตั้งค่าระบบ E-Service สำหรับฝ่ายบุคคล" planned={["ข้อมูลพนักงานและแผนก", "ประเภทและสิทธิ์วันลา", "เวลาเริ่มงานและเกณฑ์มาสาย", "ชื่อหน่วยงานและสีของระบบ"]} />;
}
