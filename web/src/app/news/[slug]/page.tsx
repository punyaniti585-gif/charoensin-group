import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import NewsArticleLive from "@/components/news/NewsArticleLive";
import { getAllNews, getNewsBySlug } from "@/data/news-data";

// Static export: the built-in stories get a page at build time; each page then
// follows the published row in Supabase. Stories added later open in /news/view/.
export const dynamicParams = false;

export async function generateStaticParams() {
  return getAllNews().map((n) => ({ slug: n.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = getNewsBySlug(slug);
  if (!item) return {};
  return {
    title: `${item.title} | ข่าวสารและกิจกรรม — กลุ่มบริษัทเจริญสิน`,
    description: item.excerpt,
    openGraph: { title: item.title, description: item.excerpt, images: [item.image] },
  };
}

export default async function NewsDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = getNewsBySlug(slug);
  if (!item) notFound();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#14171F]">
      <Navbar />
      <main className="flex-1">
        <NewsArticleLive slug={item.slug} fallback={item} />
      </main>
      <Footer />
    </div>
  );
}
