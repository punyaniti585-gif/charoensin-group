import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import DownloadsContent from "@/components/downloads/DownloadsContent";

export const metadata: Metadata = {
  title: "ดาวน์โหลดเอกสาร | กลุ่มบริษัทเจริญสิน (Charoensin Group)",
  description:
    "ศูนย์ดาวน์โหลดเอกสารของกลุ่มบริษัทเจริญสิน — Company Profile รายงานประจำปี จรรยาบรรณธุรกิจ และนโยบายสำคัญขององค์กร",
};

export default function DownloadsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F0E8] text-[#1F1D1A] selection:bg-[#C8A96A]/25">
      <Navbar />
      <main className="flex-1">
        <DownloadsContent />
      </main>
      <Footer />
    </div>
  );
}
