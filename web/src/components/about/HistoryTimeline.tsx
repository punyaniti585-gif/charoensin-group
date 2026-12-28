"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "framer-motion";
import { useT } from "@/i18n";
import { PRESENT_IMAGE, useAboutContent } from "@/lib/about-content";

/* ==========================================================================
   History — sticky scroll timeline (พ.ศ. 2475 → 2488 → ปัจจุบัน)
   --------------------------------------------------------------------------
   The wrapper is (one screen + one step per era) tall; inside it a stage is
   pinned at `top-20 h-[calc(100vh-5rem)]` (mobile: under the shorter bar).
   Scrolling picks the era: the photo crossfades with a slight zoom, the large
   faint year rises, the card slides in from the side, and the rail's gold
   line grows. The line starts at the founding year (a plain start mark, no
   card) and reaches the first era just as the stage pins. After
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

/** Scroll distance per era, in viewport heights */
const STEP_VH = 60;
/** Extra scroll after the last era before the pin releases */
const HOLD_VH = 25;
const EASE = [0.22, 1, 0.36, 1] as const;
/** Founding year: start mark of the rail (its story is told in the group introduction) */
const FOUNDED_BE = 2475;

/** Era card: in from the side the reader is heading to, out to the other */
const cardMotion = {
  enter: (dx: number) => ({ opacity: 0, x: dx }),
  show: { opacity: 1, x: 0 },
  leave: (dx: number) => ({ opacity: 0, x: -dx }),
};

/** Logo eras (2518 Pangolin, 2532 CS Asset, 2537 CPL): just the logo, large
    (~76% of the frame width) and centred on flat light cream — no arch, no
    plate — plus the year badge. multiply drops the logo files' white box. */
function LogoFrame({ era, badge, eager }: { era: Era; badge: string; eager: boolean }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#FAF8F3]">
      <div className="absolute inset-0 grid place-items-center">
        <div className="relative h-[64%] w-[76%]">
          {/* -trim.webp: the built-in logos with the square file padding cut off, so they really fill ~76%; an uploaded logo is used as it is */}
          <Image src={/^\/img\/about\/l-[^/]+\.webp$/.test(era.src) && !era.src.endsWith("-trim.webp") ? era.src.replace(/\.webp$/, "-trim.webp") : era.src} alt={era.title} fill sizes="(max-width: 1024px) 80vw, 560px" className="object-contain mix-blend-multiply" loading={eager ? "eager" : "lazy"} />
        </div>
      </div>
      <span className="absolute right-3 top-3 rounded-full bg-[#17295e] px-3 py-1 font-kanit text-sm text-[#C8A96A] sm:right-4 sm:top-4 sm:text-sm">
        {badge}
      </span>
    </div>
  );
}

function Visual({ era, badge, eager = false }: { era: Era; badge: string; eager?: boolean }) {
  if (era.isLogo) return <LogoFrame era={era} badge={badge} eager={eager} />;
  return <Image src={era.src} alt={era.title} fill sizes="(min-width: 1024px) 680px, 100vw" className="object-cover" loading={eager ? "eager" : "lazy"} />;
}

export default function HistoryTimeline() {
  // Built-in timeline with the edits, additions and order saved in /admin/site-content
  const about = useAboutContent();
  const { lang, copy } = about;
  const { t } = useT();
  const reduce = useReducedMotion();

  const eras: Era[] = [
    ...about.eras,
    {
      id: "present",
      be: null,
      src: about.images.present ?? PRESENT_IMAGE,
      isLogo: false,
      title: about.edit("timeline.present.title") ?? t("5 กลุ่มธุรกิจเจริญสินในวันนี้"),
      description: about.edit("timeline.present.description") ?? t(
        "วันนี้กลุ่มบริษัทเจริญสินดำเนินธุรกิจครอบคลุม 5 กลุ่มหลัก ได้แก่ อสังหาริมทรัพย์ หนังและรองเท้า สิ่งทอ เคมีภัณฑ์ และธุรกิจอื่นๆ ในเครือ พร้อมเติบโตอย่างยั่งยืนด้วยนวัตกรรมและการบริหารจัดการยุคใหม่",
      ),
    },
  ];
  const n = eras.length;
  /** Thai: Buddhist era; other languages: Gregorian; present: "ปัจจุบัน" */
  const yearLabel = (be: number | null) => (be === null ? t("ปัจจุบัน") : String(lang === "th" ? be : be - 543));

  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  /** Current era, and the scroll direction that led to it */
  const [{ active, dir }, setView] = useState({ active: 0, dir: 1 });
  /** Rail marks the gold line has reached (0 = only the first one) */
  const [reached, setReached] = useState(0);
  /** 1 when the rail starts with the founding-year mark */
  const lead = (eras[0].be ?? Infinity) > FOUNDED_BE ? 1 : 0;
  const marks = n + lead;
  const rail = useMotionValue(0);

  /** Scroll position where the stage pins, and the px length of one step */
  const metrics = useCallback(() => {
    const wrap = wrapRef.current, stage = stageRef.current;
    if (!wrap || !stage) return null;
    const pinTop = parseFloat(getComputedStyle(stage).top) || 0;
    const start = wrap.getBoundingClientRect().top + window.scrollY - pinTop;
    // From the real heights (svh), so a phone's collapsing address bar does not shift the steps
    const step = ((wrap.offsetHeight - stage.offsetHeight) * STEP_VH) / ((n - 1) * STEP_VH + HOLD_VH);
    return { start, step, approach: Math.max(1, window.innerHeight - pinTop) };
  }, [n]);

  // From the moment the section enters at the bottom until its end reaches the bottom
  const { scrollYProgress } = useScroll({ target: wrapRef, offset: ["start end", "end end"] });
  const sync = useCallback(() => {
    const m = metrics();
    if (!m) return;
    const d = window.scrollY - m.start;
    const i = Math.min(n - 1, Math.max(0, Math.round(d / m.step)));
    setView((v) => (v.active === i ? v : { active: i, dir: i > v.active ? 1 : -1 }));
    // Position in marks: founding year → first era while scrolling in, then one mark per step
    const at = d < 0 ? lead * Math.max(0, 1 + d / m.approach) : lead + Math.min(n - 1, d / m.step);
    rail.set(marks > 1 ? at / (marks - 1) : 1);
    setReached(Math.floor(at + 0.04));
  }, [metrics, rail, n, lead, marks]);
  useMotionValueEvent(scrollYProgress, "change", sync);
  useEffect(() => {
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [sync]);

  const jumpTo = (i: number) => {
    const m = metrics();
    if (!m) return;
    window.scrollTo({ top: m.start + i * m.step + 1, behavior: reduce ? "auto" : "smooth" });
  };

  // The list can get shorter while the page is open (an edit arriving from the back office)
  const era = eras[Math.min(active, n - 1)];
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
          {/* bottom padding keeps the year labels above the floating section pill */}
          <div className="mx-auto flex h-full w-full max-w-[1440px] flex-col justify-center gap-[2.2vh] px-5 pb-[5.5rem] pt-4 [@media(max-height:720px)]:pb-16 sm:px-8 lg:gap-[3vh] lg:px-14 lg:pb-20 lg:pt-6">
            {/* Heading */}
            <div>
              <p className="leading-relaxed flex items-center gap-3 font-kanit text-sm sm:text-sm tracking-[0.2em] text-[#7D6532]">
                <span aria-hidden className="h-px w-8 bg-[#C8A96A]" />
                {copy.timeline.kicker}
              </p>
              <h2 className="mt-2 font-kanit text-2xl sm:text-3xl lg:text-[2.6rem] font-semibold leading-snug text-[#17295e]">
                {copy.timeline.title}
              </h2>
            </div>

            {/* Photo + card */}
            <div className="grid min-h-0 grid-cols-1 items-center gap-4 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
              <div className="relative h-[24svh] w-full [@media(max-height:720px)]:h-[19svh] lg:[@media(max-height:720px)]:h-[40vh] overflow-hidden rounded-[20px] bg-white shadow-[0_30px_60px_-30px_rgba(23,41,94,0.45)] sm:h-[30svh] lg:h-[min(48vh,540px)] lg:rounded-[24px]">
                <AnimatePresence initial={false}>
                  <motion.div
                    key={era.id}
                    className="absolute inset-0"
                    initial={{ opacity: 0, scale: reduce ? 1 : 1.06 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: dur(0.8), ease: EASE }}
                  >
                    <Visual era={era} badge={pill} eager={active === 0} />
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
                      className="block whitespace-nowrap font-playfair text-[5rem] leading-[0.85] tracking-tight text-[#17295e]/[0.08] sm:text-[7rem] lg:text-[clamp(8rem,13vw,13.5rem)]"
                    >
                      {year}
                    </motion.span>
                  </AnimatePresence>
                </div>

                <AnimatePresence mode="wait" initial={false} custom={reduce ? 0 : dir * 20}>
                  <motion.div
                    key={era.id}
                    custom={reduce ? 0 : dir * 20}
                    variants={cardMotion}
                    initial="enter"
                    animate="show"
                    exit="leave"
                    transition={{ duration: dur(0.45), ease: EASE }}
                    className="relative flex max-h-[34svh] [@media(max-height:720px)]:max-h-[31svh] lg:[@media(max-height:720px)]:max-h-[44vh] flex-col rounded-[20px] border border-[#C8A96A]/30 bg-white/85 p-5 sm:max-h-[36svh] sm:p-7 lg:max-h-[52vh] lg:rounded-[24px] xl:p-9"
                  >
                    <span className="inline-block self-start rounded-full bg-[#17295e] px-3.5 py-1 font-kanit text-sm text-[#C8A96A]">{pill}</span>
                    <h3 className="mt-3 font-kanit text-xl font-semibold text-[#17295e] sm:text-2xl xl:text-3xl leading-snug">{era.title}</h3>
                    {/* long eras scroll inside the card instead of overflowing the pinned screen */}
                    <p className="mt-2 min-h-0 overflow-y-auto overscroll-contain pr-1 font-sarabun text-[14px] leading-[1.75] text-[#5C564E] sm:text-[15px] xl:text-base [@media(max-height:780px)]:text-[14px] whitespace-pre-line">
                      {era.description}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Year-dot rail */}
            <div className="relative -mx-4 pb-7 pt-2 sm:mx-0 lg:pb-9" role="tablist" aria-label={copy.timeline.title}>
              {/* equal columns: the line runs from the first dot's centre to the last one's */}
              <div className="relative h-0.5 bg-[#17295e]/15" style={{ marginInline: `calc(50% / ${marks})` }}>
                <motion.div className="absolute inset-0 origin-left bg-[#C8A96A]" style={{ scaleX: rail }} />
              </div>
              <ol className="absolute inset-x-0 top-0 grid" style={{ gridTemplateColumns: `repeat(${marks}, minmax(0, 1fr))` }}>
                {lead === 1 && (
                  <li className="flex flex-col items-center gap-2">
                    <span aria-hidden className="grid h-[1.125rem] w-[1.125rem] place-items-center">
                      <span className="block h-3 w-3 rounded-full bg-[#C8A96A]" />
                    </span>
                    <span className="whitespace-nowrap font-kanit text-sm text-[#17295e]/70">{yearLabel(FOUNDED_BE)}</span>
                  </li>
                )}
                {eras.map((e, i) => {
                  const on = i + lead <= reached;
                  return (
                    <li key={e.id} className="flex flex-col items-center">
                      {/* the mark slides in from the side as the line arrives; years ahead stay faint but clickable */}
                      <div
                        className={`transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                          on ? "" : "-translate-x-1 opacity-45 sm:-translate-x-5 motion-reduce:translate-x-0"
                        }`}
                      >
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
                            animate={{ scale: on && i === active ? 1.4 : 1 }}
                            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 24 }}
                            className={`block h-[1.125rem] w-[1.125rem] rounded-full border-2 border-[#C8A96A] group-focus-visible:ring-2 group-focus-visible:ring-[#17295e]/40 ${
                              on ? "bg-[#C8A96A]" : "bg-white"
                            }`}
                          />
                          <span
                            className={`whitespace-nowrap font-kanit text-sm transition-colors duration-300 ${
                              i === active ? "font-semibold text-[#17295e]" : "text-[#17295e]/70 group-hover:text-[#5C564E]"
                            }`}
                          >
                            {yearLabel(e.be)}
                          </span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
