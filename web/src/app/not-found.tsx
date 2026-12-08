import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import NotFoundContent from "@/components/common/NotFoundContent";

export const metadata: Metadata = {
  title: "ไม่พบหน้าที่ต้องการ (404) | กลุ่มบริษัทเจริญสิน (Charoensin Group)",
  description: "ไม่พบหน้าที่คุณต้องการ — กลับไปที่หน้าแรก ธุรกิจของเรา หรือติดต่อกลุ่มบริษัทเจริญสิน",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F0E8] text-[#111e46] selection:bg-[#C8A96A]/25">
      <Navbar />
      <main className="flex flex-1 flex-col">
        <NotFoundContent />
      </main>
      <Footer />
    </div>
  );
}
