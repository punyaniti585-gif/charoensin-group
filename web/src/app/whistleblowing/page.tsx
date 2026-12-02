import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { WhistleForm, WhistleHero, WhistleProcess } from "@/components/whistleblowing/WhistleContent";

export const metadata: Metadata = {
  title: "แจ้งเบาะแสและเรื่องร้องเรียน | Charoensin Group",
  description:
    "ช่องทางแจ้งเบาะแสและเรื่องร้องเรียนของกลุ่มบริษัทเจริญสินที่เป็นความลับและปลอดภัย เลือกไม่ระบุตัวตนได้ และได้รับ Ticket ID ทันทีหลังส่งเรื่อง",
};

/** /whistleblowing — hero, 4-step report form (+ owner, Ticket ID), process */
export default function WhistleblowingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#111e46] selection:bg-[#C8A96A]/25">
      <Navbar />
      <main className="flex-1 py-3 sm:py-5">
        <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-3 px-3 sm:gap-5 sm:px-5 lg:px-6">
          <WhistleHero />
          <WhistleForm />
          <WhistleProcess />
        </div>
      </main>
      <Footer />
    </div>
  );
}
