import type { Metadata } from "next";
import PositionsPanel from "@/components/admin/PositionsPanel";

export const metadata: Metadata = { title: "ตำแหน่งงาน" };

export default function AdminPositionsPage() {
  return <PositionsPanel />;
}
