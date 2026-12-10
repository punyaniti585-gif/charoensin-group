import type { Metadata } from "next";
import Dashboard from "@/components/admin/Dashboard";

export const metadata: Metadata = { title: { absolute: "ภาพรวม | CSG Back Office" } };

export default function AdminHomePage() {
  return <Dashboard />;
}
