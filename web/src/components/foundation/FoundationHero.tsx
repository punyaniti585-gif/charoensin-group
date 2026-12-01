"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowDown } from "lucide-react";
import { foundationImpact, foundationPhotos } from "@/data/foundation-data";
import { useFoundationCopy } from "@/i18n";
import { luxEase } from "@/components/home/motion";

/* Gold ribbon over a 1440×900 board (sliced to the card), drawn with
   pathLength (stroke-dashoffset) while the photo opens behind it */
const RIBBON = "M-80 760 C 260 520, 520 860, 820 560 S 1260 160, 1540 220";
const THREAD = "M-80 820 C 300 640, 600 900, 900 640 S 1300 300, 1540 330";

/**
 * Hero — navy section card with the hospital donation photo full-bleed.
 * A champagne-gold ribbon sweeps across and the photo opens behind it
 * (clip-path, left → right), then the title rises and the impact counters
 * count up. Reduced motion: everything is shown at rest.
 */
export default function FoundationHero() {
  const c = useFoundationCopy();
  const reduce = !!useReducedMotion();
  const words = c.hero.title;

  return (
    <section
      aria-labelledby="foundation-hero-title"
      className="relative isolate flex min-h-[calc(100svh-7rem)] flex-col overflow-hidden rounded-[1.75rem] bg-[#111e46] text-[#FAF8F3]"
    >
      {/* Photo, opened by the ribbon */}
      <motion.div
        aria-hidden
        className="absolute inset-0 -z-20"
        initial={reduce ? false : { clipPath: "inset(0 100% 0 0)" }}
        animate={{ clipPath: "inset(0 0% 0 0)" }}
        transition={{ duration: 1.5, delay: 0.25, ease: luxEase }}
      >
        <motion.img
          src={foundationPhotos.hospital}
          alt=""
          className="h-full w-full object-cover object-[65%_center]"
          initial={reduce ? false : { scale: 1.12 }}
          animate={{ scale: 1 }}
          transition={{ duration: 2.4, delay: 0.25, ease: luxEase }}
        />
      </motion.div>
      {/* Legibility wash: bottom-up on mobile, left-right on desktop */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-t from-[#111e46] via-[#111e46]/80 to-[#111e46]/25 lg:bg-gradient-to-r lg:from-[#111e46] lg:via-[#111e46]/70 lg:to-[#111e46]/5"
      />

      {/* Ribbon */}
      <svg aria-hidden viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 -z-10 h-full w-full">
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

      <div className="flex flex-1 flex-col justify-end gap-10 px-5 pb-5 pt-24 sm:px-8 sm:pb-8 lg:px-12 lg:pb-10 lg:pt-28">
        <div className="max-w-3xl">
          <motion.p
            className="inline-flex items-center gap-3 font-inter text-[11px] font-medium uppercase tracking-[0.3em] text-[#C8A96A]"
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.7, ease: luxEase }}
          >
            <span aria-hidden className="h-px w-8 bg-[#C8A96A]" />
            {c.hero.eyebrow}
          </motion.p>

          <h1 id="foundation-hero-title" className="mt-5 font-kanit font-light leading-[1.08] tracking-tight text-[clamp(2.6rem,7vw,6.5rem)]">
            <span className="sr-only">
              {words.join(" ")} {c.hero.accent}
            </span>
            <span aria-hidden className="block">
              {words.map((w, i) => (
                <span key={i} className={`inline-block overflow-hidden pb-[0.08em] align-bottom ${i < words.length - 1 ? "mr-[0.22em]" : ""}`}>
                  <motion.span
                    className="inline-block"
                    initial={reduce ? false : { y: "105%" }}
                    animate={{ y: "0%" }}
                    transition={{ duration: 0.9, delay: 0.85 + i * 0.12, ease: luxEase }}
                  >
                    {w}
                  </motion.span>
                </span>
              ))}
            </span>
            <span aria-hidden className="relative mt-1 inline-block overflow-hidden pb-[0.14em] align-bottom">
              <motion.span
                className="inline-block font-normal text-[#C8A96A]"
                initial={reduce ? false : { y: "105%" }}
                animate={{ y: "0%" }}
                transition={{ duration: 0.9, delay: 1.1, ease: luxEase }}
              >
                {c.hero.accent}
              </motion.span>
              <svg viewBox="0 0 400 16" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[0.16em] w-full">
                <motion.path
                  d="M4 10 C 110 2, 250 14, 396 5"
                  fill="none"
                  stroke="#C8A96A"
                  strokeWidth={4}
                  strokeLinecap="round"
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.9, delay: 1.5, ease: luxEase }}
                />
              </svg>
            </span>
          </h1>

          <motion.p
            className="mt-6 max-w-xl font-sarabun text-base font-light leading-relaxed text-[#FAF8F3]/80 sm:text-lg"
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 1.35, ease: luxEase }}
          >
            {c.hero.quote}
          </motion.p>

          <motion.a
            href="#foundation-mission"
            className="group mt-8 inline-flex items-center gap-2 rounded-full bg-[#C8A96A] px-6 py-3 font-kanit text-sm text-[#111e46] transition-colors hover:bg-[#d8bd85] sm:text-base"
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 1.5, ease: luxEase }}
          >
            {c.hero.cta}
            <ArrowDown className="h-4 w-4 transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden />
          </motion.a>
        </div>

        {/* Impact counters */}
        <dl className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {foundationImpact.stats.map((s, i) => (
            <motion.div
              key={i}
              className="flex flex-col-reverse rounded-2xl bg-[#FAF8F3] px-4 py-4 text-[#111e46] sm:px-6 sm:py-5"
              initial={reduce ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 1.6 + i * 0.1, ease: luxEase }}
            >
              <dt className="mt-1 font-sarabun text-xs leading-snug text-[#6b6450] sm:text-sm">{c.impact.stats[i]}</dt>
              <dd className="font-kanit text-[clamp(1.6rem,3.4vw,2.75rem)] font-light leading-none tracking-tight">
                <Counter to={s.value} delay={1.7 + i * 0.1} reduce={reduce} />
                <span className="text-[#a28757]">{s.suffix}</span>
              </dd>
            </motion.div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** Counts 0 → `to` once on first view (shows the final value under reduced motion) */
function Counter({ to, delay, reduce }: { to: number; delay: number; reduce: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const [n, setN] = useState(reduce ? to : 0);

  useEffect(() => {
    if (reduce) return setN(to);
    if (!seen) return;
    const ctl = animate(0, to, { duration: 1.8, delay, ease: luxEase, onUpdate: (v) => setN(Math.round(v)) });
    return () => ctl.stop();
  }, [seen, to, delay, reduce]);

  return (
    <span ref={ref} className="tabular-nums">
      {n.toLocaleString("en-US")}
    </span>
  );
}
