"use client";

import { useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { foundationGallery } from "@/data/foundation-data";
import { useFoundationCopy } from "@/i18n";
import { luxEase } from "@/components/home/motion";

const baht = (n: number) => n.toLocaleString("en-US");

/**
 * Stacked impact deck (V.2 / V.3 / V.4)
 *  Left: serif lead, heavy title + serif accent, counter, progress, next.
 *  Right: the 4 real projects as thick-framed cards stacked in depth.
 *  The section is pinned while you scroll through it: each scroll step slides
 *  the top card up and away. Clicking the top card or "next" scrolls to the
 *  next step, so scroll and clicks always agree. On the top card a gold
 *  "view project" tag follows the mouse. A foundation seal turns slowly in
 *  the corner. transform / opacity only; reduced motion = no pin, click only.
 */
export default function FoundationDeck() {
  const c = useFoundationCopy();
  const d = c.deck;
  const items = foundationGallery.items;
  const n = items.length;
  const reduce = !!useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [hover, setHover] = useState(false);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    if (reduce) return;
    const i = Math.min(n - 1, Math.max(0, Math.floor(v * n)));
    setIndex((prev) => (prev === i ? prev : i));
  });

  const go = (target: number) => {
    const el = ref.current;
    if (!el) return;
    if (reduce) return setIndex(target);
    const top = el.getBoundingClientRect().top + window.scrollY;
    const range = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + (range * (target + 0.5)) / n, behavior: "smooth" });
  };
  const next = () => go((index + 1) % n);

  // Tag that follows the mouse over the top card
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const tx = useSpring(mx, { stiffness: 500, damping: 40 });
  const ty = useSpring(my, { stiffness: 500, damping: 40 });

  return (
    <section aria-labelledby="foundation-deck-title" className="bg-[#FAF8F3]">
      <div ref={ref} style={reduce ? undefined : { height: `calc(${n} * 70svh + 100svh)` }} className="relative">
        <div className={`${reduce ? "" : "sticky top-0 h-svh"} flex items-center overflow-hidden py-16`}>
          <div className="home-shell grid w-full items-center gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            {/* Copy */}
            <div>
              <p className="max-w-sm font-playfair text-lg leading-snug text-[#14171F]/70">{d.lead}</p>
              <h2 id="foundation-deck-title" className="mt-6 leading-[0.95] text-[#111e46]">
                <span className="block font-kanit font-semibold tracking-tight text-[clamp(3rem,6.5vw,6rem)]">{d.title}</span>
                <span className="block font-playfair italic text-[#a28757] text-[clamp(2.5rem,5.4vw,5rem)]">{d.accent}</span>
              </h2>

              <div className="mt-10 flex items-center gap-6">
                <span className="font-playfair text-2xl tabular-nums text-[#111e46]">
                  {String(index + 1).padStart(2, "0")}
                  <span className="text-[#14171F]/35"> / {String(n).padStart(2, "0")}</span>
                </span>
                <div className="flex flex-1 gap-1.5" aria-hidden>
                  {items.map((_, i) => (
                    <span key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-[#111e46]/10">
                      <motion.span
                        className="block h-full origin-left bg-[#C8A96A]"
                        animate={{ scaleX: i <= index ? 1 : 0 }}
                        transition={{ duration: 0.5, ease: luxEase }}
                      />
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={next}
                className="group mt-8 inline-flex items-center gap-2 rounded-full bg-[#111e46] px-6 py-3 font-kanit text-[15px] text-white transition-colors hover:bg-[#1c2c5e]"
              >
                {d.next}
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
              </button>
            </div>

            {/* Deck */}
            <div
              className="relative mx-auto aspect-[16/11] w-full max-w-[46rem] lg:mt-10"
              onPointerMove={(e) => {
                if (e.pointerType !== "mouse") return;
                const r = e.currentTarget.getBoundingClientRect();
                mx.set(e.clientX - r.left);
                my.set(e.clientY - r.top);
              }}
            >
              {items.map((it, i) => {
                const passed = i < index;
                const depth = i - index;
                const top = depth === 0;
                const copy = c.gallery.items[i];
                return (
                  <motion.button
                    key={i}
                    type="button"
                    tabIndex={top ? 0 : -1}
                    aria-hidden={!top}
                    onClick={top ? next : undefined}
                    onMouseEnter={() => top && setHover(true)}
                    onMouseLeave={() => setHover(false)}
                    initial={false}
                    animate={
                      passed
                        ? { y: "-120%", rotate: -6, opacity: 0, scale: 0.96 }
                        : { y: -depth * 22, rotate: 0, opacity: depth > 3 ? 0 : 1, scale: 1 - depth * 0.05 }
                    }
                    transition={{ duration: reduce ? 0 : 0.8, ease: luxEase }}
                    style={{ zIndex: n - Math.abs(depth), borderColor: it.frame, originY: 0 }}
                    className={`absolute inset-0 overflow-hidden border-[10px] bg-[#111e46] text-left shadow-[0_30px_60px_-30px_rgba(17,30,70,0.55)] sm:border-[14px] ${
                      top ? "cursor-pointer md:cursor-none" : "pointer-events-none"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={it.src} alt={copy?.caption ?? it.caption} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute inset-0 bg-gradient-to-t from-[#111e46]/85 via-[#111e46]/15 to-transparent" />
                    <span className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-5 sm:p-8">
                      <span className="w-fit rounded-full bg-[#FAF8F3]/90 px-3 py-1 font-sarabun text-xs text-[#111e46]">
                        {copy?.place ?? it.place}
                      </span>
                      <span className="font-kanit text-2xl font-semibold leading-tight text-white sm:text-4xl">{copy?.caption ?? it.caption}</span>
                      <span className="font-playfair text-xl text-[#C8A96A] tabular-nums sm:text-2xl">
                        {baht(it.amount)} <span className="font-sarabun text-sm text-white/70">{c.impact.baht}</span>
                      </span>
                    </span>
                  </motion.button>
                );
              })}

              {/* Seal overlapping the deck's lower-right corner */}
              <FoundationSeal
                text={d.seal}
                className="pointer-events-none absolute -bottom-10 -right-4 z-40 h-24 w-24 sm:-bottom-12 sm:-right-8 sm:h-32 sm:w-32 lg:h-36 lg:w-36"
              />

              {/* Mouse-follow tag */}
              <AnimatePresence>
                {hover && !reduce && (
                  <motion.span
                    aria-hidden
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={{ duration: 0.2 }}
                    style={{ x: tx, y: ty, left: 0, top: 0, zIndex: 50 }}
                    className="pointer-events-none absolute hidden md:block"
                  >
                    <span className="-ml-12 -mt-5 inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#C8A96A] px-3 py-2 font-kanit text-sm text-[#111e46] shadow-lg">
                      {d.view}
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}

/** Round seal: text on a circle, turning slowly (CSS transform) */
export function FoundationSeal({ text, className = "", dark = true }: { text: string; className?: string; dark?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 120 120" className={`${className} motion-safe:animate-[foundation-spin_24s_linear_infinite]`}>
      <defs>
        <path id="foundation-seal-ring" d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" />
      </defs>
      <circle cx="60" cy="60" r="58" fill={dark ? "#111e46" : "#C8A96A"} />
      <circle cx="60" cy="60" r="31" fill="none" stroke={dark ? "#C8A96A" : "#111e46"} strokeOpacity="0.4" />
      <text fontSize="9.2" letterSpacing="1.4" fill={dark ? "#C8A96A" : "#111e46"} className="font-kanit">
        <textPath href="#foundation-seal-ring">{text}</textPath>
      </text>
      {/* Leaf mark, after the foundation logo */}
      <path d="M60 38 C69 49 69 67 60 80 C51 67 51 49 60 38 Z" fill={dark ? "#C8A96A" : "#111e46"} />
      <path d="M48 52 C43 63 46 74 56 82 M72 52 C77 63 74 74 64 82" fill="none" stroke={dark ? "#C8A96A" : "#111e46"} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
