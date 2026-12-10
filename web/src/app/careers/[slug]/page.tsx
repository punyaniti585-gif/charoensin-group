import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import JobDetail from "@/components/careers/JobDetail";
import { FALLBACK_POSITIONS, getFallbackPosition } from "@/data/careers-data";

// Static export: one page per position known at build time. Positions HR adds
// later open in /careers/view/?slug=… until the next build.
export const dynamicParams = false;

export async function generateStaticParams() {
  return FALLBACK_POSITIONS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const job = getFallbackPosition(slug);
  if (!job) return {};
  return {
    title: `${job.title} | ร่วมงานกับเรา — กลุ่มบริษัทเจริญสิน`,
    description: `${job.title} — ${job.companyName}${job.location ? ` · ${job.location}` : ""}`,
  };
}

export default async function JobDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const job = getFallbackPosition(slug);
  if (!job) notFound();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#111e46] selection:bg-[#C8A96A]/25">
      <Navbar />
      <main className="flex-1 py-3 sm:py-5">
        <JobDetail slug={slug} initial={job} />
      </main>
      <Footer />
    </div>
  );
}
