"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { NEWS_INDEX_HREF, type NewsItem } from "@/data/news-data";
import { useT } from "@/i18n";
import { liveConfigured } from "@/lib/live";
import { relatedOf, useNews } from "@/lib/news";
import NewsArticle from "./NewsArticle";

/** How long /news/view waits for Supabase before saying the story was not found */
const WAIT_MS = 8000;

/**
 * One story, following the back office.
 *   /news/<slug>/        built at build time — `fallback` is the built-in
 *                        story, replaced by the published row when it loads
 *   /news/view/?slug=…   stories added after the last build (no fallback)
 * A story that is no longer published shows the "not found" note.
 */
export default function NewsArticleLive({ slug, fallback }: { slug: string; fallback?: NewsItem }) {
  const { t } = useT();
  const { items, live } = useNews();
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setWaited(true), WAIT_MS);
    return () => window.clearTimeout(id);
  }, []);

  const item = items.find((n) => n.slug === slug) ?? (live ? undefined : fallback);
  if (item) return <NewsArticle key={item.slug} item={item} related={relatedOf(items, item, 4)} />;

  const loading = liveConfigured && !live && !waited;
  return (
    <div className="mx-auto w-full max-w-[1680px] px-3 py-3 sm:px-5 sm:py-5 lg:px-6">
      <div className="rounded-3xl border border-[#D4AF37]/25 bg-white px-4 py-20 text-center sm:px-8" role="status">
        {loading ? (
          <p className="font-sarabun text-base text-[#14171F]/55">{t("กำลังโหลด…")}</p>
        ) : (
          <>
            <p className="font-kanit text-2xl text-[#111e46]">{t("ไม่พบข่าวนี้")}</p>
            <p className="mt-2 font-sarabun text-base text-[#14171F]/60">{t("ข่าวอาจถูกย้ายหรือยกเลิกการเผยแพร่แล้ว")}</p>
            <Link
              href={NEWS_INDEX_HREF}
              className="mt-6 inline-flex rounded-full bg-[#111e46] px-6 py-2.5 font-kanit text-sm text-white transition-colors hover:bg-[#a28757]"
            >
              {t("ข่าวสารและกิจกรรมทั้งหมด")}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

/** Reads ?slug= for /news/view/ */
export function NewsViewer() {
  const slug = useSearchParams().get("slug") ?? "";
  return <NewsArticleLive slug={slug} />;
}
