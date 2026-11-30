"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { activityShots, type ActivityShot } from "@/data/foundation-data";
import { useFoundationCopy } from "@/i18n";
import { Reveal, fadeUp } from "@/components/home/motion";
import ShotImage from "./ShotImage";

/* Desktop scatter: position (% of board), tilt, and scroll drift speed */
const PINS = [
  { left: "2%", top: "8%", rot: -7, speed: 60 },
  { left: "20%", top: "38%", rot: 5, speed: -40 },
  { left: "37%", top: "4%", rot: -3, speed: 90 },
  { left: "53%", top: "40%", rot: 8, speed: -70 },
  { left: "70%", top: "6%", rot: -5, speed: 50 },
  { left: "84%", top: "36%", rot: 4, speed: -55 },
];
const SHOTS = [0, 5, 2, 7, 9, 3];

/**
 * Polaroid board on navy (stands in for the board of directors until names
 * and portraits arrive). Tilted activity polaroids drift at different
 * speeds as the section scrolls past; hover straightens and lifts one.
 * Mobile: a two-column tilted grid. transform / opacity only.
 */
export default function FoundationPolaroidBoard() {
  const c = useFoundationCopy();
  const b = c.board;
  const reduce = !!useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });

  return (
    <section ref={ref} aria-labelledby="foundation-board-title" className="relative overflow-hidden bg-[#111e46] py-16 text-white sm:py-24">
      <div className="home-shell">
        <Reveal className="max-w-xl">
          <motion.p variants={fadeUp} className="inline-flex items-center gap-3 font-inter text-[11px] font-medium uppercase tracking-[0.3em] text-[#C8A96A]">
            <span aria-hidden className="h-px w-8 bg-[#C8A96A]" />
            {b.eyebrow}
          </motion.p>
          <motion.h2 variants={fadeUp} id="foundation-board-title" className="mt-5 leading-[1.05]">
            <span className="block font-kanit text-4xl font-semibold tracking-tight sm:text-5xl">{b.title}</span>
            <span className="block font-playfair text-3xl italic text-[#C8A96A] sm:text-4xl">{b.accent}</span>
          </motion.h2>
          <motion.p variants={fadeUp} className="mt-5 font-sarabun text-base leading-relaxed text-white/65">
            {b.lead}
          </motion.p>
        </Reveal>

        {/* Desktop scatter */}
        <div className="relative mt-10 hidden h-[30rem] lg:block">
          {PINS.map((p, i) => (
            <Polaroid
              key={i}
              shot={activityShots[SHOTS[i]]}
              caption={c.gallery.items[activityShots[SHOTS[i]].item]?.caption ?? ""}
              rot={p.rot}
              speed={reduce ? 0 : p.speed}
              progress={scrollYProgress}
              style={{ left: p.left, top: p.top }}
              className="absolute w-[13.5rem]"
            />
          ))}
        </div>

        {/* Mobile grid */}
        <div className="mt-10 grid grid-cols-2 gap-5 lg:hidden">
          {SHOTS.slice(0, 4).map((s, i) => (
            <Polaroid
              key={i}
              shot={activityShots[s]}
              caption={c.gallery.items[activityShots[s].item]?.caption ?? ""}
              rot={PINS[i].rot * 0.6}
              speed={reduce ? 0 : PINS[i].speed * 0.4}
              progress={scrollYProgress}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function Polaroid({
  shot,
  caption,
  rot,
  speed,
  progress,
  style,
  className = "",
}: {
  shot: ActivityShot;
  caption: string;
  rot: number;
  speed: number;
  progress: MotionValue<number>;
  style?: React.CSSProperties;
  className?: string;
}) {
  const y = useTransform(progress, [0, 1], [speed, -speed]);
  return (
    <motion.figure style={{ ...style, y }} className={className}>
      <motion.div
        initial={{ rotate: rot }}
        whileHover={{ rotate: 0, scale: 1.06, y: -10 }}
        transition={{ type: "spring", stiffness: 240, damping: 20 }}
        className="relative bg-[#FAF8F3] p-2.5 pb-10 shadow-[0_30px_50px_-24px_rgba(0,0,0,0.6)] sm:p-3 sm:pb-12"
      >
        <span aria-hidden className="absolute -top-2.5 left-1/2 h-5 w-14 -translate-x-1/2 rotate-[-3deg] bg-[#C8A96A]/70" />
        <div className="aspect-[4/5] overflow-hidden bg-[#E6D9BF]">
          <ShotImage shot={shot} alt={caption} />
        </div>
        <figcaption className="absolute inset-x-3 bottom-2.5 truncate font-playfair text-sm italic text-[#111e46] sm:bottom-3.5">{caption}</figcaption>
      </motion.div>
    </motion.figure>
  );
}
