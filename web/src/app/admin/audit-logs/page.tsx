import type { Metadata } from "next";
import AuditLogAdmin from "@/components/admin/AuditLogAdmin";

export const metadata: Metadata = { title: "ประวัติการใช้งาน" };

export default function AdminAuditLogsPage() {
  return <AuditLogAdmin />;
}
