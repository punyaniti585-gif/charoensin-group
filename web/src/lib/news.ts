"use client";

import { useMemo } from "react";
import { useLanguage } from "@/components/common/LanguageSwitcher";
import { NEWS_CATEGORIES, NEWS_CATEGORY_SLUGS, getAllNews, type NewsCategory, type NewsItem } from "@/data/news-data";
import { createLiveStore, restGet, useLive } from "@/lib/live";

/* ==========================================================================
   News (browser → Supabase table news_articles, migration 006)
   --------------------------------------------------------------------------
   Published rows replace the stories built into news-data.ts on /news, the
   home page and the article pages. The built-in stories are shown until the
   table answers, and stay if it cannot be reached.

   Every field is rendered as plain text by React (no HTML is ever injected),
   and picture / link addresses are checked here again before they are used.
   ========================================================================== */

interface NewsRow {
  id: string;
  slug: string;
  category: string;
  title_th: string;
  title_en: string | null;
  excerpt_th: string | null;
  excerpt_en: string | null;
  content_th: string;
  content_en: string | null;
  highlights: string[];
  highlights_en: string[];
  cover_image_url: string | null;
  gallery: string[];
  external_url: string | null;
  published_at: string;
  featured: boolean;
}

const COLUMNS =
  "id,slug,category,title_th,title_en,excerpt_th,excerpt_en,content_th,content_en,highlights,highlights_en,cover_image_url,gallery,external_url,published_at,featured";

const DEFAULT_COVER = "/img/businesses/building.webp";
/** A file of this site or an https address — never javascript: / data: */
const IMAGE_RE = /^(\/img\/|https:\/\/)[^\s<>"']+$/;
const LINK_RE = /^https:\/\/[^\s<>"']+$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,79}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : []);

const isRows = (v: unknown): v is NewsRow[] =>
  Array.isArray(v) && v.every((r) => typeof r === "object" && r !== null && typeof (r as NewsRow).slug === "string" && typeof (r as NewsRow).title_th === "string");

const newsStore = createLiveStore<NewsRow[]>(
  "csg-live-news-v1",
  () => restGet<NewsRow>(`news_articles?select=${COLUMNS}&published=eq.true&order=published_at.desc,created_at.desc&limit=200`, "news"),
  isRows,
);

const categoryOf = (key: string): NewsCategory => NEWS_CATEGORIES.find((c) => NEWS_CATEGORY_SLUGS[c] === key) ?? "ประกาศบริษัท";

function toItem(r: NewsRow, english: boolean): NewsItem | null {
  const slug = text(r.slug);
  const titleTh = text(r.title_th);
  if (!SLUG_RE.test(slug) || !titleTh || !DATE_RE.test(text(r.published_at))) return null;
  const pick = (th: unknown, en: unknown) => (english && text(en)) || text(th);
  const highlights = english && list(r.highlights_en).length ? list(r.highlights_en) : list(r.highlights);
  const cover = text(r.cover_image_url);
  const link = text(r.external_url);
  const gallery = list(r.gallery).filter((src) => IMAGE_RE.test(src));
  return {
    id: text(r.id) || slug,
    slug,
    title: pick(titleTh, r.title_en),
    category: categoryOf(text(r.category)),
    date: text(r.published_at).slice(0, 10),
    excerpt: pick(r.excerpt_th, r.excerpt_en),
    content: pick(r.content_th, r.content_en)
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean),
    image: IMAGE_RE.test(cover) ? cover : DEFAULT_COVER,
    externalUrl: LINK_RE.test(link) ? link : "",
    featured: r.featured === true,
    highlights,
    gallery: gallery.length ? gallery : undefined,
  };
}

/**
 * All published news, newest first.
 * live = false → these are the stories built into the site (Supabase has not
 * answered, or is not configured).
 */
export function useNews(): { items: NewsItem[]; live: boolean } {
  const rows = useLive(newsStore);
  const [lang] = useLanguage();
  const english = lang !== "th";
  return useMemo(() => {
    if (!rows) return { items: getAllNews(), live: false };
    const items = rows
      .map((r) => toItem(r, english))
      .filter((n): n is NewsItem => n !== null)
      .sort((a, b) => b.date.localeCompare(a.date));
    // Nothing published: keep the built-in stories so the news sections are never empty
    if (items.length === 0) return { items: getAllNews(), live: false };
    return { items, live: true };
  }, [rows, english]);
}

/** Headline story: newest item marked featured, else the newest item */
export const featuredOf = (items: NewsItem[]): NewsItem | undefined => items.find((n) => n.featured) ?? items[0];

/** Same-category stories first, topped up with the latest others */
export function relatedOf(items: NewsItem[], item: NewsItem, n = 3): NewsItem[] {
  const others = items.filter((x) => x.slug !== item.slug);
  return [...others.filter((x) => x.category === item.category), ...others.filter((x) => x.category !== item.category)].slice(0, n);
}
