import type { Metadata } from "next";
import InboxAdmin from "@/components/admin/InboxAdmin";

export const metadata: Metadata = { title: "กล่องข้อความ" };

export default function AdminInboxPage() {
  return <InboxAdmin />;
}
