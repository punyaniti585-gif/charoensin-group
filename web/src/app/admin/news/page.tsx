import type { Metadata } from "next";
import NewsAdmin from "@/components/admin/NewsAdmin";

export const metadata: Metadata = { title: "ข่าวประชาสัมพันธ์" };

export default function AdminNewsPage() {
  return <NewsAdmin />;
}
