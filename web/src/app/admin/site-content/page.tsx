import type { Metadata } from "next";
import SiteContentAdmin from "@/components/admin/SiteContentAdmin";

export const metadata: Metadata = { title: "จัดการหน้าเว็บไซต์" };

export default function AdminSiteContentPage() {
  return <SiteContentAdmin />;
}
