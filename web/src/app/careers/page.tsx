import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CareersPage from "@/components/careers/CareersPage";

export const metadata: Metadata = {
  title: "ร่วมงานกับเรา | กลุ่มบริษัทเจริญสิน (Charoensin Group)",
  description:
    "ตำแหน่งงานที่เปิดรับ นโยบายการบริหารงานบุคคล สวัสดิการ การอบรมและสัมมนา และค่านิยมองค์กรของกลุ่มบริษัทเจริญสิน",
};

/** /careers — hero, open positions, HR policy + training, benefits, values, application journey */
export default function Careers() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#111e46] selection:bg-[#C8A96A]/25">
      <Navbar />
      <main className="flex-1 py-3 sm:py-5">
        <CareersPage />
      </main>
      <Footer />
    </div>
  );
}
