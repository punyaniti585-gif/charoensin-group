import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import EserviceHub from "@/components/eservice/EserviceHub";

export const metadata: Metadata = {
  title: "บริการงานภายใน (e-Service Hub) | กลุ่มบริษัทเจริญสิน (Charoensin Group)",
  description: "ศูนย์รวมระบบบริการสำหรับพนักงานในเครือเจริญสิน",
  robots: { index: false, follow: false },
};

export default function EservicePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#17295e] selection:bg-[#C8A96A]/25">
      <Navbar />
      <main className="flex-1">
        <EserviceHub />
      </main>
      <Footer />
    </div>
  );
}
