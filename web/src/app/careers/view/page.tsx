import type { Metadata } from "next";
import { Suspense } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import JobViewer from "@/components/careers/JobViewer";

export const metadata: Metadata = {
  title: "ตำแหน่งงาน | ร่วมงานกับเรา — กลุ่มบริษัทเจริญสิน",
  robots: { index: false },
};

/** /careers/view/?slug=… — positions added in Supabase after the last build */
export default function JobViewPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#111e46] selection:bg-[#C8A96A]/25">
      <Navbar />
      <main className="flex-1 py-3 sm:py-5">
        <Suspense fallback={null}>
          <JobViewer />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
