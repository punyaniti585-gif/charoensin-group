import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AboutHero from "@/components/about/AboutHero";
import AboutTabs from "@/components/about/AboutTabs";

export const metadata: Metadata = {
  title: "เกี่ยวกับเรา | กลุ่มบริษัทเจริญสิน (Charoensin Group)",
  description:
    "เรียนรู้เกี่ยวกับกลุ่มบริษัทเจริญสิน วิสัยทัศน์ พันธกิจ ประวัติความเป็นมากว่า 90 ปี สาส์นจากประธานกิตติมศักดิ์ ปรัชญาค่านิยมองค์กร และคณะกรรมการบริหารผู้ขับเคลื่อนองค์กรสู่อนาคต",
};

/* /about — V.1 building hero on top, then three tabbed views
   (วิสัยทัศน์ พันธกิจ และค่านิยม · ประวัติความเป็นมา · ผู้นำของเรา),
   then straight into the footer (no affiliate logo grid on this page). */
export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F0E8] text-[#1F1D1A] selection:bg-[#C8A96A]/25">
      <Navbar />
      <main className="flex-1 flex flex-col">
        {/* V.1 hero: building photo, headline, 5 jump cards (the tab pill replaces its floating dock) */}
        <AboutHero showDock={false} />
        <div className="relative z-10 flex flex-col gap-2 bg-[#F4F0E8] p-2 sm:gap-3 sm:p-3">
          <AboutTabs />
        </div>
      </main>
      <Footer />
    </div>
  );
}
