import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import NewsArticle from "@/components/news/NewsArticle";
import { getAllNews, getNewsBySlug, getRelatedNews } from "@/data/news-data";

// Static export: every story is generated at build time from news-data.ts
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
        <NewsArticle item={item} related={getRelatedNews(item, 4)} />
      </main>
      <Footer />
    </div>
  );
}
