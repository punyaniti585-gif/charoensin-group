import type { Metadata } from "next";
import AdminShell from "@/components/admin/AdminShell";
import "@/components/admin/admin.css";

export const metadata: Metadata = {
  title: { default: "ระบบหลังบ้าน | Charoensin Group", template: "%s | CSG Back Office" },
  description: "ระบบหลังบ้านสำหรับเจ้าหน้าที่กลุ่มบริษัทเจริญสิน",
  robots: { index: false, follow: false },
};

/** /admin/* — its own layout (no public Navbar / Footer); AdminShell checks the session and role. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-admin>
      <AdminShell>{children}</AdminShell>
    </div>
  );
}
