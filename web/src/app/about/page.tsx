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

/* /about — isometric building hero on top, then three tabbed views
   (history → vision → mission → values → leadership, one continuous page),
   then straight into the footer (no affiliate logo grid on this page). */
export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F0E8] text-[#17295e] selection:bg-[#C8A96A]/25">
      <Navbar />
      <main className="flex-1 flex flex-col">
        {/* Hero: headline and two jump buttons, isometric building with five logo cards */}
        <AboutHero />
        <div className="relative z-10 flex flex-col gap-2 bg-[#F4F0E8] p-2 pt-3 sm:gap-3 sm:p-3 sm:pt-4">
          <AboutTabs />
        </div>
      </main>
      <Footer />
    </div>
  );
}
