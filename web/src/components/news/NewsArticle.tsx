"use client";

import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Expand, ExternalLink, Sparkles, Tag, X } from "lucide-react";
import { NEWS_INDEX_HREF, newsCategoryHref, type NewsItem } from "@/data/news-data";
import { useT } from "@/i18n";
import NewsCard from "./NewsCard";
import ShareButtons from "./ShareButtons";
import { FadeItem, MaskLine, RevealGroup, SectionHeading } from "./Reveal";

const ease = [0.22, 1, 0.36, 1] as const;
const SHELL = "mx-auto w-full max-w-[1680px] px-3 sm:px-5 lg:px-6";
const CARD = "rounded-3xl border border-[#D4AF37]/25 bg-white";

/**
 * /news/[slug] — premium corporate article.
 *   Header: back link, champagne category chip, date, large masked title, lead.
 *   Body (lg: content + sticky sidebar):
 *     main — large rounded main photo, thumbnail grid (every photo opens the
 *            full-screen lightbox: ← → keys, Esc), article text.
 *     side — Key Highlights, share buttons, story facts + original source.
 *   Footer: related news and activities (4 cards).
 */
export default function NewsArticle({ item, related }: { item: NewsItem; related: NewsItem[] }) {
  const { t, tf, date } = useT();
  const photos = item.gallery?.length ? item.gallery : [item.image];
  const [box, setBox] = useState<number | null>(null);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-3 py-3 sm:gap-4 sm:py-5">
        <article className={SHELL}>
          <div className={`${CARD} px-4 py-8 sm:px-8 sm:py-12 lg:px-12`}>
            {/* ---------- Header ---------- */}
            <RevealGroup as="header" className="max-w-5xl" amount={0.2}>
              <FadeItem>
                <Link
                  href={NEWS_INDEX_HREF}
                  className="group inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 px-4 py-2 font-kanit text-sm text-[#6B5A3A] transition-colors hover:border-[#a28757] hover:bg-[#FAF3E3]"
                >
                  <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-0.5" />
                  {t("ข่าวสารและกิจกรรมทั้งหมด")}
                </Link>
              </FadeItem>
              <FadeItem className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href={newsCategoryHref(item.category)}
                  className="rounded-full bg-gradient-to-r from-[#a28757] to-[#C8A96A] px-3.5 py-1 font-kanit text-sm text-white shadow-sm transition-opacity hover:opacity-90"
                >
                  {t(item.category)}
                </Link>
                <time dateTime={item.date} className="leading-relaxed inline-flex items-center gap-1.5 font-sarabun text-[15px] text-[#14171F]/70">
                  <CalendarDays aria-hidden className="h-4 w-4 text-[#7D6532]" />
                  {date(item.date)}
                </time>
              </FadeItem>
              <h1 className="mt-5 font-kanit text-3xl font-normal leading-[1.15] text-[#17295e] sm:text-5xl lg:text-[3.6rem]">
                <MaskLine>{t(item.title)}</MaskLine>
              </h1>
              <FadeItem>
                <p className="mt-5 max-w-3xl font-sarabun text-lg leading-relaxed text-[#14171F]/70 sm:text-xl">{t(item.excerpt)}</p>
              </FadeItem>
              <FadeItem>
                <span aria-hidden className="mt-8 block h-px w-24 bg-gradient-to-r from-[#C8A96A] to-transparent" />
              </FadeItem>
            </RevealGroup>

            {/* ---------- Body ---------- */}
            <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_380px]">
              <div className="min-w-0">
                {/* Main photo */}
                <motion.button
                  type="button"
                  onClick={() => setBox(0)}
                  aria-label={t("ขยายภาพ")}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, ease, delay: 0.2 }}
                  className="group relative block aspect-[16/9] w-full overflow-hidden rounded-3xl border border-[#D4AF37]/25 bg-[#E9DFCC] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757]"
                >
                  <Image src={photos[0]} alt={t(item.title)} fill preload sizes="(max-width: 1024px) 100vw, 1100px" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
                  <span className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-[#17295e] opacity-0 shadow-md transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                    <Expand className="h-4 w-4" />
                  </span>
                </motion.button>

                {/* Thumbnail grid */}
                {photos.length > 1 && (
                  <div className="mt-4">
                    <p className="mb-2 px-1 font-kanit text-sm text-[#6B5A3A]">
                      {t("แกลเลอรีภาพ")} <span className="font-inter text-sm text-[#7D6532]">({photos.length})</span>
                    </p>
                    <ul className="grid grid-cols-4 gap-2 sm:gap-3">
                      {photos.map((src, i) => (
                        <motion.li
                          key={src}
                          initial={{ opacity: 0, y: 16 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.5, ease, delay: i * 0.06 }}
                        >
                          <button
                            type="button"
                            onClick={() => setBox(i)}
                            aria-label={tf("ภาพที่ {i}", { i: i + 1 })}
                            className="group relative block aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#D4AF37]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757]"
                          >
                            <Image src={src} alt="" fill sizes="(max-width: 640px) 30vw, 260px" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                            <span className="absolute inset-0 bg-[#17295e]/0 transition-colors duration-300 group-hover:bg-[#17295e]/20" />
                          </button>
                        </motion.li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Text */}
                <RevealGroup className="mt-10 max-w-3xl space-y-6 font-sarabun text-[17px] leading-[1.95] text-[#14171F]/80" amount={0.1} stagger={0.12}>
                  {item.content.map((para, i) => (
                    <FadeItem key={i}>
                      <p className={i === 0 ? "text-lg text-[#14171F]/90" : ""}>
                        {t(para)}
                      </p>
                    </FadeItem>
                  ))}
                </RevealGroup>
              </div>

              {/* Sidebar */}
              <aside className="lg:sticky lg:top-28 lg:self-start">
                <RevealGroup className="flex flex-col gap-4" amount={0.1}>
                  {item.highlights && item.highlights.length > 0 && (
                    <FadeItem>
                      <section aria-labelledby="hl-title" className="rounded-2xl border border-[#D4AF37]/35 bg-gradient-to-br from-[#FFFDF8] to-[#FAF3E3] p-5">
                        <h2 id="hl-title" className="flex items-center gap-2 font-kanit text-base text-[#17295e]">
                          <Sparkles aria-hidden className="h-4 w-4 text-[#C8A96A]" />
                          {t("ประเด็นสำคัญ")} <span className="font-inter text-sm uppercase tracking-[0.22em] text-[#7D6532]">Key highlights</span>
                        </h2>
                        <ol className="mt-3 space-y-3">
                          {item.highlights.map((h, i) => (
                            <li key={h} className="flex gap-3 font-sarabun text-[15px] leading-relaxed text-[#14171F]/80">
                              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#17295e] font-inter text-sm text-[#F3E7C9]">{i + 1}</span>
                              {t(h)}
                            </li>
                          ))}
                        </ol>
                      </section>
                    </FadeItem>
                  )}

                  <FadeItem>
                    <section aria-labelledby="share-title" className="rounded-2xl border border-[#D4AF37]/25 bg-white p-5">
                      <h2 id="share-title" className="font-kanit text-base text-[#17295e]">
                        {t("แชร์ข่าวนี้")}
                      </h2>
                      <div className="mt-3">
                        <ShareButtons title={item.title} externalUrl={item.externalUrl} />
                      </div>
                    </section>
                  </FadeItem>

                  <FadeItem>
                    <dl className="leading-relaxed rounded-2xl bg-[#17295e] p-5 font-sarabun text-[15px] text-white/80">
                      <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                        <dt className="inline-flex items-center gap-2 text-white/55">
                          <Tag aria-hidden className="h-4 w-4 text-[#C8A96A]" />
                          {t("หมวดหมู่")}
                        </dt>
                        <dd>
                          <Link href={newsCategoryHref(item.category)} className="font-kanit text-[#F3E7C9] hover:underline">
                            {t(item.category)}
                          </Link>
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3 border-b border-white/10 py-3">
                        <dt className="inline-flex items-center gap-2 text-white/55">
                          <CalendarDays aria-hidden className="h-4 w-4 text-[#C8A96A]" />
                          {t("วันที่เผยแพร่")}
                        </dt>
                        <dd>{date(item.date)}</dd>
                      </div>
                      {item.externalUrl && <div className="pt-3">
                        <a
                          href={item.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 font-kanit text-[#F3E7C9] hover:text-white"
                        >
                          {t("เปิดลิงก์ต้นฉบับ")}
                          <ExternalLink aria-hidden className="h-4 w-4" />
                        </a>
                      </div>}
                    </dl>
                  </FadeItem>
                </RevealGroup>
              </aside>
            </div>
          </div>
        </article>

        {related.length > 0 && (
          <section aria-labelledby="related-title" className={SHELL}>
            <div className={`${CARD} p-4 sm:p-6 lg:p-8`}>
              <SectionHeading id="related-title" eyebrow="Related" title={t("ข่าวสารและกิจกรรมที่เกี่ยวข้อง")} />
              <ul className="mt-7 grid grid-cols-1 gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
                {related.map((n, i) => (
                  <motion.li
                    key={n.id}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.6, ease, delay: (i % 4) * 0.08 }}
                  >
                    <NewsCard item={n} />
                  </motion.li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </div>

      <Lightbox photos={photos} index={box} title={t(item.title)} onIndex={setBox} />
    </MotionConfig>
  );
}

const noopSubscribe = () => () => {};

/** Full-screen photo viewer, portalled to <body> */
function Lightbox({
  photos,
  index,
  title,
  onIndex,
}: {
  photos: string[];
  index: number | null;
  title: string;
  onIndex: (i: number | null) => void;
}) {
  const { t, tf } = useT();
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const n = photos.length;
  const step = useCallback((d: number) => index !== null && onIndex((index + d + n) % n), [index, n, onIndex]);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onIndex(null);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, onIndex, step]);

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {index !== null && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0f1b40]/92 p-4 sm:p-10"
          onClick={() => onIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div className="relative h-full w-full max-w-6xl" onClick={(e) => e.stopPropagation()}>
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div
                key={photos[index]}
                className="absolute inset-0"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                <Image src={photos[index]} alt={`${title} — ${tf("ภาพที่ {i}", { i: index + 1 })}`} fill sizes="100vw" className="object-contain" />
              </motion.div>
            </AnimatePresence>
          </div>
          <button
            type="button"
            onClick={() => onIndex(null)}
            autoFocus
            aria-label={t("ปิด")}
            className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-[#C8A96A] hover:text-[#17295e]"
          >
            <X className="h-5 w-5" />
          </button>
          {n > 1 && (
            <>
              {[
                { d: -1, Icon: ChevronLeft, label: t("ภาพก่อนหน้า"), side: "left-3 sm:left-6" },
                { d: 1, Icon: ChevronRight, label: t("ภาพถัดไป"), side: "right-3 sm:right-6" },
              ].map(({ d, Icon, label, side }) => (
                <button
                  key={d}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    step(d);
                  }}
                  aria-label={label}
                  className={`absolute top-1/2 ${side} grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-[#C8A96A] hover:text-[#17295e]`}
                >
                  <Icon className="h-6 w-6" />
                </button>
              ))}
              <span className="absolute bottom-5 left-1/2 -translate-x-1/2 font-inter text-sm tabular-nums text-white/80">
                {index + 1} / {n}
              </span>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
