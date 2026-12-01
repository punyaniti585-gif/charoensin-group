import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FoundationHero from "@/components/foundation/FoundationHero";
import FoundationMissionStack from "@/components/foundation/FoundationMissionStack";
import FoundationShowcase from "@/components/foundation/FoundationShowcase";
import FoundationActivityBoard from "@/components/foundation/FoundationActivityBoard";
import FoundationContact from "@/components/foundation/FoundationContact";

export const metadata: Metadata = {
  title: "มูลนิธิวงษ์เจริญสิน | Wongcharoensin Foundation",
  description:
    "มูลนิธิวงษ์เจริญสิน ภายใต้กลุ่มบริษัทเจริญสิน ก่อตั้ง พ.ศ. 2551 ส่งต่อความเมตตาสู่โรงเรียน วัด โรงพยาบาล บ้านพักคนชรา และสถานสงเคราะห์ทั่วประเทศไทย",
};

/** /foundation — hero + counters, mission stack, curved showcase, activity board, contact */
export default function FoundationPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F0E8] text-[#14171F] selection:bg-[#a28757]/20 selection:text-[#6B5A3A]">
      <Navbar />
      <main className="flex-1 py-3 sm:py-5">
        <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-3 px-3 sm:gap-5 sm:px-5 lg:px-6">
          <FoundationHero />
          <FoundationMissionStack />
          <FoundationShowcase />
          <FoundationActivityBoard />
          <div className="overflow-hidden rounded-[1.75rem]">
            <FoundationContact />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
