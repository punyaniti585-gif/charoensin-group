"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Images, Play, X } from "lucide-react";
import { newsHref, type NewsCategory, type NewsItem } from "@/data/news-data";
import { useNews } from "@/lib/news";
import type { VentureVideo } from "@/data/ventures-data";
import { useVentures } from "@/lib/site-content";
import VideoModal from "@/components/home/VideoModal";
import { useT } from "@/i18n";
import NewsCard from "./NewsCard";
import { SectionHeading } from "./Reveal";

const ease = [0.22, 1, 0.36, 1] as const;
const SHELL = "mx-auto w-full max-w-[1680px] px-3 sm:px-5 lg:px-6";
const CARD = "rounded-3xl border border-[#D4AF37]/25 bg-white p-4 sm:p-6 lg:p-8";

/* ================================================================== */
/* 1 · ข่าวประชาสัมพันธ์ — 3×2 grid + numbered pagination               */
/* ================================================================== */

const PER_PAGE = 6;

/** 1 2 3 … 9 style page list */
function pageList(cur: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const s = new Set([1, total, cur - 1, cur, cur + 1]);
  const out: (number | "…")[] = [];
  let last = 0;
  for (const p of [...s].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)) {
    if (p - last > 1) out.push("…");
    out.push(p);
    last = p;
  }
  return out;
}

export const PressGrid = React.forwardRef<
  HTMLElement,
  { items: NewsItem[]; filter: "all" | NewsCategory; onClear: () => void }
>(function PressGrid({ items, filter, onClear }, ref) {
  const { t, tf } = useT();
  // Page is tied to the result list it was chosen for → a new filter / search starts at page 1
  const [paged, setPaged] = useState<{ items: NewsItem[]; page: number }>({ items, page: 1 });
  const page = paged.items === items ? paged.page : 1;
  const total = Math.max(1, Math.ceil(items.length / PER_PAGE));
  const listTop = useRef<HTMLDivElement>(null);


  const shown = items.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const goPage = (p: number) => {
    setPaged({ items, page: p });
    listTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section ref={ref} id="news-list" aria-labelledby="press-title" className={`${SHELL} scroll-mt-24`}>
      <div className={CARD}>
        <SectionHeading
          id="press-title"
          eyebrow="Press releases"
          title={t("ข่าวประชาสัมพันธ์")}
          lead={t("ข่าวสาร ประกาศ และความเคลื่อนไหวล่าสุดจากกลุ่มบริษัทเจริญสิน")}
          aside={
            <div className="leading-relaxed flex flex-wrap items-center gap-2 font-sarabun text-[15px] text-[#14171F]/70" aria-live="polite">
              {filter !== "all" && (
                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#FAF3E3] px-3 py-1 font-kanit text-sm text-[#6B5A3A] hover:border-[#a28757]"
                >
                  {t(filter)}
                  <X aria-label={t("ล้างตัวกรอง")} className="h-3.5 w-3.5" />
                </button>
              )}
              <span>{tf("พบ {n} รายการ", { n: items.length })}</span>
            </div>
          }
        />

        <div ref={listTop} className="scroll-mt-28" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.ul
            key={`${page}-${items.length}-${filter}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35, ease }}
            className="mt-7 grid grid-cols-1 gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3"
          >
            {shown.map((n, i) => (
              <motion.li
                key={n.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.6, ease, delay: (i % 3) * 0.08 }}
              >
                <NewsCard item={n} variant="press" />
              </motion.li>
            ))}
          </motion.ul>
        </AnimatePresence>

        {items.length === 0 && (
          <div className="mt-6 rounded-2xl border border-dashed border-[#D4AF37]/40 p-10 text-center font-sarabun text-[#14171F]/70">
            {t("ไม่พบข่าวที่ตรงกับเงื่อนไข ลองเปลี่ยนหมวดหมู่หรือคำค้นหา")}
          </div>
        )}

        {total > 1 && (
          <nav aria-label={t("เลือกหน้า")} className="mt-10 flex justify-center">
            <div className="flex items-center gap-1 rounded-full border border-[#D4AF37]/30 bg-[#FFFDF8] p-1.5 shadow-[0_10px_24px_-18px_rgba(60,45,20,0.4)]">
              <button
                type="button"
                onClick={() => goPage(page - 1)}
                disabled={page === 1}
                aria-label={t("หน้าก่อนหน้า")}
                className="grid h-9 w-9 place-items-center rounded-full text-[#17295e] transition-colors hover:bg-[#FAF3E3] disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {pageList(page, total).map((p, i) =>
                p === "…" ? (
                  <span key={`e${i}`} className="w-6 text-center font-inter text-sm text-[#14171F]/70">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => goPage(p)}
                    aria-current={p === page ? "page" : undefined}
                    className={`relative h-9 min-w-9 rounded-full px-2 font-inter text-sm tabular-nums transition-colors ${
                      p === page ? "text-white" : "text-[#17295e]/70 hover:bg-[#FAF3E3]"
                    }`}
                  >
                    {p === page && <motion.span layoutId="press-page" className="absolute inset-0 rounded-full bg-[#17295e]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                    <span className="relative">{p}</span>
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => goPage(page + 1)}
                disabled={page === total}
                aria-label={t("หน้าถัดไป")}
                className="grid h-9 w-9 place-items-center rounded-full text-[#17295e] transition-colors hover:bg-[#FAF3E3] disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </nav>
        )}
      </div>
    </section>
  );
});

/* ================================================================== */
/* 2 · กิจกรรม — center-focus carousel                                  */
/* ================================================================== */

const ACTIVITY_CATEGORIES: NewsCategory[] = ["กิจกรรมองค์กร", "ความยั่งยืน"];
const AUTO_MS = 5000;

export function ActivitiesCarousel() {
  const { t, tf, date } = useT();
  const reduce = useReducedMotion();
  const { items: all } = useNews();
  const items = useMemo(() => all.filter((n) => ACTIVITY_CATEGORIES.includes(n.category)), [all]);
  const n = items.length;
  const [cur, setCur] = useState(0);
  const [hover, setHover] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const inView = useInView(boxRef, { amount: 0.4 });

  const step = useCallback((d: number) => setCur((c) => (c + d + n) % n), [n]);
  useEffect(() => {
    if (hover || !inView || reduce || n < 2) return;
    const id = window.setTimeout(() => step(1), AUTO_MS);
    return () => window.clearTimeout(id);
  }, [cur, hover, inView, reduce, n, step]);

  // Swipe
  const sw = useRef<number | null>(null);

  if (n === 0) return null;
  const rel = (i: number) => {
    let k = (i - cur + n) % n;
    if (k > n / 2) k -= n;
    return k;
  };

  return (
    <section aria-labelledby="activities-title" className={SHELL}>
      <div className={`${CARD} overflow-hidden`}>
        <SectionHeading
          id="activities-title"
          eyebrow="Activities"
          title={t("กิจกรรม")}
          lead={t("ภาพบรรยากาศกิจกรรมองค์กรและกิจกรรมเพื่อสังคม")}
          aside={
            <div className="flex items-center gap-2">
              <span className="mr-1 font-inter text-sm tabular-nums text-[#7D6532]" aria-live="polite">
                {String(cur + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
              </span>
              {[
                { d: -1, Icon: ArrowLeft, label: t("กิจกรรมก่อนหน้า") },
                { d: 1, Icon: ArrowRight, label: t("กิจกรรมถัดไป") },
              ].map(({ d, Icon, label }) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => step(d)}
                  aria-label={label}
                  className="grid h-10 w-10 place-items-center rounded-full border border-[#D4AF37]/40 bg-white text-[#6B5A3A] transition-colors hover:border-[#17295e] hover:bg-[#17295e] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757]"
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          }
        />

        <div
          ref={boxRef}
          role="region"
          aria-roledescription="carousel"
          aria-label={t("กิจกรรม")}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          onPointerDown={(e) => (sw.current = e.clientX)}
          onPointerUp={(e) => {
            if (sw.current === null) return;
            const dx = e.clientX - sw.current;
            sw.current = null;
            if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
          }}
          className="relative mt-8 [touch-action:pan-y]"
        >
          {/* Sizer: the centre card's footprint sets the height */}
          <div aria-hidden className="invisible mx-auto w-[82%] sm:w-[62%] lg:w-[52%]">
            <div className="aspect-[16/10]" />
            <div className="h-24" />
          </div>
          {items.map((item, i) => {
            const k = rel(i);
            const on = k === 0;
            const visible = Math.abs(k) <= 1;
            return (
              <motion.article
                key={item.id}
                aria-hidden={!on}
                initial={false}
                animate={{ x: `${-50 + k * 88}%`, scale: on ? 1 : 0.8, opacity: on ? 1 : visible ? 0.5 : 0 }}
                transition={{ duration: 0.75, ease }}
                style={{ zIndex: on ? 3 : visible ? 2 : 1, pointerEvents: visible ? "auto" : "none" }}
                className="absolute left-1/2 top-0 w-[82%] sm:w-[62%] lg:w-[52%]"
              >
                <Link
                  href={newsHref(item)}
                  tabIndex={on ? 0 : -1}
                  onClick={(e) => {
                    if (!on) {
                      e.preventDefault();
                      setCur(i);
                    }
                  }}
                  className="group block focus-visible:outline-none"
                >
                  <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#E9DFCC] shadow-[0_30px_60px_-36px_rgba(60,45,20,0.6)]">
                    <Image src={item.image} alt="" fill sizes="(max-width: 1024px) 82vw, 52vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-105" />
                    <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 font-kanit text-sm text-[#17295e] shadow-sm">{t(item.category)}</span>
                    {item.gallery && item.gallery.length > 1 && (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#17295e]/80 px-2.5 py-1 font-inter text-sm text-[#F3E7C9]">
                        <Images aria-hidden className="h-3.5 w-3.5" />
                        {tf("{n} ภาพ", { n: item.gallery.length })}
                      </span>
                    )}
                  </div>
                  <div className={`px-1 pt-4 text-center transition-opacity duration-500 ${on ? "opacity-100" : "opacity-0"}`}>
                    <h3 className="font-kanit text-lg leading-snug text-[#17295e] line-clamp-1 sm:text-xl">{t(item.title)}</h3>
                    <p className="leading-relaxed mt-1 font-sarabun text-[15px] text-[#14171F]/70">
                      <time dateTime={item.date}>{date(item.date)}</time> · <span className="text-[#7D6532] group-hover:underline">{t("ดูภาพบรรยากาศ")}</span>
                    </p>
                  </div>
                </Link>
              </motion.article>
            );
          })}
        </div>

        {/* Dots */}
        <div className="mt-4 flex justify-center gap-1.5">
          {items.map((it, i) => (
            <button
              key={it.id}
              type="button"
              onClick={() => setCur(i)}
              aria-label={`${tf("กิจกรรม {i}", { i: i + 1 })}: ${t(it.title)}`}
              aria-current={i === cur || undefined}
              className="grid h-6 place-items-center px-0.5"
            >
              <span className={`block h-1.5 rounded-full transition-[width,background-color] duration-500 ${i === cur ? "w-8 bg-[#a28757]" : "w-1.5 bg-[#a28757]/35"}`} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ================================================================== */
/* 3 · วิดีโอ — 3-column grid + modal                                   */
/* ================================================================== */

export function VideoShowcase() {
  const { t, name } = useT();
  const [video, setVideo] = useState<VentureVideo | null>(null);
  const ventures = useVentures();
  const videos = useMemo(
    () =>
      ventures
        .filter((v) => v.video)
        .map((v) => ({ id: v.id, code: v.code, video: v.video!, poster: v.mediaImage ?? v.heroImage, th: v.nameTh, en: v.nameEn })),
    [ventures]
  );
  if (videos.length === 0) return null;

  return (
    <section aria-labelledby="videos-title" className={SHELL}>
      <div className={CARD}>
        <SectionHeading id="videos-title" eyebrow="Videos" title={t("วิดีโอ")} lead={t("วิดีโอแนะนำธุรกิจและกิจกรรมของกลุ่มบริษัทเจริญสิน")} />
        <ul className="mt-7 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((v, i) => (
            <motion.li
              key={v.id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease, delay: (i % 3) * 0.08 }}
            >
              <button
                type="button"
                onClick={() => setVideo(v.video)}
                className="group block w-full text-left transition-transform duration-500 hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757] focus-visible:ring-offset-4 rounded-2xl"
              >
                <div className="relative aspect-video overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#17295e]">
                  <Image src={v.poster} alt="" fill sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 540px" className="object-cover opacity-90 transition-transform duration-700 ease-out group-hover:scale-105" />
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0f1b40]/70 via-transparent to-transparent" />
                  <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 font-inter text-sm font-medium tracking-[0.12em] text-[#17295e] shadow-sm">{v.code}</span>
                  <span aria-hidden className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center">
                    <span className="absolute inset-0 rounded-full bg-[#C8A96A]/40 transition-transform duration-500 group-hover:scale-125" />
                    <span className="relative grid h-14 w-14 place-items-center rounded-full bg-[#C8A96A] text-[#17295e] shadow-lg transition-transform duration-500 group-hover:scale-110">
                      <Play className="ml-0.5 h-6 w-6 fill-current" />
                    </span>
                  </span>
                </div>
                <h3 className="mt-4 px-1 font-kanit text-lg leading-snug text-[#17295e] line-clamp-2 transition-colors group-hover:text-[#6B5A3A]">{t(v.video.title)}</h3>
                <p className="leading-relaxed mt-1 px-1 font-sarabun text-[15px] text-[#14171F]/70">{name(v.th, v.en)}</p>
              </button>
            </motion.li>
          ))}
        </ul>
      </div>
      <VideoModal video={video} onClose={() => setVideo(null)} />
    </section>
  );
}
