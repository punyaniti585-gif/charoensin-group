import type { Metadata } from "next";
import ApplicationsPanel from "@/components/admin/ApplicationsPanel";

export const metadata: Metadata = { title: "ใบสมัครงาน" };

export default function AdminApplicationsPage() {
  return <ApplicationsPanel />;
}
