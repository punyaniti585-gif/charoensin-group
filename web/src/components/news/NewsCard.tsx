"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { newsHref, type NewsItem } from "@/data/news-data";
import { useT } from "@/i18n";

/**
 * News card — /news grid and related stories. A 4:5 rounded cover with a
 * champagne category chip, then date, title and a two-line summary below.
 * Hover lifts the card (translate) and zooms the cover to 105%.
 */
export default function NewsCard({
  item,
  eager = false,
  variant = "portrait",
}: {
  item: NewsItem;
  eager?: boolean;
  /** portrait = 4:5 cover, cream chip (related stories); press = 4:3 cover, white chip, no excerpt (press grid) */
  variant?: "portrait" | "press";
}) {
  const { t, date } = useT();
  const press = variant === "press";

  return (
    <Link
      href={newsHref(item)}
      className="group block h-full rounded-2xl transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757] focus-visible:ring-offset-4"
    >
      <div className={`relative ${press ? "aspect-[4/3]" : "aspect-[4/5]"} overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#E9DFCC] shadow-[0_16px_34px_-26px_rgba(60,45,20,0.5)] transition-shadow duration-500 group-hover:shadow-[0_30px_50px_-28px_rgba(60,45,20,0.55)]`}>
        <Image
          src={item.image}
          alt={t(item.title)}
          fill
          loading={eager ? "eager" : "lazy"}
          sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 400px"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <span className={`absolute left-3 top-3 rounded-full px-3 py-1 font-kanit text-sm ${press ? "bg-white text-[#17295e] shadow-sm" : "border border-[#D4AF37]/40 bg-[#FAF3E3]/95 text-[#6B5A3A]"}`}>
          {t(item.category)}
        </span>
        <span
          aria-hidden
          className="absolute bottom-3 right-3 grid h-9 w-9 translate-y-2 place-items-center rounded-full bg-white/95 text-[#17295e] opacity-0 transition-[opacity,transform] duration-500 group-hover:translate-y-0 group-hover:opacity-100"
        >
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
      <div className="px-1 pt-4">
        <time dateTime={item.date} className="leading-relaxed font-sarabun text-sm text-[#7D6532]">
          {date(item.date)}
        </time>
        <h3 className="mt-1.5 font-kanit text-lg font-normal leading-snug text-[#17295e] line-clamp-2 transition-colors group-hover:text-[#6B5A3A]">
          {t(item.title)}
        </h3>
        {!press && <p className="mt-1.5 font-sarabun text-[15px] leading-relaxed text-[#14171F]/70 line-clamp-2">{t(item.excerpt)}</p>}
      </div>
    </Link>
  );
}
