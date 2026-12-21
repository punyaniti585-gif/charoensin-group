import type { Metadata } from "next";
import LeaveApprovals from "@/components/eservice/LeaveApprovals";

export const metadata: Metadata = { title: "อนุมัติคำขอลา" };

export default function Page() {
  return <LeaveApprovals />;
}
