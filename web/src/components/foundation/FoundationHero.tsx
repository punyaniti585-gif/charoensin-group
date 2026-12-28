"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ArrowDown } from "lucide-react";
import { useFoundationContent } from "@/lib/foundation-content";
import { useHydratedReducedMotion } from "@/lib/use-hydrated-reduced-motion";
import { luxEase } from "@/components/home/motion";
import FoundationBook from "./FoundationBook";

/* Gold ribbon over a 1440×900 board (sliced to the card), drawn with
   pathLength (stroke-dashoffset) while the photo opens behind it */
const RIBBON = "M-80 760 C 260 520, 520 860, 820 560 S 1260 160, 1540 220";
const THREAD = "M-80 820 C 300 640, 600 900, 900 640 S 1300 300, 1540 330";
/* Fine gold curves on the right (the deepest parallax layer) */
const CURVES = [
  { d: "M1500 40 C 1180 160, 1060 420, 1180 900", w: 1.2, o: 0.55 },
  { d: "M1500 140 C 1250 250, 1150 470, 1260 900", w: 0.8, o: 0.4 },
  { d: "M1500 250 C 1320 340, 1240 520, 1330 900", w: 1.6, o: 0.3 },
];

/* Reveal timeline (s): eyebrow → title → accent → underline → subtitle → CTA → counters */
const T = { rule: 0.05, eyebrow: 0.2, title: 0.55, accent: 0.72, line: 1.75, quote: 1.2, cta: 1.4, stats: 1.6 };
const ROTATE_MS = 2600;

/**
 * Hero — navy section card: copy on the left, the "our journey" hardcover
 * book on the right (FoundationBook). Opening the book fades the copy out and
 * centres the spread; closing brings the copy back. The copy rises
 * line by line out of masks (eyebrow → title → gold accent), the accent gets
 * a gold-foil shimmer and a hand-drawn underline, the subtitle rotates its
 * gold keyword, and text / ribbon / curves drift with the mouse at
 * different depths. Reduced motion: everything rests, first keyword only.
 */
export default function FoundationHero() {
  // Built-in copy and figures with the edits from /admin/site-content
  const f = useFoundationContent();
  const c = f.copy;
  const reduce = !!useReducedMotion();
  const words = c.hero.title;
  const [open, setOpen] = useState(false);

  /* Mouse parallax (fine pointer only), -0.5 … 0.5 springs */
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 70, damping: 18, mass: 0.6 });
  const sy = useSpring(py, { stiffness: 70, damping: 18, mass: 0.6 });

  return (
    <section
      aria-labelledby="foundation-hero-title"
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width - 0.5);
        py.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => (px.set(0), py.set(0))}
      className="relative isolate flex min-h-[calc(100svh-7rem)] flex-col overflow-hidden rounded-[1.75rem] bg-[#17295e] text-[#FAF8F3]"
    >
      {/* Soft champagne glow behind the book */}
      <div aria-hidden className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_72%_45%,rgba(200,169,106,0.18),transparent_55%)]" />

      {/* Ribbon (mid depth) */}
      <Layer x={sx} y={sy} depth={22} className="-z-10 scale-[1.05]">
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
          <motion.path
            d={RIBBON}
            fill="none"
            stroke="#C8A96A"
            strokeWidth={70}
            strokeLinecap="round"
            initial={reduce ? false : { pathLength: 0, opacity: 0.9 }}
            animate={{ pathLength: 1, opacity: 0.32 }}
            transition={{ pathLength: { duration: 1.5, ease: luxEase }, opacity: { duration: 1.2, delay: 1.4 } }}
          />
          <motion.path
            d={THREAD}
            fill="none"
            stroke="#C8A96A"
            strokeWidth={2}
            strokeLinecap="round"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.9, delay: 0.2, ease: luxEase }}
            opacity={0.75}
          />
        </svg>
      </Layer>
      {/* Right-hand gold curves (deepest) */}
      <Layer x={sx} y={sy} depth={46} className="-z-10 scale-[1.08]">
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMaxYMid slice" className="h-full w-full">
          {CURVES.map((k, i) => (
            <motion.path
              key={i}
              d={k.d}
              fill="none"
              stroke="#C8A96A"
              strokeWidth={k.w}
              opacity={k.o}
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 2.2, delay: 0.9 + i * 0.18, ease: luxEase }}
            />
          ))}
        </svg>
      </Layer>

      <div className="flex flex-1 flex-col justify-center gap-12 px-5 pb-5 pt-16 sm:px-8 sm:pb-8 lg:px-12 lg:pb-10 lg:pt-16">
        {/* Copy (shallow depth, drifts against the curves) */}
        <div className={open ? "flex flex-col items-center" : "grid items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-10"}>
          <AnimatePresence mode="popLayout" initial={false}>
            {open ? (
              <h1 key="sr" id="foundation-hero-title" className="sr-only">
                {words.join(" ")} {c.hero.accent}
              </h1>
            ) : (
              <motion.div key="copy" exit={reduce ? undefined : { opacity: 0, x: -60, transition: { duration: 0.45, ease: luxEase } }}>
              <Layer x={sx} y={sy} depth={-10} fill={false} className="max-w-2xl">
                <p className="leading-relaxed flex items-center gap-3 font-inter text-sm font-medium uppercase tracking-[0.3em] text-[#C8A96A]">
                  <motion.span
                    aria-hidden
                    className="h-px w-8 shrink-0 origin-left bg-[#C8A96A]"
                    initial={reduce ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.8, delay: T.rule, ease: luxEase }}
                  />
                  {/* Eyebrow wipes in left → right */}
                  <motion.span
                    className="min-w-0"
                    initial={reduce ? false : { clipPath: "inset(-20% 100% -20% 0)" }}
                    animate={{ clipPath: "inset(-20% 0% -20% 0)" }}
                    transition={{ duration: 1.1, delay: T.eyebrow, ease: luxEase }}
                  >
                    {c.hero.eyebrow}
                  </motion.span>
                </p>
      
                <h1
                  id="foundation-hero-title"
                  onPointerMove={reduce ? undefined : trackSpot}
                  className="foundation-head mt-5 font-kanit font-light leading-[1.08] tracking-tight text-[clamp(2.6rem,5.4vw,5.75rem)]">
                  <span className="sr-only">
                    {words.join(" ")} {c.hero.accent}
                  </span>
                  <span aria-hidden className="block">
                    {words.map((w, i) => (
                      <Mask key={i} reduce={reduce} delay={T.title + i * 0.12} className={i < words.length - 1 ? "mr-[0.02em]" : ""}>
                        <Spot>{w}</Spot>
                      </Mask>
                    ))}
                  </span>
                  <span aria-hidden className="relative mt-1 inline-block pb-[0.14em]">
                    <Mask reduce={reduce} delay={T.accent}>
                      <Spot className="font-normal" foil>
                        {c.hero.accent}
                      </Spot>
                    </Mask>
                    <svg viewBox="0 0 400 16" preserveAspectRatio="none" className="foundation-brush absolute inset-x-0 bottom-0 h-[0.16em] w-full overflow-visible">
                      <motion.path
                        d="M4 10 C 110 2, 250 14, 396 5"
                        fill="none"
                        stroke="#C8A96A"
                        strokeWidth={4}
                        strokeLinecap="round"
                        initial={reduce ? false : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 1.1, delay: T.line, ease: luxEase }}
                      />
                      {/* hover glint running along the brush */}
                      <path className="foundation-glint" d="M4 10 C 110 2, 250 14, 396 5" pathLength={1} fill="none" stroke="#fff1d2" strokeWidth={2} strokeLinecap="round" />
                    </svg>
                  </span>
                </h1>
      
                <p className="mt-6 max-w-xl font-sarabun text-base font-light leading-relaxed text-[#FAF8F3]/80 sm:text-lg">
                  <span className="sr-only">{c.hero.quote}</span>
                  <Mask reduce={reduce} delay={T.quote} ariaHidden>
                    {c.hero.quoteLead}
                    <WordRotator words={c.hero.quoteWords} tail={c.hero.quoteTail} reduce={reduce} start={T.quote + 1.6} />
                  </Mask>
                </p>
      
                <motion.a
                  href="#foundation-mission"
                  className="group mt-8 inline-flex items-center gap-2 rounded-full bg-[#C8A96A] px-6 py-3 font-kanit text-sm text-[#17295e] transition-colors hover:bg-[#d8bd85] sm:text-base"
                  initial={reduce ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: T.cta, ease: luxEase }}
                >
                  {c.hero.cta}
                  <ArrowDown className="h-4 w-4 transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden />
                </motion.a>
              </Layer>
              </motion.div>
            )}
          </AnimatePresence>
          <motion.div layout={!reduce} transition={{ duration: 0.8, ease: luxEase }} className="flex w-full justify-center">
            <FoundationBook open={open} onOpenChange={setOpen} />
          </motion.div>
        </div>

        {/* Impact counters */}
        <dl className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {f.stats.map((s, i) => (
            <motion.div
              key={i}
              className="flex flex-col-reverse rounded-2xl bg-[#FAF8F3] px-4 py-4 text-[#17295e] sm:px-6 sm:py-5"
              initial={reduce ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: T.stats + i * 0.1, ease: luxEase }}
            >
              <dt className="mt-1 font-sarabun text-sm leading-snug text-[#6b6450] sm:text-[15px]">{c.impact.stats[i]}</dt>
              <dd className="font-kanit text-[clamp(1.6rem,3.4vw,2.75rem)] font-light leading-none tracking-tight">
                <Counter to={s.value} delay={T.stats + 0.1 + i * 0.1} reduce={reduce} />
                <span className="text-[#7D6532]">{s.suffix}</span>
              </dd>
            </motion.div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** A parallax layer: moves `depth` px at the card edge (negative = against the mouse) */
function Layer({
  x,
  y,
  depth,
  fill = true,
  className = "",
  children,
}: {
  x: MotionValue<number>;
  y: MotionValue<number>;
  depth: number;
  fill?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const tx = useTransform(x, (v) => v * depth);
  const ty = useTransform(y, (v) => v * depth * 0.6);
  return (
    <motion.div
      aria-hidden={fill || undefined}
      style={{ x: tx, y: ty }}
      className={`${fill ? "pointer-events-none absolute inset-0" : "relative"} will-change-transform ${className}`}
    >
      {children}
    </motion.div>
  );
}

/** Cursor glow: each [data-spot] layer gets the pointer position in its own box */
function trackSpot(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse") return;
  e.currentTarget.querySelectorAll<HTMLElement>("[data-spot]").forEach((el) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty("--x", `${e.clientX - r.left}px`);
    el.style.setProperty("--y", `${e.clientY - r.top}px`);
  });
}

/** Text plus an identical glow layer (shown on headline hover, follows the cursor) */
function Spot({ children, className = "", foil = false }: { children: React.ReactNode; className?: string; foil?: boolean }) {
  return (
    <span className={`relative inline-block ${className}`}>
      <span className={foil ? "foundation-foil" : undefined}>{children}</span>
      <span aria-hidden data-spot className="foundation-spot">
        {children}
      </span>
    </span>
  );
}

/** One line rising out of its own mask. The mask is padded 0.3em above and
    0.2em below (pulled back with negative margins) so Thai marks above and
    below the line are never clipped while the text slides. */
function Mask({
  children,
  delay,
  reduce,
  className = "",
  ariaHidden,
}: {
  children: React.ReactNode;
  delay: number;
  reduce: boolean;
  className?: string;
  ariaHidden?: boolean;
}) {
  return (
    <span aria-hidden={ariaHidden || undefined} className={`-mb-[0.2em] -ml-[0.2em] -mt-[0.3em] inline-block min-w-0 max-w-full overflow-hidden pb-[0.2em] pl-[0.2em] pr-[0.2em] pt-[0.3em] align-bottom ${className}`}>
      <motion.span
        className="inline-block"
        initial={reduce ? false : { y: "125%" }}
        animate={{ y: "0%" }}
        transition={{ duration: 0.95, delay, ease: luxEase }}
      >
        {children}
      </motion.span>
    </span>
  );
}

/** Gold keyword that swaps every few seconds (slides up through a mask) */
function WordRotator({ words, tail, reduce, start }: { words: string[]; tail: string; reduce: boolean; start: number }) {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (reduce || words.length < 2) return;
    let id: number | undefined;
    const t = window.setTimeout(() => {
      id = window.setInterval(() => setI((n) => (n + 1) % words.length), ROTATE_MS);
    }, start * 1000);
    return () => (window.clearTimeout(t), window.clearInterval(id));
  }, [reduce, words.length, start]);

  return (
    <span className="relative -mx-[0.1em] -mb-[0.2em] -mt-[0.3em] inline-flex overflow-hidden px-[0.1em] pb-[0.2em] pt-[0.3em] align-bottom">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={i}
          className="inline-block whitespace-nowrap"
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          exit={{ y: "-100%", opacity: 0 }}
          transition={{ duration: 0.6, ease: luxEase }}
        >
          <span className="font-normal text-[#C8A96A]">{words[i]}</span>
          {tail}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Counts 0 → `to` once on first view (shows the final value under reduced motion) */
function Counter({ to, delay, reduce }: { to: number; delay: number; reduce: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const [count, setN] = useState(0);
  const stillView = useHydratedReducedMotion(); // decides what is rendered
  const n = stillView ? to : count;

  useEffect(() => {
    if (reduce || !seen) return;
    const ctl = animate(0, to, { duration: 1.8, delay, ease: luxEase, onUpdate: (v) => setN(Math.round(v)) });
    return () => ctl.stop();
  }, [seen, to, delay, reduce]);

  return (
    <span ref={ref} className="tabular-nums">
      {n.toLocaleString("en-US")}
    </span>
  );
}
