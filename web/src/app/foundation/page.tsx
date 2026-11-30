import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FoundationConcepts from "@/components/foundation/FoundationConcepts";

export const metadata: Metadata = {
  title: "มูลนิธิวงษ์เจริญสิน | Wongcharoensin Foundation",
  description:
    "มูลนิธิวงษ์เจริญสิน ภายใต้กลุ่มบริษัทเจริญสิน ก่อตั้ง พ.ศ. 2551 ส่งต่อความเมตตาสู่โรงเรียน วัด โรงพยาบาล บ้านพักคนชรา และสถานสงเคราะห์ทั่วประเทศไทย",
};

/** /foundation — sections and the temporary concept switcher live in FoundationConcepts */
export default function FoundationPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F0E8] text-[#14171F] selection:bg-[#a28757]/20 selection:text-[#6B5A3A]">
      <Navbar />
      <main className="flex flex-1 flex-col p-2 sm:p-3">
        <FoundationConcepts />
      </main>
      <Footer />
    </div>
  );
}
