import type { Metadata } from "next";
import CareersAdmin from "@/components/admin/CareersAdmin";

export const metadata: Metadata = { title: "รับสมัครงาน" };

export default function AdminCareersPage() {
  return <CareersAdmin />;
}
