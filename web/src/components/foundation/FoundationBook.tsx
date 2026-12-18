"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, type PanInfo } from "framer-motion";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { fill } from "@/i18n";
import { useFoundationContent } from "@/lib/foundation-content";
import type { FoundationDict } from "@/i18n/foundation";
import { luxEase } from "@/components/home/motion";

/* 3 spreads = 6 pages. Desktop: leaf i carries page 2i (back) / 2i+1 (front of
   the next leaf), the last page sits on the fixed base on the right:
     leaf 0: cover  | page 0     leaf 1: page 1 | page 2
     leaf 2: page 3 | page 4     base:  page 5                                  */
const LEAVES = 3;
const PAGES = 6;
const FLIP_S = 1.05;

/* Page width: fits the hero height on desktop, the screen on mobile */
const PW = "clamp(15rem, min(27vw, calc((100svh - 19rem) * 0.78)), 27rem)";
const PW_MOBILE = "min(62vw, 17rem)";

function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return wide;
}

/**
 * Hero book — "our journey" in a navy / gold hardcover.
 * Closed: tilts toward the mouse with a gold sheen across the cover.
 * Desktop open: slides to centre and the cover swings left (rotateY -180°)
 * into cream 2-page spreads; each turn flips the right page about the spine.
 * Mobile (and reduced motion): one page (two on reduced desktop) at a time,
 * swipe or buttons, cross-fading. ← → keys, Esc closes.
 */
export default function FoundationBook({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const c = useFoundationContent().copy;
  const b = c.book;
  const reduce = !!useReducedMotion();
  const wide = useWide();
  const flip = wide && !reduce;

  const [spread, setSpread] = useState(0);
  const [flipping, setFlipping] = useState<number | null>(null);
  const [page, setPage] = useState(0); // viewer mode (mobile / reduced)
  const regionRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLButtonElement>(null);

  const perView = flip ? 2 : wide ? 2 : 1;
  const views = PAGES / perView;
  const view = flip ? spread : Math.floor(page / perView);

  const go = useCallback(
    (d: number) => {
      if (flip) {
        setSpread((s) => {
          const n = Math.min(LEAVES - 1, Math.max(0, s + d));
          if (n !== s) {
            setFlipping(d > 0 ? n : s);
            window.setTimeout(() => setFlipping(null), FLIP_S * 1000);
          }
          return n;
        });
      } else {
        setPage((p) => Math.min(PAGES - perView, Math.max(0, p + d * perView)));
      }
    },
    [flip, perView],
  );

  const close = useCallback(() => {
    onOpenChange(false);
    window.setTimeout(() => coverRef.current?.focus(), 50);
  }, [onOpenChange]);

  // Opening always starts from the cover; the first leaf turns as it opens
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setSpread(0);
      setPage(0);
      setFlipping(flip ? 0 : null);
    }
  }

  useEffect(() => {
    if (!open) return;
    regionRef.current?.focus({ preventScroll: true });
    if (!flip) return;
    const t = window.setTimeout(() => setFlipping(null), FLIP_S * 1000);
    return () => window.clearTimeout(t);
  }, [open, flip]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };

  const pages = [
    <PageStart key="p0" c={c} />,
    <PageJourney key="p1" c={c} />,
    <PageObjectives key="p2" c={c} />,
    <PageNetwork key="p3" c={c} />,
    <PageIntention key="p4" c={c} />,
    <PageTransparency key="p5" c={c} />,
  ];
  const pageNo = (i: number) => <span className="absolute bottom-3 font-inter text-sm text-[#7D6532] sm:bottom-4" style={i % 2 ? { right: "1.25rem" } : { left: "1.5rem" }}>{i + 1}</span>;

  /* ---------------- Closed ---------------- */
  if (!open)
    return (
      <div className="flex flex-col items-center">
        <Cover ref={coverRef} c={c} reduce={reduce} onOpen={() => onOpenChange(true)} width={wide ? PW : PW_MOBILE} />
        <motion.p
          className="leading-relaxed mt-6 inline-flex items-center gap-2 rounded-full border border-[#C8A96A]/60 px-4 py-2 text-center font-sarabun text-[15px] text-[#C8A96A]"
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 1.7, ease: luxEase }}
        >
          <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#C8A96A]" />
          {b.hint}
        </motion.p>
      </div>
    );

  /* ---------------- Open ---------------- */
  const controls = (
    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
      <button type="button" onClick={() => go(-1)} disabled={view === 0} className="inline-flex h-11 items-center gap-2 rounded-full border border-[#C8A96A]/60 px-4 font-sarabun text-sm text-[#C8A96A] transition-colors hover:bg-[#C8A96A] hover:text-[#17295e] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#C8A96A]">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {b.prev}
      </button>
      <span aria-live="polite" className="leading-relaxed min-w-[6.5rem] text-center font-sarabun text-[15px] tabular-nums text-[#FAF8F3]/70">
        {fill(b.pageOf, { n: view + 1, total: views })}
      </span>
      <button type="button" onClick={() => go(1)} disabled={view === views - 1} className="inline-flex h-11 items-center gap-2 rounded-full bg-[#C8A96A] px-4 font-sarabun text-sm text-[#17295e] transition-colors hover:bg-[#d8bd85] disabled:opacity-35">
        {b.next}
        <ArrowRight className="h-4 w-4" aria-hidden />
      </button>
      <button type="button" onClick={close} className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 px-4 font-sarabun text-sm text-[#FAF8F3] transition-colors hover:border-[#C8A96A] hover:text-[#C8A96A]">
        {b.close}
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );

  return (
    <div
      ref={regionRef}
      tabIndex={-1}
      role="group"
      aria-roledescription="book"
      aria-label={b.cover.tag}
      onKeyDown={onKey}
      className="flex w-full flex-col items-center outline-none"
    >
      {flip ? (
        /* 3D spread */
        <motion.div
          className="relative [perspective:2400px]"
          style={{ width: `calc(${PW} * 2)`, height: `calc(${PW} * 1.3)` }}
          initial={{ x: "-25%", scale: 0.92 }}
          animate={{ x: 0, scale: 1 }}
          transition={{ duration: 0.9, ease: luxEase }}
        >
          {/* Page block edges + base (last page): a flat layer under the 3D leaves,
              so nothing here shares a plane with them */}
          <div className="absolute inset-0">
            <div aria-hidden className="absolute right-[-6px] top-[6px] h-[calc(100%-12px)] w-1/2 rounded-r-lg bg-[#e9e0cc]" />
            <div aria-hidden className="absolute right-[-3px] top-[3px] h-[calc(100%-6px)] w-1/2 rounded-r-lg bg-[#f2ecdf]" />
            <div className="absolute right-0 top-0 h-full w-1/2">
              <Paper side="right" className="h-full">
                {pages[5]}
                {pageNo(5)}
              </Paper>
            </div>
          </div>
          <div className="pointer-events-none absolute inset-0 [transform-style:preserve-3d]">
            {Array.from({ length: LEAVES }, (_, i) => {
              const turned = i <= spread;
              const z = flipping === i ? 50 : turned ? 10 + i : 10 - i;
              const backPage = 2 * i; // left page once turned
              const frontPage = 2 * i - 1; // right page before turning (leaf 0 = cover)
              return (
                <motion.div
                  key={i}
                  className="absolute left-1/2 top-0 h-full w-1/2 origin-left [transform-style:preserve-3d]"
                  style={{ zIndex: z }}
                  initial={i === 0 ? { rotateY: 0 } : false}
                  animate={{ rotateY: turned ? -180 : 0 }}
                  transition={{ duration: FLIP_S, delay: i === 0 && flipping === 0 && spread === 0 ? 0.35 : 0, ease: [0.65, 0, 0.35, 1] }}
                >
                  <div className="absolute inset-0 [backface-visibility:hidden]" aria-hidden={turned}>
                    {i === 0 ? (
                      <CoverFace c={c} />
                    ) : (
                      <Paper side="right" className="h-full">
                        {pages[frontPage]}
                        {pageNo(frontPage)}
                      </Paper>
                    )}
                  </div>
                  <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]" aria-hidden={!turned || i !== spread}>
                    <Paper side="left" className="h-full">
                      {pages[backPage]}
                      {pageNo(backPage)}
                    </Paper>
                  </div>
                </motion.div>
              );
            })}
            {/* spine shadow */}
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 z-[60] h-full w-10 -translate-x-1/2 bg-gradient-to-r from-transparent via-[#17295e]/12 to-transparent" />
          </div>
        </motion.div>
      ) : (
        /* Page viewer (mobile, or reduced motion on desktop) */
        <motion.div
          className="relative w-full"
          style={{ maxWidth: wide ? `calc(${PW} * 2)` : "34rem" }}
          initial={reduce ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: luxEase }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={view}
              className={`grid ${perView === 2 ? "grid-cols-2" : "grid-cols-1"} overflow-hidden rounded-2xl shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)]`}
              initial={{ opacity: 0, x: reduce ? 0 : 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: reduce ? 0 : -24 }}
              transition={{ duration: reduce ? 0.25 : 0.4, ease: luxEase }}
              drag={perView === 1 && !reduce ? "x" : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.5}
              onDragEnd={(_: unknown, info: PanInfo) => {
                if (Math.abs(info.offset.x) > 50 || Math.abs(info.velocity.x) > 400) go(info.offset.x < 0 ? 1 : -1);
              }}
              style={{ touchAction: "pan-y" }}
            >
              {Array.from({ length: perView }, (_, k) => {
                const i = view * perView + k;
                return (
                  <Paper key={i} side={perView === 2 && k === 0 ? "left" : "right"} className="min-h-[26rem] rounded-none">
                    {pages[i]}
                    {pageNo(perView === 2 ? i : 1)}
                  </Paper>
                );
              })}
            </motion.div>
          </AnimatePresence>
          {perView === 1 && <p className="leading-relaxed mt-3 text-center font-sarabun text-sm text-[#FAF8F3]/50">{b.swipe}</p>}
        </motion.div>
      )}
      {controls}
    </div>
  );
}

/* ---------------- Cover ---------------- */

type CoverProps = { c: FoundationDict; reduce: boolean; onOpen: () => void; width: string; ref?: React.Ref<HTMLButtonElement> };

function Cover({ c, reduce, onOpen, width, ref }: CoverProps) {
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 150, damping: 16 });
  const sry = useSpring(ry, { stiffness: 150, damping: 16 });

  return (
    <motion.div
      className="[perspective:1400px]"
      initial={reduce ? false : { opacity: 0, y: 40, rotate: -3 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ duration: 1.1, delay: 0.45, ease: luxEase }}
    >
      <motion.button
        ref={ref}
        type="button"
        aria-label={`${c.book.openLabel} — ${c.book.cover.name}`}
        onClick={onOpen}
        onPointerMove={(e) => {
          if (reduce || e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          ry.set(((e.clientX - r.left) / r.width - 0.5) * 22);
          rx.set(-((e.clientY - r.top) / r.height - 0.5) * 16);
        }}
        onPointerLeave={() => (rx.set(0), ry.set(0))}
        whileHover={reduce ? undefined : { scale: 1.03 }}
        whileTap={reduce ? undefined : { scale: 0.98 }}
        style={{ rotateX: srx, rotateY: sry, width, height: `calc(${width} * 1.3)` }}
        className="group relative block cursor-pointer [transform-style:preserve-3d] outline-none focus-visible:ring-4 focus-visible:ring-[#C8A96A]/50 rounded-[6px_14px_14px_6px]"
      >
        {/* page block behind the cover */}
        <span aria-hidden className="absolute inset-y-[6px] -right-[7px] left-3 rounded-r-xl bg-[#e9e0cc] [transform:translateZ(-14px)]" />
        <span aria-hidden className="absolute inset-y-[3px] -right-[3px] left-3 rounded-r-xl bg-[#f6f0e3] [transform:translateZ(-7px)]" />
        <span className="absolute inset-0 shadow-[0_40px_70px_-30px_rgba(0,0,0,0.75)] rounded-[6px_14px_14px_6px]">
          <CoverFace c={c} sheen />
        </span>
      </motion.button>
    </motion.div>
  );
}

function CoverFace({ c, sheen = false }: { c: FoundationDict; sheen?: boolean }) {
  const { logo } = useFoundationContent();
  return (
    <span className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[6px_14px_14px_6px] bg-[#17295e] px-[12%] text-center text-[#FAF8F3] shadow-[inset_14px_0_0_#0f1b40,inset_16px_0_0_#C8A96A55]">
      {/* gold frame */}
      <span aria-hidden className="absolute inset-[7%] left-[11%] rounded-md border border-[#C8A96A]/80" />
      <span aria-hidden className="absolute inset-[9%] left-[13%] rounded-[4px] border border-[#C8A96A]/30" />
      <span className="font-inter text-sm uppercase tracking-[0.35em] text-[#C8A96A] sm:text-sm">{c.book.cover.tag}</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} alt="" className="mt-[10%] aspect-square w-[42%] rounded-full bg-[#FAF8F3] object-contain p-[6%] ring-1 ring-[#C8A96A]" />
      <span className="mt-[10%] font-kanit text-[clamp(1.05rem,1.9vw,1.6rem)] font-light leading-snug">{c.book.cover.name}</span>
      <span aria-hidden className="mt-3 h-px w-10 bg-[#C8A96A]" />
      <span className="mt-3 font-sarabun text-sm tracking-[0.2em] text-[#C8A96A] sm:text-sm">{c.book.cover.year}</span>
      {sheen && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 -translate-x-[120%] bg-[linear-gradient(105deg,transparent_35%,rgba(255,241,210,0.32)_50%,transparent_65%)] transition-transform duration-[1200ms] ease-out group-hover:translate-x-[120%]"
        />
      )}
    </span>
  );
}

/* ---------------- Pages ---------------- */

function Paper({ side, className = "", children }: { side: "left" | "right"; className?: string; children: React.ReactNode }) {
  return (
    <div
      className={`relative overflow-hidden bg-[#FAF8F3] px-6 pb-11 pt-6 text-[#17295e] sm:px-7 sm:pt-7 ${
        side === "left" ? "rounded-l-xl shadow-[inset_-18px_0_24px_-20px_rgba(23,41,94,0.35)]" : "rounded-r-xl shadow-[inset_18px_0_24px_-20px_rgba(23,41,94,0.35)]"
      } ${className}`}
    >
      {/* Long edited text scrolls inside the page instead of running past its bottom edge */}
      <div className="book-scroll h-full overflow-y-auto overscroll-contain">{children}</div>
    </div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="leading-relaxed inline-flex items-center gap-2 font-inter text-sm font-medium uppercase tracking-[0.28em] text-[#7D6532] sm:text-sm">
      <span aria-hidden className="h-px w-6 bg-[#a28757]" />
      {children}
    </p>
  );
}

const body = "font-sarabun text-base font-light leading-relaxed text-[#14171F]/75 lg:text-[clamp(0.8rem,0.92vw,0.95rem)]";
const h3 = "font-kanit font-light leading-tight text-[#17295e] text-[clamp(1.2rem,1.75vw,1.7rem)]";

function PageStart({ c }: { c: FoundationDict }) {
  const p = c.book.start;
  // Own photo from the back office, else the school project photo (the 4th project of the showcase)
  const photo = useFoundationContent().bookPhoto;
  return (
    <div className="flex h-full flex-col">
      <Eyebrow>{p.eyebrow}</Eyebrow>
      <div className="mt-3 flex items-end gap-2">
        <span className="leading-relaxed font-sarabun text-[15px] text-[#7D6532]">{p.yearLabel}</span>
        <span className="font-kanit text-[clamp(2.2rem,3.8vw,3.4rem)] font-extralight leading-none text-[#7D6532]">{p.year}</span>
      </div>
      <h3 className={`mt-3 ${h3}`}>{p.title}</h3>
      <p className={`mb-4 mt-2 ${body} whitespace-pre-line`}>{p.body}</p>
      {/* Keeps 16:10 when there is room and gives up height (down to 6rem) when the text is long */}
      <div className="mt-auto aspect-[16/10] min-h-[6rem] w-full shrink overflow-hidden rounded-lg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="" className="h-full w-full object-cover" />
      </div>
    </div>
  );
}

function PageJourney({ c }: { c: FoundationDict }) {
  const p = c.book.journey;
  return (
    <div className="flex h-full flex-col">
      <Eyebrow>{p.eyebrow}</Eyebrow>
      <h3 className={`mt-4 ${h3}`}>
        {p.title} <span className="text-[#7D6532]">{p.accent}</span>
      </h3>
      <p className="mt-3 font-kanit text-base font-light text-[#7D6532] lg:text-[clamp(0.9rem,1.05vw,1.05rem)]">{p.lead}</p>
      <p className={`mt-3 ${body} whitespace-pre-line`}>{c.about.story}</p>
      <p className={`mt-2 ${body} whitespace-pre-line`}>{p.body}</p>
      <ol className="mt-auto shrink-0 border-l border-[#C8A96A] pl-4 pt-2">
        {p.milestones.map((m, i) => (
          <li key={i} className="relative py-1.5">
            <span aria-hidden className="absolute -left-[1.3rem] top-[0.85rem] h-2 w-2 rounded-full bg-[#C8A96A]" />
            <span className="font-kanit text-sm text-[#7D6532]">{m.when}</span> <span className="font-sarabun text-sm text-[#17295e]">{m.what}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function PageObjectives({ c }: { c: FoundationDict }) {
  return (
    <div className="flex h-full flex-col">
      <Eyebrow>{c.about.objectivesLabel}</Eyebrow>
      <h3 className={`mt-4 ${h3}`}>{c.about.title}</h3>
      <ol className="mt-5 flex flex-col gap-3">
        {c.about.objectives.map((o, i) => (
          <li key={i} className="flex items-baseline gap-3 border-b border-[#C8A96A]/25 pb-3">
            <span className="font-kanit text-sm text-[#7D6532]">{String(i + 1).padStart(2, "0")}</span>
            <span className="font-sarabun text-base text-[#17295e] lg:text-[clamp(0.85rem,1vw,1rem)]">{o}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function PageNetwork({ c }: { c: FoundationDict }) {
  return (
    <div className="flex h-full flex-col">
      <Eyebrow>{c.book.network.eyebrow}</Eyebrow>
      <h3 className={`mt-4 ${h3}`}>{c.about.partnersLabel}</h3>
      <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {c.about.partners.map((p, i) => (
          <li key={i} className="leading-relaxed rounded-lg border border-[#C8A96A]/35 bg-white/60 px-3 py-2 font-sarabun text-[15px] text-[#17295e]">
            {p}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PageIntention({ c }: { c: FoundationDict }) {
  const p = c.book.intention;
  return (
    <div className="flex h-full flex-col">
      <Eyebrow>{p.eyebrow}</Eyebrow>
      <div className="my-auto">
        <span aria-hidden className="block font-playfair text-6xl leading-none text-[#C8A96A]">“</span>
        <blockquote className={`mt-2 font-kanit font-light leading-snug whitespace-pre-line text-[clamp(1.1rem,1.7vw,1.6rem)] ${p.pending ? "text-[#17295e]/70 italic" : "text-[#17295e]"}`}>
          {p.quote}
        </blockquote>
        <p className="leading-relaxed mt-5 font-sarabun text-[15px] text-[#7D6532]">— {p.by}</p>
      </div>
    </div>
  );
}

function PageTransparency({ c }: { c: FoundationDict }) {
  const p = c.book.transparency;
  const { logo } = useFoundationContent();
  return (
    <div className="flex h-full flex-col">
      <Eyebrow>{p.eyebrow}</Eyebrow>
      <h3 className={`mt-4 ${h3}`}>
        {p.title} <span className="text-[#7D6532]">{p.accent}</span>
      </h3>
      <p className={`mt-4 ${body} whitespace-pre-line`}>{p.body}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} alt="" className="mt-auto h-14 w-14 self-end rounded-full bg-white object-contain p-1.5 ring-1 ring-[#C8A96A]/60" />
    </div>
  );
}
