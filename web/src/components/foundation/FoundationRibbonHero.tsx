"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, GraduationCap, Hospital, HouseHeart, Landmark, RotateCcw, type LucideIcon } from "lucide-react";
import {
  activityShots,
  foundationHero,
  foundationImpact,
  foundationLogo,
} from "@/data/foundation-data";
import { useFoundationCopy } from "@/i18n";
import { luxEase } from "@/components/home/motion";
import ShotImage from "./ShotImage";

export type HeroVariant = "ribbon" | "trail" | "tunnel";

const PILLAR_ICONS: LucideIcon[] = [GraduationCap, Landmark, Hospital, HouseHeart];
const brushEase = [0.65, 0, 0.35, 1] as const;

/* Ribbon paths drawn on a 1440×900 board (the SVG slices to cover) */
const GOLD_RIBBON =
  "M-140 640 C120 220 640 70 990 250 C1270 400 1130 730 800 700 C520 672 540 420 830 430 C1120 440 1300 770 1620 960";
const NAVY_RIBBON = "M-140 780 C240 520 560 910 900 650 S1380 420 1620 540";
const AMBIENT_LOW = "M-40 770 C300 610 620 870 960 710 S1360 570 1480 610";
const AMBIENT_HIGH = "M-40 165 C260 70 560 230 880 140 S1300 70 1480 110";

type Trail = { id: number; x: number; y: number; shot: number; rot: number };

/**
 * Foundation hero — three intros for the concept switcher:
 *  • ribbon (V.1 / V.4): a thick gold brush stroke and a navy one sweep across
 *    the whole card (SVG pathLength → stroke-dashoffset), then pull away
 *    tail-first to open the curtain on the headline.
 *  • trail (V.2): no curtain — the copy rises straight in.
 *  • tunnel (V.3): a navy curtain holds a 3D ring of activity photos that
 *    spins and recedes into the distance, then fades to the headline.
 * Shared after the intro: a gold brush underline draws under the accent
 * line, two thin gold curves stay behind and drift slowly (ambient float),
 * activity photos pop along the mouse path (max 5, mouse only), and hovering
 * a pillar icon lifts that pillar's photo. A replay button re-runs the intro.
 * transform / opacity / stroke-dashoffset only; reduced motion = static.
 */
export default function FoundationRibbonHero({ variant = "ribbon" }: { variant?: HeroVariant }) {
  const c = useFoundationCopy().hero;
  const reduce = !!useReducedMotion();
  const [run, setRun] = useState(0);
  const [introDone, setIntroDone] = useState(variant !== "tunnel");
  const [trail, setTrail] = useState<Trail[]>([]);
  const [hoverPillar, setHoverPillar] = useState<number | null>(null);
  const finePointer = useRef(false);
  const last = useRef({ x: -999, y: -999, t: 0, n: 0 });
  const timers = useRef<number[]>([]);

  useEffect(() => {
    finePointer.current = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const list = timers.current;
    return () => list.forEach((t) => window.clearTimeout(t));
  }, []);

  // Tunnel intro is skipped entirely for reduced motion
  useEffect(() => {
    if (reduce) setIntroDone(true);
  }, [reduce]);

  /** When the headline starts (s) — after the curtain has covered the card */
  const start = reduce ? 0 : variant === "ribbon" ? 0.95 : variant === "tunnel" ? (introDone ? 0.1 : 1.6) : 0.15;
  const underlineAt = start + 1.1;
  const ambientAt = start + 1.4;

  const replay = () => {
    setTrail([]);
    if (variant === "tunnel") setIntroDone(false);
    setRun((r) => r + 1);
  };

  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reduce || e.pointerType !== "mouse" || !finePointer.current) return;
    if ((e.target as HTMLElement).closest("[data-no-trail]")) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const now = performance.now();
    const l = last.current;
    if (Math.hypot(x - l.x, y - l.y) < 80 || now - l.t < 70) return;
    const id = ++l.n;
    last.current = { x, y, t: now, n: id };
    const item: Trail = { id, x, y, shot: id % activityShots.length, rot: (Math.random() - 0.5) * 16 };
    setTrail((list) => [...list.slice(-4), item]);
    timers.current.push(window.setTimeout(() => setTrail((list) => list.filter((t) => t.id !== id)), 950));
  };

  return (
    <section
      aria-labelledby="foundation-hero-title"
      onPointerMove={onMove}
      className="relative isolate flex min-h-[calc(100svh-8rem)] flex-col overflow-hidden rounded-[1.75rem] border border-[#a28757]/20 bg-[#FAF8F3] text-[#111e46]"
    >
      {/* Ambient gold curves: drawn once the curtain opens, then drift */}
      <motion.svg
        key={`amb-${run}`}
        aria-hidden
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
        animate={reduce ? undefined : { y: [0, -16, 0], x: [0, 10, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
      >
        {[AMBIENT_LOW, AMBIENT_HIGH].map((d, i) => (
          <motion.path
            key={i}
            d={d}
            fill="none"
            stroke="#C8A96A"
            strokeWidth={i ? 1.5 : 2.2}
            strokeOpacity={i ? 0.3 : 0.45}
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 2.4, delay: ambientAt + i * 0.25, ease: brushEase }}
          />
        ))}
      </motion.svg>

      {/* Edge photos (desktop), framing the stage like the reference */}
      <EdgePhoto key={`l-${run}`} side="left" shot={1} delay={start} reduce={reduce} />
      <EdgePhoto key={`r-${run}`} side="right" shot={6} delay={start + 0.15} reduce={reduce} />

      {/* Headline block */}
      <div key={`copy-${run}`} className="home-shell relative z-10 flex flex-1 flex-col items-center justify-center pb-40 pt-20 text-center sm:pb-44">
        <motion.p
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: start, ease: luxEase }}
          className="flex items-center gap-3 rounded-full bg-white px-4 py-2 shadow-[0_6px_24px_-14px_rgba(17,30,70,0.35)]"
        >
          <span className="relative block h-7 w-7 overflow-hidden rounded-full bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={foundationLogo} alt="" className="absolute inset-0 h-full w-full scale-[1.9] object-contain translate-y-[6%]" />
          </span>
          <span className="font-kanit text-sm text-[#111e46]">{c.name}</span>
          <span className="hidden font-sarabun text-sm text-[#14171F]/50 sm:inline">· {c.under}</span>
        </motion.p>

        <h1 id="foundation-hero-title" className="mt-8 font-kanit font-medium leading-[1.02] tracking-tight text-[clamp(3rem,8.6vw,8.25rem)]">
          {c.title.map((w, i) => (
            <span key={i} className="mr-[0.22em] inline-block overflow-hidden pb-[0.1em] align-bottom last:mr-0">
              <motion.span
                className="inline-block"
                initial={reduce ? false : { y: "110%" }}
                animate={{ y: "0%" }}
                transition={{ duration: 1, delay: start + 0.1 + i * 0.12, ease: luxEase }}
              >
                {w}
              </motion.span>
            </span>
          ))}
          <span className="relative mx-auto block w-fit overflow-hidden pb-[0.32em]">
            <motion.span
              className="inline-block font-playfair font-normal italic text-[#a28757] text-[0.6em]"
              initial={reduce ? false : { y: "110%" }}
              animate={{ y: "0%" }}
              transition={{ duration: 1, delay: start + 0.35, ease: luxEase }}
            >
              {c.accent}
            </motion.span>
            {/* Brush underline under the accent line */}
            <svg aria-hidden viewBox="0 0 400 24" preserveAspectRatio="none" className="absolute inset-x-[-3%] bottom-[0.02em] h-[0.3em] w-[106%]">
              <motion.path
                d="M6 15 C90 5 190 21 290 11 S385 8 394 13"
                fill="none"
                stroke="#C8A96A"
                strokeWidth={7}
                strokeLinecap="round"
                initial={reduce ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.9, delay: underlineAt, ease: brushEase }}
              />
            </svg>
          </span>
        </h1>

        <motion.div
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: start + 0.6, ease: luxEase }}
          className="mt-8 flex flex-col items-center gap-5 sm:flex-row sm:gap-10"
        >
          <a href="#about" className="group inline-flex items-center gap-3 font-playfair text-lg text-[#111e46]">
            <span className="border-b border-[#111e46]/30 pb-0.5 transition-colors group-hover:border-[#a28757]">{c.cta}</span>
            <span className="grid h-8 w-8 place-items-center rounded-md bg-[#111e46] text-white transition-transform duration-300 group-hover:translate-y-0.5">
              <ArrowDown className="h-4 w-4" />
            </span>
          </a>
          <dl className="flex items-center gap-6 font-sarabun text-sm text-[#14171F]/60">
            {foundationHero.badges.map((b, i) => (
              <div key={b.value} className="flex items-baseline gap-2">
                <dd className="font-playfair text-2xl text-[#111e46] tabular-nums">{b.value}</dd>
                <dt>{c.badges[i]?.label}</dt>
              </div>
            ))}
          </dl>
        </motion.div>
      </div>

      {/* Pillar icon row */}
      <div className="absolute inset-x-0 bottom-0 z-10 pb-6 sm:pb-8">
        <div className="home-shell grid grid-cols-4 gap-2 sm:gap-6 lg:pr-28">
          {c.pillars.map((p, i) => {
            const Icon = PILLAR_ICONS[i];
            const photo = foundationImpact.pillars[i]?.image;
            return (
              <motion.a
                key={i}
                href="#initiatives"
                onMouseEnter={() => setHoverPillar(i)}
                onMouseLeave={() => setHoverPillar(null)}
                onFocus={() => setHoverPillar(i)}
                onBlur={() => setHoverPillar(null)}
                initial={reduce ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: start + 0.75 + i * 0.08, ease: luxEase }}
                className="group relative flex flex-col items-center gap-2 text-center outline-none"
              >
                <AnimatePresence>
                  {hoverPillar === i && photo && !reduce && (
                    <motion.span
                      initial={{ opacity: 0, y: 24, scale: 0.7, rotate: i % 2 ? 5 : -5 }}
                      animate={{ opacity: 1, y: 0, scale: 1, rotate: i % 2 ? 3 : -3 }}
                      exit={{ opacity: 0, y: 12, scale: 0.85 }}
                      transition={{ type: "spring", stiffness: 260, damping: 22 }}
                      className="pointer-events-none absolute bottom-full mb-3 hidden h-40 w-32 overflow-hidden rounded-md border-4 border-white bg-[#F1EADC] shadow-[0_20px_40px_-18px_rgba(17,30,70,0.55)] sm:block"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo} alt="" className="h-full w-full object-cover" />
                    </motion.span>
                  )}
                </AnimatePresence>
                <Icon
                  aria-hidden
                  strokeWidth={1.4}
                  className="h-8 w-8 text-[#a28757] transition-transform duration-500 group-hover:-translate-y-1 group-hover:scale-110 group-focus-visible:-translate-y-1 sm:h-11 sm:w-11"
                />
                <span className="font-kanit text-[13px] leading-tight text-[#111e46] sm:text-base">{p.name}</span>
                <span className="hidden font-sarabun text-xs text-[#14171F]/45 sm:block">{p.area}</span>
              </motion.a>
            );
          })}
        </div>
      </div>

      {/* Cursor image trail */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-20">
        <AnimatePresence>
          {trail.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, scale: 0.4, rotate: t.rot * 1.6 }}
              animate={{ opacity: 1, scale: 1, rotate: t.rot }}
              exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.35 } }}
              transition={{ type: "spring", stiffness: 300, damping: 24 }}
              style={{ left: t.x, top: t.y, x: "-50%", y: "-60%" }}
              className="absolute h-36 w-28 overflow-hidden rounded-sm border-4 border-white bg-[#F1EADC] shadow-[0_18px_36px_-16px_rgba(17,30,70,0.5)]"
            >
              <ShotImage shot={activityShots[t.shot]} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Ribbon curtain */}
      {variant === "ribbon" && !reduce && (
        <svg
          key={`rib-${run}`}
          aria-hidden
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 z-30 h-full w-full"
        >
          {[
            { d: GOLD_RIBBON, color: "#C8A96A", w: 190, delay: 0 },
            { d: NAVY_RIBBON, color: "#111e46", w: 60, delay: 0.14 },
          ].map((r) => (
            <motion.path
              key={r.color}
              d={r.d}
              fill="none"
              stroke={r.color}
              strokeWidth={r.w}
              strokeLinecap="round"
              initial={{ pathLength: 0, pathOffset: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1, 1, 0], pathOffset: [0, 0, 0, 1], opacity: [0, 1, 1, 0] }}
              transition={{
                duration: 2.5,
                delay: r.delay,
                times: [0, 0.46, 0.54, 1],
                ease: brushEase,
                opacity: { duration: 2.5, delay: r.delay, times: [0, 0.02, 0.97, 1] },
              }}
            />
          ))}
        </svg>
      )}

      {/* Tunnel curtain */}
      <AnimatePresence>
        {variant === "tunnel" && !introDone && !reduce && (
          <TunnelIntro key={`tun-${run}`} skipLabel={c.skip} onDone={() => setIntroDone(true)} />
        )}
      </AnimatePresence>

      {/* Replay */}
      {!reduce && variant !== "trail" && introDone && (
        <button
          type="button"
          data-no-trail
          onClick={replay}
          className="absolute right-4 top-5 z-40 inline-flex items-center gap-1.5 rounded-full border border-[#111e46]/15 bg-white/90 px-3 py-1.5 font-sarabun text-xs text-[#111e46] shadow-sm transition-colors hover:border-[#a28757] sm:right-6 lg:bottom-40 lg:top-auto"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          {c.replay}
        </button>
      )}
    </section>
  );
}

function EdgePhoto({ side, shot, delay, reduce }: { side: "left" | "right"; shot: number; delay: number; reduce: boolean }) {
  const left = side === "left";
  return (
    <motion.div
      aria-hidden
      initial={reduce ? false : { opacity: 0, x: left ? -60 : 60, rotate: left ? -10 : 10 }}
      animate={{ opacity: 1, x: 0, rotate: left ? -6 : 5 }}
      transition={{ duration: 1.2, delay, ease: luxEase }}
      className={`pointer-events-none absolute hidden lg:block ${
        left ? "-left-10 top-[18%] h-[46%] w-[15vw] max-w-64" : "-right-8 top-[8%] h-[40%] w-[13vw] max-w-56"
      }`}
    >
      <motion.div
        animate={reduce ? undefined : { y: [0, -12, 0] }}
        transition={{ duration: left ? 8 : 9.5, repeat: Infinity, ease: "easeInOut" }}
        className="h-full w-full overflow-hidden rounded-2xl border-[6px] border-white shadow-[0_24px_50px_-24px_rgba(17,30,70,0.5)]"
      >
        <ShotImage shot={activityShots[shot]} />
      </motion.div>
    </motion.div>
  );
}

/** V.3 entrance: a ring of photos wraps the view, spins and recedes */
function TunnelIntro({ onDone, skipLabel }: { onDone: () => void; skipLabel: string }) {
  const N = 14;
  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.7 } }}
      className="absolute inset-0 z-30 overflow-hidden bg-[#111e46] [perspective:1000px]"
    >
      <motion.div
        className="absolute left-1/2 top-1/2 h-0 w-0 [transform-style:preserve-3d]"
        initial={{ rotateY: 0, z: 0 }}
        animate={{ rotateY: 150, z: -1700 }}
        transition={{ duration: 2.3, ease: [0.55, 0, 0.25, 1] }}
        onAnimationComplete={onDone}
      >
        {Array.from({ length: N }).map((_, i) => (
          <div
            key={i}
            className="absolute -left-[150px] -top-[210px] h-[420px] w-[300px] overflow-hidden rounded-xl border-4 border-[#FAF8F3]/80 [backface-visibility:hidden]"
            style={{ transform: `rotateY(${(i * 360) / N}deg) translateZ(-700px)` }}
          >
            <ShotImage shot={activityShots[i % activityShots.length]} />
          </div>
        ))}
      </motion.div>
      <button
        type="button"
        data-no-trail
        onClick={onDone}
        className="absolute right-5 top-5 rounded-full border border-white/30 px-4 py-1.5 font-sarabun text-sm text-white hover:border-[#C8A96A] hover:text-[#C8A96A]"
      >
        {skipLabel}
      </button>
    </motion.div>
  );
}
