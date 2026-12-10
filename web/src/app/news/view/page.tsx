import type { Metadata } from "next";
import { Suspense } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { NewsViewer } from "@/components/news/NewsArticleLive";

export const metadata: Metadata = {
  title: "ข่าวสารและกิจกรรม — กลุ่มบริษัทเจริญสิน",
  robots: { index: false },
};

/** /news/view/?slug=… — stories published in the back office after the last build */
export default function NewsViewPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#14171F]">
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={null}>
          <NewsViewer />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
