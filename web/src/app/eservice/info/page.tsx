import type { Metadata } from "next";
import ComingSoon from "@/components/eservice/ComingSoon";

export const metadata: Metadata = { title: "ข้อมูลองค์กรและคู่มือ" };

export default function Page() {
  return <ComingSoon title="ข้อมูลองค์กรและคู่มือ" description="รายชื่อพนักงาน เอกสาร และคลังความรู้" planned={["รายชื่อพนักงาน", "คู่มือใช้งานระบบ", "E-Library", "E-Knowledge", "E-Form", "E-Flipbook", "E-Register"]} />;
}
