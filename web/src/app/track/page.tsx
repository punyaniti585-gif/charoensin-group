import { Suspense } from "react";
import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import TrackContent from "@/components/track/TrackContent";

export const metadata: Metadata = {
  title: "ติดตามสถานะ | Charoensin Group",
  description:
    "ตรวจสอบความคืบหน้าของใบสมัครงาน ข้อความติดต่อ หรือเรื่องร้องเรียนที่ส่งถึงกลุ่มบริษัทเจริญสิน ด้วยเลขอ้างอิงที่ได้รับหลังส่งเรื่อง",
  // Result pages are personal: keep /track?ref=… out of search engines
  robots: { index: false, follow: true },
};

/** /track — reference number → status card + step timeline (see lib/track.ts) */
export default function TrackPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#17295e] selection:bg-[#C8A96A]/25">
      <Navbar />
      <main className="flex-1 py-3 sm:py-5">
        <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-3 px-3 sm:gap-5 sm:px-5 lg:px-6">
          {/* useSearchParams (the ?ref= link) needs a Suspense boundary in a static export */}
          <Suspense fallback={<div className="min-h-[28rem] rounded-2xl border border-[#C8A96A]/45 bg-[#FDFBF6] sm:rounded-3xl" />}>
            <TrackContent />
          </Suspense>
        </div>
      </main>
      <Footer />
    </div>
  );
}
