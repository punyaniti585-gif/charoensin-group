"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import { VIEWPORT, luxEase } from "@/components/home/motion";

/* The in-view trigger sits on the wrapper: the masked lines start clipped
   (translated out of their overflow-hidden boxes), so they can't observe
   themselves. Children follow through variants. */
const rise = (delay: number): Variants => ({
  hidden: { y: "110%" },
  show: { y: "0%", transition: { duration: 0.9, delay, ease: luxEase } },
});
const sweep: Variants = {
  hidden: { scaleX: 0 },
  show: { scaleX: 1, transition: { duration: 1, delay: 0.75, ease: luxEase } },
};

/**
 * Section heading for /foundation: the eyebrow and title rise out of masks
 * when scrolled into view, then a gold bar sweeps in under the accent
 * keyword (scaleX from the left). `tone` picks colours for cream or navy
 * cards. Reduced motion: shown at rest.
 */
export default function FoundationTitle({
  id,
  eyebrow,
  title,
  accent,
  tone = "light",
}: {
  id: string;
  eyebrow: string;
  title: string;
  accent: string;
  tone?: "light" | "dark";
}) {
  const reduce = !!useReducedMotion();
  const dark = tone === "dark";
  const gold = dark ? "#C8A96A" : "#a28757";

  return (
    <motion.div initial={reduce ? false : "hidden"} whileInView="show" viewport={VIEWPORT}>
      <p className="leading-relaxed overflow-hidden pb-[0.1em] font-inter text-sm font-medium uppercase tracking-[0.3em]" style={{ color: gold }}>
        <motion.span className="inline-flex items-center gap-3" variants={rise(0)}>
          <span aria-hidden className="h-px w-8" style={{ backgroundColor: gold }} />
          {eyebrow}
        </motion.span>
      </p>
      <h2
        id={id}
        className={`mt-5 font-kanit font-light leading-[1.3] tracking-tight text-[clamp(2.2rem,4.6vw,4rem)] ${dark ? "text-[#FAF8F3]" : "text-[#17295e]"}`}
      >
        <span className="-mb-[0.2em] -ml-[0.2em] -mr-[0.2em] -mt-[0.3em] inline-block overflow-hidden pb-[0.2em] pl-[0.2em] pr-[0.2em] pt-[0.3em] align-bottom">
          <motion.span className="inline-block" variants={rise(0.1)}>
            {title}
          </motion.span>
        </span>{" "}
        <span className="-mb-[0.2em] -ml-[0.2em] -mr-[0.2em] -mt-[0.3em] inline-block overflow-hidden pb-[0.2em] pl-[0.2em] pr-[0.2em] pt-[0.3em] align-bottom">
          <motion.span className="relative isolate inline-block" style={{ color: gold }} variants={rise(0.22)}>
            {accent}
            <motion.span
              aria-hidden
              className="absolute inset-x-0 bottom-[0.02em] -z-10 h-[0.22em] origin-left rounded-full"
              style={{ backgroundColor: dark ? "rgba(200,169,106,0.28)" : "rgba(200,169,106,0.35)" }}
              variants={sweep}
            />
          </motion.span>
        </span>
      </h2>
    </motion.div>
  );
}
