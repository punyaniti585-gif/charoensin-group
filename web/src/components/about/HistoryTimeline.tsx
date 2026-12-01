"use client";

import React, { useCallback, useRef, useState } from "react";
import Image from "next/image";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "framer-motion";
import { aboutV2Data, historyTimelineData } from "@/data/about-data";
import { useAboutCopy, useT } from "@/i18n";

/* ==========================================================================
   History — sticky scroll timeline (พ.ศ. 2488 → ปัจจุบัน)
   --------------------------------------------------------------------------
   The wrapper is (one screen + one step per era) tall; inside it a stage is
   pinned at `top-20 h-[calc(100vh-5rem)]` (mobile: under the shorter bar).
   Scrolling picks the era: the photo crossfades with a slight zoom, the large
   faint year rises, the card fades up, and the rail's gold line grows. After
   the last era the wrapper ends, so the page scrolls on to the footer.
   Clicking a year dot scrolls to that era. Transform / opacity only;
   reduced motion → eras swap instantly.
   ========================================================================== */

type Era = {
  id: string;
  /** Buddhist-era year, or null for the present-day era */
  be: number | null;
  src: string;
  isLogo: boolean;
  title: string;
  description: string;
};

/** Same rows as the dictionary's timeline.steps (same filter, same order) */
const ROWS = historyTimelineData.rows.filter(
  (r) => r.type === "content" && /^\d+$/.test(r.yearNumber ?? "") && Number(r.yearNumber) >= aboutV2Data.timelineFrom,
);

const PRESENT_IMAGE = "/img/Modern%20Chareonsin%20Group%20Entrance.jpg";
/** Scroll distance per era, in viewport heights */
const STEP_VH = 60;
/** Extra scroll after the last era before the pin releases */
const HOLD_VH = 25;
const EASE = [0.16, 1, 0.3, 1] as const;

/** Logo eras (2518 Pangolin, 2532 CS Asset, 2537 CPL) get a dressed frame so
    they sit with the archive photos: champagne → warm-cream gradient, a thin
    gold architectural arch, the logo on a white plate, and the year badge. */
function LogoFrame({ era, badge, priority }: { era: Era; badge: string; priority: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,#EFE3C9_0%,#FAF8F3_52%,#E9DCC2_100%)]">
      <svg aria-hidden viewBox="0 0 400 300" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <g fill="none" stroke="#C8A96A" strokeOpacity="0.4" strokeWidth="1" vectorEffect="non-scaling-stroke">
          <path d="M28 300 V96 Q28 30 94 30 H306 Q372 30 372 96 V300" />
          <path d="M46 300 V104 Q46 50 100 50 H300 Q354 50 354 104 V300" />
          <line x1="96" y1="50" x2="96" y2="300" />
          <line x1="304" y1="50" x2="304" y2="300" />
          <line x1="46" y1="262" x2="354" y2="262" />
        </g>
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="relative h-[46%] w-[58%] rounded-2xl bg-white/95 p-4 shadow-[0_18px_40px_-22px_rgba(107,90,58,0.55)] ring-1 ring-[#C8A96A]/30">
          <div className="relative h-full w-full">
            <Image src={era.src} alt={era.title} fill sizes="400px" className="object-contain" priority={priority} />
          </div>
        </div>
      </div>
      <span className="absolute right-3 top-3 rounded-full bg-[#1F1D1A] px-3 py-1 font-kanit text-xs text-[#C8A96A] sm:right-4 sm:top-4 sm:text-sm">
        {badge}
      </span>
    </div>
  );
}

function Visual({ era, badge, priority = false }: { era: Era; badge: string; priority?: boolean }) {
  if (era.isLogo) return <LogoFrame era={era} badge={badge} priority={priority} />;
  return <Image src={era.src} alt={era.title} fill sizes="(min-width: 1024px) 680px, 100vw" className="object-cover" priority={priority} />;
}

export default function HistoryTimeline() {
  const { lang, copy } = useAboutCopy();
  const { t } = useT();
  const reduce = useReducedMotion();

  const eras: Era[] = [
    ...ROWS.map((r, i) => ({
      id: r.id,
      be: Number(r.yearNumber),
      src: r.images[0] ?? r.logo ?? "",
      isLogo: !!r.isLogo,
      title: copy.timeline.steps[i]?.title ?? r.title ?? "",
      description: copy.timeline.steps[i]?.description ?? r.description ?? "",
    })),
    {
      id: "present",
      be: null,
      src: PRESENT_IMAGE,
      isLogo: false,
      title: t("5 กลุ่มธุรกิจเจริญสินในวันนี้"),
      description: t(
        "วันนี้กลุ่มบริษัทเจริญสินดำเนินธุรกิจครอบคลุม 5 กลุ่มหลัก ได้แก่ อสังหาริมทรัพย์ หนังและรองเท้า สิ่งทอ เคมีภัณฑ์ และธุรกิจอื่นๆ ในเครือ พร้อมเติบโตอย่างยั่งยืนด้วยนวัตกรรมและการบริหารจัดการยุคใหม่",
      ),
    },
  ];
  const n = eras.length;
  /** Thai: Buddhist era; other languages: Gregorian; present: "ปัจจุบัน" */
  const yearLabel = (be: number | null) => (be === null ? t("ปัจจุบัน") : String(lang === "th" ? be : be - 543));

  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const rail = useMotionValue(0);

  /** Scroll position where the stage pins, and the px length of one step */
  const metrics = useCallback(() => {
    const wrap = wrapRef.current, stage = stageRef.current;
    if (!wrap || !stage) return null;
    const pinTop = parseFloat(getComputedStyle(stage).top) || 0;
    const start = wrap.getBoundingClientRect().top + window.scrollY - pinTop;
    return { start, step: (STEP_VH / 100) * window.innerHeight };
  }, []);

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => {
    const m = metrics();
    if (!m) return;
    const d = y - m.start;
    const i = Math.min(n - 1, Math.max(0, Math.round(d / m.step)));
    setActive((prev) => (prev === i ? prev : i));
    rail.set(n > 1 ? Math.min(1, Math.max(0, d / (m.step * (n - 1)))) : 1);
  });

  const jumpTo = (i: number) => {
    const m = metrics();
    if (!m) return;
    window.scrollTo({ top: m.start + i * m.step + 1, behavior: reduce ? "auto" : "smooth" });
  };

  const era = eras[active];
  const year = yearLabel(era.be);
  const pill = era.be === null ? year : `${copy.timeline.eraLabel} ${year}`;
  const dur = (s: number) => (reduce ? 0 : s);

  return (
    <section id="history" className="relative w-full scroll-mt-24">
      <div
        ref={wrapRef}
        className="relative"
        style={{ height: `calc(100svh - 5rem + ${(n - 1) * STEP_VH + HOLD_VH}svh)` }}
      >
        <div
          ref={stageRef}
          className="sticky top-[68px] h-[calc(100svh-68px)] lg:top-20 lg:h-[calc(100vh-5rem)] overflow-hidden"
        >
          <div className="mx-auto flex h-full w-full max-w-[1440px] flex-col justify-center gap-[2.2vh] px-5 py-5 sm:px-8 lg:gap-[3vh] lg:px-14 lg:py-6">
            {/* Heading */}
            <div>
              <p className="flex items-center gap-3 font-kanit text-xs sm:text-sm tracking-[0.2em] text-[#9A7B3E]">
                <span aria-hidden className="h-px w-8 bg-[#C8A96A]" />
                {copy.timeline.kicker}
              </p>
              <h2 className="mt-2 font-kanit text-2xl sm:text-3xl lg:text-[2.6rem] font-semibold leading-tight text-[#1F1D1A]">
                {copy.timeline.title}
              </h2>
            </div>

            {/* Photo + card */}
            <div className="grid min-h-0 grid-cols-1 items-center gap-4 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
              <div className="relative h-[24svh] w-full overflow-hidden rounded-[20px] bg-white shadow-[0_30px_60px_-30px_rgba(31,29,26,0.45)] sm:h-[30svh] lg:h-[min(48vh,540px)] lg:rounded-[24px]">
                <AnimatePresence initial={false}>
                  <motion.div
                    key={era.id}
                    className="absolute inset-0"
                    initial={{ opacity: 0, scale: reduce ? 1 : 1.06 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: dur(0.8), ease: EASE }}
                  >
                    <Visual era={era} badge={pill} priority={active === 0} />
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="relative min-h-0">
                {/* large faint year, rising */}
                <div aria-hidden className="pointer-events-none absolute -right-1 -top-8 select-none sm:-top-12 lg:-right-6 lg:-top-[28%]">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={year}
                      initial={{ opacity: 0, y: reduce ? 0 : 60 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: reduce ? 0 : -60 }}
                      transition={{ duration: dur(0.7), ease: EASE }}
                      className="block whitespace-nowrap font-playfair text-[5rem] leading-[0.85] tracking-tight text-[#1F1D1A]/[0.08] sm:text-[7rem] lg:text-[clamp(8rem,13vw,13.5rem)]"
                    >
                      {year}
                    </motion.span>
                  </AnimatePresence>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={era.id}
                    initial={{ opacity: 0, y: reduce ? 0 : 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: reduce ? 0 : -16 }}
                    transition={{ duration: dur(0.45), ease: EASE }}
                    className="relative flex max-h-[34svh] flex-col rounded-[20px] border border-[#C8A96A]/30 bg-white/85 p-5 sm:max-h-[36svh] sm:p-7 lg:max-h-[52vh] lg:rounded-[24px] xl:p-9"
                  >
                    <span className="inline-block self-start rounded-full bg-[#1F1D1A] px-3.5 py-1 font-kanit text-sm text-[#C8A96A]">{pill}</span>
                    <h3 className="mt-3 font-kanit text-xl font-semibold text-[#1F1D1A] sm:text-2xl xl:text-3xl">{era.title}</h3>
                    {/* long eras scroll inside the card instead of overflowing the pinned screen */}
                    <p className="mt-2 min-h-0 overflow-y-auto overscroll-contain pr-1 font-sarabun text-[14px] leading-[1.75] text-[#5C564E] sm:text-[15px] xl:text-base [@media(max-height:780px)]:text-[14px]">
                      {era.description}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Year-dot rail */}
            <div className="relative px-1 pb-7 pt-2 lg:pb-9" role="tablist" aria-label={copy.timeline.title}>
              <div className="relative mx-[0.5625rem] h-px bg-[#1F1D1A]/15">
                <motion.div className="absolute inset-0 origin-left bg-[#C8A96A]" style={{ scaleX: rail }} />
              </div>
              <ol className="absolute inset-x-1 top-[calc(0.5rem-0.5625rem)] flex justify-between">
                {eras.map((e, i) => (
                  <li key={e.id} className="flex flex-col items-center">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={i === active}
                      onClick={() => jumpTo(i)}
                      aria-label={e.be === null ? yearLabel(null) : `${copy.timeline.eraLabel} ${yearLabel(e.be)}`}
                      className="group -m-1.5 flex flex-col items-center gap-2 p-1.5 focus-visible:outline-none"
                    >
                      <motion.span
                        initial={false}
                        animate={{ scale: i === active ? 1.4 : 1, opacity: i <= active ? 1 : 0.5 }}
                        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 24 }}
                        className={`block h-[1.125rem] w-[1.125rem] rounded-full border-2 border-[#C8A96A] group-focus-visible:ring-2 group-focus-visible:ring-[#1F1D1A]/40 ${
                          i <= active ? "bg-[#C8A96A]" : "bg-white"
                        }`}
                      />
                      <span
                        className={`whitespace-nowrap font-kanit text-[11px] transition-colors duration-300 sm:text-sm ${
                          i === active ? "font-semibold text-[#1F1D1A]" : "text-[#1F1D1A]/40 group-hover:text-[#5C564E]"
                        }`}
                      >
                        {yearLabel(e.be)}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
