import type { Metadata } from "next";
import MediaAdmin from "@/components/admin/MediaLibrary";

export const metadata: Metadata = { title: "คลังสื่อและเอกสาร" };

export default function AdminMediaPage() {
  return <MediaAdmin />;
}
