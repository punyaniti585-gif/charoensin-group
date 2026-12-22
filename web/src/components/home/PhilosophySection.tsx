"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { useT } from "@/i18n";
import { useHomeContent } from "@/lib/home-content";
import { Reveal, SectionHeading, fadeUp, luxEase } from "./motion";

const SHOWCASE_S = 5;

/**
 * Section 4 — ปรัชญาการดำเนินธุรกิจ 4 ประการ
 * Left: a large visual showcase card — the selected principle's photo
 * cross-fades in with a gentle zoom (1.05 → 1) under a navy gradient, with
 * the gold number, English tag, title and description rising in.
 * Right: four large selectable cards (not links — no arrow). The active one
 * is white with a thin shadow, a gold bar on its left, a dark-gold number, a
 * small gold ring at the end and a gold progress bar that runs for 5s — its
 * `animationend` advances to the next principle (CSS-driven timer). The
 * others show a faint grey dot.
 * Auto-showcase pauses on hover, for a while after a manual pick, and while
 * the section is off screen. Transform + opacity only.
 */
export default function PhilosophySection() {
  const philosophyCopy = useHomeContent().philosophy;
  const { t: tr } = useT();
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [hold, setHold] = useState(false);
  const holdTimer = useRef<number | undefined>(undefined);
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef, { amount: 0.25 });
  const philosophies = philosophyCopy.items;
  // The list can get shorter while the page is open (an item removed in the back office)
  const current = philosophies.length > 0 ? active % philosophies.length : 0;
  const p = philosophies[current];

  const paused = hovering || hold || !inView || !!reduce;
  const next = () => setActive((i) => (i + 1) % philosophies.length);

  // A manual pick holds the showcase for a few seconds (touch has no hover)
  const pick = (i: number) => {
    setActive(i);
    setHold(true);
    window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => setHold(false), 8000);
  };
  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

  if (!p) return null;

  return (
    <section ref={sectionRef} aria-labelledby="philosophy-title" className="relative bg-[#FAF8F3] py-16 sm:py-20 lg:py-24">
      <div className="home-shell">
        <div id="philosophy-title">
          <SectionHeading eyebrow={philosophyCopy.eyebrow} title={philosophyCopy.title} lead={philosophyCopy.lead} wide />
        </div>

        <div
          className="mt-10 lg:mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch"
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
        >
          {/* ---------------- Visual showcase card ---------------- */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.2 }}
            className="lg:col-span-6 relative min-h-[420px] lg:min-h-[480px] overflow-hidden rounded-3xl border border-[#a28757]/25 bg-[#17295e] shadow-lg"
            aria-live="polite"
          >
            {/* Photo cross-fade + gentle zoom-in */}
            <AnimatePresence initial={false}>
              <motion.div
                key={p.id}
                className="absolute inset-0"
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ opacity: { duration: 0.7, ease: "easeOut" }, scale: { duration: 1.4, ease: luxEase } }}
              >
                {p.image && (
                  <Image
                    src={p.image}
                    alt={tr(p.imageAlt)}
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                    style={{ objectPosition: p.imagePosition === "top" ? "center 25%" : "center" }}
                  />
                )}
              </motion.div>
            </AnimatePresence>
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#17295e]/90 via-[#17295e]/40 to-transparent" />

            {/* Copy */}
            <div className="absolute inset-x-0 bottom-0 grid items-end p-6 sm:p-8 lg:p-10">
              {/* Old and new copy cross-fade in the same place, the new one settling from a slight zoom */}
              <AnimatePresence initial={false}>
                <motion.div
                  key={p.id}
                  className="[grid-area:1/1] origin-bottom-left"
                  initial={{ opacity: 0, scale: reduce ? 1 : 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.35, ease: "easeOut" } }}
                  transition={{ opacity: { duration: 0.6, ease: "easeOut" }, scale: { duration: 1.1, ease: luxEase } }}
                >
                  <span className="block font-playfair text-6xl lg:text-7xl leading-none text-[#cfc29f]">{p.number}</span>
                  <p className="leading-relaxed mt-4 font-inter text-sm uppercase tracking-[0.3em] text-[#cfc29f]">{p.enTitle}</p>
                  <h3 className="mt-2 font-kanit font-normal text-3xl lg:text-4xl leading-snug text-white">{p.title}</h3>
                  <p className="mt-3 max-w-xl font-sarabun text-base leading-relaxed text-white/80 whitespace-pre-line">{p.desc}</p>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>

          {/* ---------------- Selectable principle cards ---------------- */}
          <Reveal as="ul" gap={0.08} className="lg:col-span-6 flex flex-col gap-3 lg:justify-between" >
            {philosophies.map((ph, i) => {
              const on = i === current;
              return (
                <motion.li key={ph.id} variants={fadeUp} className="lg:flex-1">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => pick(i)}
                    onFocus={() => setActive(i)}
                    className={`group relative flex h-full w-full items-center gap-5 overflow-hidden rounded-2xl border p-5 lg:p-6 text-left transition-[background-color,border-color,box-shadow] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757] ${
                      on
                        ? "border-[#C8A96A]/55 bg-white shadow-[0_8px_24px_rgba(23,41,94,0.08)]"
                        : "border-[#a28757]/15 bg-white/50 hover:bg-white/80"
                    }`}
                  >
                    {/* Gold bar on the left: drawn inside the card, so the rounded corners and the content stay put */}
                    <span
                      aria-hidden
                      className={`absolute inset-y-0 left-0 w-1 origin-top bg-[#C8A96A] transition-transform duration-300 motion-reduce:transition-none ${on ? "scale-y-100" : "scale-y-0"}`}
                    />
                    <span className={`font-playfair text-3xl lg:text-4xl leading-none transition-colors duration-300 ${on ? "text-[#7D6532]" : "text-[#14171F]/25 group-hover:text-[#a28757]/60"}`}>
                      {ph.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block font-kanit text-lg lg:text-xl transition-colors ${on ? "text-[#14171F]" : "text-[#14171F]/70 group-hover:text-[#14171F]/85"}`}>
                        {ph.title}
                      </span>
                      <span className="mt-0.5 block font-inter text-sm uppercase tracking-[0.2em] text-[#14171F]/70">{ph.enTitle}</span>
                    </span>
                    {/* State mark: a small gold ring for the active principle, a faint grey dot for the others */}
                    <span aria-hidden className="relative flex h-4 w-4 shrink-0 items-center justify-center">
                      <span
                        className={`absolute inset-0 rounded-full border-2 border-[#C8A96A] transition-[transform,opacity] duration-300 motion-reduce:transition-none ${on ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
                      />
                      <span
                        className={`h-[7px] w-[7px] rounded-full transition-[transform,background-color] duration-300 motion-reduce:transition-none ${on ? "scale-90 bg-[#C8A96A]" : "bg-[#14171F]/15 group-hover:bg-[#a28757]/45"}`}
                      />
                    </span>

                    {/* Gold progress bar (5s) — its end advances the showcase */}
                    {on && (
                      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-[#a28757]/12">
                        <span
                          key={`${ph.id}-${current}`}
                          className={`block h-full w-full origin-left bg-[#C8A96A] ${reduce ? "" : "hero-dock-progress"}`}
                          style={{ animationDuration: `${SHOWCASE_S}s`, animationPlayState: paused ? "paused" : "running" }}
                          onAnimationEnd={next}
                        />
                      </span>
                    )}
                  </button>
                </motion.li>
              );
            })}
          </Reveal>
        </div>
      </div>
    </section>
  );
}
