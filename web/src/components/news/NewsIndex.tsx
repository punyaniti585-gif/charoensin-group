"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, MotionConfig, motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowRight, Check, ChevronDown, LayoutGrid, Search, X } from "lucide-react";
import {
  NEWS_CATEGORIES,
  NEWS_CATEGORY_SLUGS,
  NEWS_INDEX_HREF,
  categoryFromSlug,
  newsHref,
  type NewsCategory,
  type NewsItem,
} from "@/data/news-data";
import { featuredOf, useNews } from "@/lib/news";
import { useT } from "@/i18n";
import DeskCalendar from "./DeskCalendar";
import { ActivitiesCarousel, PressGrid, VideoShowcase } from "./NewsSections";

type Filter = "all" | NewsCategory;
const ease = [0.22, 1, 0.36, 1] as const;
const HERO_COUNT = 5;
const AUTO_S = 6; // seconds per hero story

/** Wide group photos: shown whole — no settle-zoom, and on phones a full-width band on top instead of a crop */
const STILL_COVERS = new Set(["/img/news/careers-team.webp"]);

/** Headline that breaks between phrases (at the spaces) and balances its lines — no stray word on line 2 */
function BalancedTitle({ text }: { text: string }) {
  const phrases = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {phrases.map((p, i) => (
        <React.Fragment key={i}>
          <span className="inline-block">{p}</span>
          {i < phrases.length - 1 ? " " : null}
        </React.Fragment>
      ))}
    </>
  );
}

/** Wide container + champagne card shell */
const SHELL = "mx-auto w-full max-w-[1680px] px-3 sm:px-5 lg:px-6";

/* Orbit geometry (lg+): a 300×640 rail on the hero's right edge. Circles sit on
   a circle of radius R centred off-canvas to the right, so the visible arc bows
   left; the active story sits at the arc's leftmost point inside a fixed gold ring. */
const RAIL_W = 300;
const RAIL_H = 640;
const R = 360;
const CX = 100 + R;
const CY = RAIL_H / 2;
const STEP = 0.5; // radians between neighbours
const BALL = 120; // circle diameter before scaling
function orbitPos(k: number) {
  const a = k * STEP;
  return { x: CX - R * Math.cos(a) - BALL / 2, y: CY + R * Math.sin(a) - BALL / 2 };
}

/**
 * /news — Orbital hero + floating capsule bar + 4-column grid.
 *   Hero: the latest stories (featured first) cross-fade full-bleed behind an
 *   editorial headline, a thin vertical rule and the summary. Three photo
 *   circles ride an orbit line on the right (centre = current, ringed); they
 *   auto-advance every 6s (paused on hover / focus / off screen / reduced
 *   motion) and any circle can be clicked. Below lg the circles become a row.
 *   Capsule bar: straddles the hero's bottom edge — category menu, live
 *   search, and a round action button that jumps to the results.
 *   Grid: 4:5 cards fading up in a stagger; ?cat= keeps Navbar links working.
 * Motion is transform / opacity only.
 */
export default function NewsIndex() {
  const { t } = useT();
  const router = useRouter();
  // Published rows of news_articles; the built-in stories until Supabase answers
  const { items: all } = useNews();

  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLElement>(null);
  /** Last ?cat value this page wrote itself, so only outside navigation scrolls */
  const ownCat = useRef<string | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter(
      (n) =>
        (filter === "all" || n.category === filter) &&
        (!q ||
          [n.title, n.excerpt, n.category, ...n.content, t(n.title), t(n.excerpt), t(n.category)].some((s) =>
            s.toLowerCase().includes(q)
          ))
    );
  }, [all, filter, query, t]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: all.length };
    for (const n of all) c[n.category] = (c[n.category] ?? 0) + 1;
    return c;
  }, [all]);

  const scrollToList = useCallback(() => {
    requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);

  // ?cat=… → filter (Navbar links, back/forward). Scroll to the list when it came from outside.
  const onUrlCat = useCallback(
    (slug: string | null) => {
      const cat = categoryFromSlug(slug);
      setFilter(cat ?? "all");
      if (slug && cat && ownCat.current !== slug) scrollToList();
      ownCat.current = slug;
    },
    [scrollToList]
  );

  const choose = (c: Filter) => {
    setFilter(c);
    const slug = c === "all" ? null : NEWS_CATEGORY_SLUGS[c];
    ownCat.current = slug;
    router.replace(slug ? `${NEWS_INDEX_HREF}/?cat=${slug}` : `${NEWS_INDEX_HREF}/`, { scroll: false });
  };

  return (
    <MotionConfig reducedMotion="user">
      <Suspense fallback={null}>
        <CategoryFromUrl onChange={onUrlCat} />
      </Suspense>

      <div className="flex flex-col gap-3 py-3 sm:gap-4 sm:py-5">
        {/* ================= Hero + capsule bar ================= */}
        <section aria-labelledby="news-title" className={`${SHELL} pb-10 sm:pb-12`}>
          <div className="relative">
            <OrbitalHero all={all} />
            <div className="absolute inset-x-0 bottom-0 z-20 flex translate-y-1/2 justify-center px-3 sm:px-6">
              <CapsuleBar
                filter={filter}
                counts={counts}
                query={query}
                onFilter={choose}
                onQuery={setQuery}
                onGo={scrollToList}
              />
            </div>
          </div>
        </section>

        <DeskCalendar />
        <PressGrid ref={listRef} items={results} filter={filter} onClear={() => choose("all")} />
        <ActivitiesCarousel />
        <VideoShowcase />
      </div>
    </MotionConfig>
  );
}

/** Reads ?cat= client-side (static export) — isolated in Suspense so the page still prerenders */
function CategoryFromUrl({ onChange }: { onChange: (slug: string | null) => void }) {
  const cat = useSearchParams().get("cat");
  useEffect(() => onChange(cat), [cat, onChange]);
  return null;
}

/* ------------------------------------------------------------------ */
/* Orbital hero                                                        */
/* ------------------------------------------------------------------ */

function OrbitalHero({ all }: { all: NewsItem[] }) {
  const { t, tf, date } = useT();
  const reduce = useReducedMotion();
  const stories = useMemo(() => {
    const featured = featuredOf(all);
    return featured ? [featured, ...all.filter((n) => n.id !== featured.id)].slice(0, HERO_COUNT) : [];
  }, [all]);
  const n = stories.length;
  const half = Math.floor(n / 2);

  const [curRaw, setCur] = useState(0);
  // The list can get shorter when the live data arrives
  const cur = curRaw < n ? curRaw : 0;
  const [round, setRound] = useState(0); // restarts the progress bar
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const inView = useInView(boxRef, { amount: 0.3 });
  const paused = hover || focus || !inView || !!reduce;

  const go = useCallback(
    (i: number) => {
      setCur(((i % n) + n) % n);
      setRound((r) => r + 1);
    },
    [n]
  );
  const next = useCallback(() => {
    setCur((c) => (c + 1) % n);
    setRound((r) => r + 1);
  }, [n]);

  const story = stories[cur];
  const still = STILL_COVERS.has(story.image);
  /** Signed distance from the current story, wrapped to −half…+half */
  const rel = (i: number) => ((i - cur + n + half) % n) - half;

  return (
    <div
      ref={boxRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={t("ข่าวเด่น")}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setFocus(false)}
      className="relative isolate overflow-hidden rounded-3xl border border-[#D4AF37]/25 bg-[#2a1d10] lg:h-[640px]"
    >
      {/* Backgrounds: cross-fade with a slow settle */}
      <AnimatePresence initial={false}>
        <motion.div
          key={story.id}
          className={`-z-20 ${still ? "absolute inset-x-0 top-0 aspect-[2/1] lg:inset-0 lg:aspect-auto" : "absolute inset-0"}`}
          initial={{ opacity: 0, scale: still ? 1 : 1.06 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ opacity: { duration: 1.1, ease: "easeInOut" }, scale: { duration: 6, ease: "easeOut" } }}
        >
          <Image src={story.image} alt={t(story.title)} fill loading={cur === 0 ? "eager" : "lazy"} sizes="100vw" className="object-cover object-center" />
        </motion.div>
      </AnimatePresence>
      {/* Warm scrims for legibility */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-[#24170a]/90 via-[#24170a]/55 to-[#24170a]/15" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#24170a]/70 via-transparent to-[#24170a]/30" />

      <div className={`flex min-h-[600px] flex-col justify-between px-5 pb-24 pt-8 ${still ? "max-lg:!pt-[calc(47vw+1rem)]" : ""} sm:px-10 sm:pt-10 lg:h-full lg:min-h-0 lg:pb-28 lg:pl-14 lg:pr-[340px] lg:pt-12`}>
        {/* Top line: page title + counter */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="leading-relaxed font-inter text-sm font-medium uppercase tracking-[0.32em] text-[#E8D9B5]/80">News &amp; Activities</p>
            <h1 id="news-title" className="mt-2 font-kanit text-xl font-light text-[#F3E7C9] sm:text-2xl">
              {t("ข่าวสารและกิจกรรม")}
            </h1>
          </div>
          <div className="flex items-center gap-3 font-inter text-sm tabular-nums text-white/70" aria-live="polite">
            <span className="text-white">{String(cur + 1).padStart(2, "0")}</span>
            <span className="relative block h-px w-16 overflow-hidden bg-white/25">
              <span
                key={`${cur}-${round}`}
                className={`absolute inset-0 origin-left bg-[#C8A96A] ${reduce ? "" : "hero-dock-progress"}`}
                style={{ animationDuration: `${AUTO_S}s`, animationPlayState: paused ? "paused" : "running" }}
                onAnimationEnd={next}
              />
            </span>
            <span>{String(n).padStart(2, "0")}</span>
          </div>
        </div>

        {/* Headline + vertical rule + summary (slides in per story) */}
        <div className="mt-10 lg:mt-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={story.id}
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.55, ease }}
            >
              <p className="font-kanit text-sm text-[#E8D9B5]">
                {t(story.category)} · <time dateTime={story.date}>{date(story.date)}</time>
              </p>
              <h2 className="mt-3 max-w-4xl font-kanit text-[1.75rem] font-normal leading-[1.12] text-balance text-white sm:text-5xl lg:text-[2.8rem] xl:text-[3.6rem]">
                <BalancedTitle text={t(story.title)} />
              </h2>
              <div className="mt-6 flex max-w-2xl gap-5">
                <span aria-hidden className="w-px shrink-0 bg-gradient-to-b from-[#E8D9B5] to-[#E8D9B5]/10" />
                <div>
                  <p className="font-sarabun text-base leading-relaxed text-white/80 sm:text-lg">{t(story.excerpt)}</p>
                  <Link
                    href={newsHref(story)}
                    className="group/read mt-4 inline-flex items-center gap-2 font-kanit text-sm text-[#F3E7C9] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
                  >
                    {t("อ่านข่าวเต็ม")}
                    <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-300 group-hover/read:translate-x-1" />
                  </Link>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Mobile / tablet: circle row */}
        <div className="mt-8 flex items-center gap-4 lg:hidden">
          {stories.map((s, i) => {
            const on = i === cur;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`${tf("ข่าว {i}", { i: i + 1 })}: ${t(s.title)}`}
                aria-current={on || undefined}
                className={`relative shrink-0 overflow-hidden rounded-full border-2 transition-[transform,opacity] duration-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] ${
                  on ? "h-16 w-16 border-white opacity-100 ring-2 ring-[#C8A96A] ring-offset-2 ring-offset-transparent" : "h-11 w-11 border-white/60 opacity-70"
                }`}
              >
                <Image src={s.image} alt="" fill sizes="64px" className="object-cover" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop: orbital selector */}
      <div className="absolute inset-y-0 right-0 hidden lg:block" style={{ width: RAIL_W }}>
        <div className="absolute left-0 top-1/2 -translate-y-1/2" style={{ width: RAIL_W, height: RAIL_H }}>
          <svg aria-hidden className="absolute inset-0" width={RAIL_W} height={RAIL_H} viewBox={`0 0 ${RAIL_W} ${RAIL_H}`}>
            <circle cx={CX} cy={CY} r={R} fill="none" stroke="#F3E7C9" strokeOpacity="0.45" strokeWidth="1" />
            <circle cx={CX} cy={CY} r={R - 18} fill="none" stroke="#C8A96A" strokeOpacity="0.25" strokeWidth="1" strokeDasharray="2 6" />
          </svg>
          {/* Fixed highlight ring around the active slot */}
          <span
            aria-hidden
            className="absolute rounded-full border border-[#C8A96A]"
            style={{ width: BALL + 26, height: BALL + 26, left: orbitPos(0).x - 13, top: orbitPos(0).y - 13 }}
          />
          {stories.map((s, i) => {
            const k = rel(i);
            const visible = Math.abs(k) <= 1;
            const { x, y } = orbitPos(k);
            return (
              <motion.button
                key={s.id}
                type="button"
                onClick={() => go(i)}
                tabIndex={visible ? 0 : -1}
                aria-hidden={!visible}
                aria-label={`${tf("ข่าว {i}", { i: i + 1 })}: ${t(s.title)}`}
                aria-current={k === 0 || undefined}
                initial={false}
                animate={{ x, y, scale: k === 0 ? 1 : visible ? 0.62 : 0.4, opacity: k === 0 ? 1 : visible ? 0.85 : 0 }}
                whileHover={visible && k !== 0 ? { opacity: 1 } : undefined}
                transition={{ duration: 0.9, ease }}
                className="absolute left-0 top-0 overflow-hidden rounded-full border-2 border-white/90 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
                style={{ width: BALL, height: BALL, pointerEvents: visible ? "auto" : "none" }}
              >
                <Image src={s.image} alt="" fill sizes="120px" className="object-cover" />
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Floating capsule bar                                                */
/* ------------------------------------------------------------------ */

function CapsuleBar({
  filter,
  counts,
  query,
  onFilter,
  onQuery,
  onGo,
}: {
  filter: Filter;
  counts: Record<string, number>;
  query: string;
  onFilter: (f: Filter) => void;
  onQuery: (q: string) => void;
  onGo: () => void;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !wrapRef.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const label = filter === "all" ? t("ทั้งหมด") : t(filter);

  return (
    <div
      ref={wrapRef}
      className="relative flex w-full max-w-[880px] items-center gap-1 rounded-full border border-[#D4AF37]/25 bg-white p-1.5 shadow-[0_24px_50px_-20px_rgba(60,45,20,0.35),0_4px_14px_-6px_rgba(60,45,20,0.12)] sm:gap-2 sm:p-2"
    >
      {/* 1 · Category */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex min-w-0 shrink-0 items-center gap-2 rounded-full px-3 py-2 text-left transition-colors hover:bg-[#FAF3E3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757] sm:px-4"
      >
        <LayoutGrid aria-hidden className="h-4 w-4 shrink-0 text-[#7D6532]" />
        <span className="min-w-0">
          <span className="hidden font-inter text-sm uppercase tracking-[0.18em] text-[#7D6532] sm:block">{t("หมวดหมู่")}</span>
          <span className="block max-w-[6.5rem] truncate font-kanit text-sm text-[#17295e] sm:max-w-[11rem]">{label}</span>
        </span>
        <ChevronDown aria-hidden className={`h-4 w-4 shrink-0 text-[#17295e]/70 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>

      <span aria-hidden className="h-8 w-px shrink-0 bg-[#D4AF37]/30" />

      {/* 2 · Live search */}
      <label className="relative flex min-w-0 flex-1 items-center gap-2 px-2 sm:px-3">
        <Search aria-hidden className="h-4 w-4 shrink-0 text-[#7D6532]" />
        <span className="sr-only">{t("ค้นหาข่าวสารและกิจกรรม")}</span>
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onGo()}
          placeholder={t("ค้นหาหัวข้อหรือคำสำคัญ")}
          className="leading-relaxed w-full min-w-0 bg-transparent py-2 font-sarabun text-[15px] text-[#14171F] placeholder:text-[#14171F]/70 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button type="button" onClick={() => onQuery("")} aria-label={t("ล้างคำค้นหา")} className="shrink-0 rounded-full p-1 text-[#14171F]/70 hover:text-[#14171F]">
            <X className="h-4 w-4" />
          </button>
        )}
      </label>

      {/* 3 · Action */}
      <button
        type="button"
        onClick={onGo}
        aria-label={t("ดูผลการค้นหา")}
        className="group grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#17295e] text-[#C8A96A] transition-colors duration-300 hover:bg-[#C8A96A] hover:text-[#17295e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757] focus-visible:ring-offset-2 sm:h-12 sm:w-12"
      >
        <ArrowDown aria-hidden className="h-5 w-5 transition-transform duration-300 group-hover:translate-y-0.5" />
      </button>

      {/* Category menu */}
      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            aria-label={t("กรองตามหมวดหมู่")}
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.22, ease }}
            className="absolute bottom-[calc(100%+0.6rem)] left-1.5 z-30 w-[min(20rem,calc(100vw-3rem))] origin-bottom-left rounded-2xl border border-[#D4AF37]/25 bg-white p-1.5 shadow-[0_24px_50px_-20px_rgba(60,45,20,0.4)]"
          >
            {(["all", ...NEWS_CATEGORIES] as Filter[]).map((c) => {
              const on = filter === c;
              return (
                <li key={c} role="option" aria-selected={on}>
                  <button
                    type="button"
                    onClick={() => {
                      onFilter(c);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left font-kanit text-sm transition-colors ${
                      on ? "bg-[#17295e] text-white" : "text-[#17295e]/80 hover:bg-[#FAF3E3]"
                    }`}
                  >
                    <span>{c === "all" ? t("ทั้งหมด") : t(c)}</span>
                    <span className="flex items-center gap-2">
                      <span className={`font-inter text-sm ${on ? "text-[#E8D9B5]" : "text-[#7D6532]"}`}>{counts[c] ?? 0}</span>
                      {on && <Check aria-hidden className="h-4 w-4 text-[#C8A96A]" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

