import type { Metadata } from "next";
import LeaveRegister from "@/components/eservice/LeaveRegister";

export const metadata: Metadata = { title: "ทะเบียนวันลา" };

export default function Page() {
  return <LeaveRegister />;
}
