import type { Metadata } from "next";
import AttendancePage from "@/components/eservice/AttendancePage";

export const metadata: Metadata = { title: "เวลาเข้างานของฉัน" };

export default function Page() {
  return <AttendancePage />;
}
