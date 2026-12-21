import type { Metadata } from "next";
import EserviceShell from "@/components/eservice/EserviceShell";
import "@/components/admin/admin.css";

export const metadata: Metadata = {
  title: { default: "บริการพนักงาน (E-Service) | Charoensin Group", template: "%s | CSG E-Service" },
  description: "ระบบบริการสำหรับพนักงานในเครือเจริญสิน",
  // Staff-only area: also disallowed in robots.ts and sent "X-Robots-Tag: noindex" by vercel.json
  robots: { index: false, follow: false },
};

/** /eservice/* — its own layout (no public Navbar / Footer); EserviceShell checks the session. */
export default function EserviceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-admin>
      <EserviceShell>{children}</EserviceShell>
    </div>
  );
}
