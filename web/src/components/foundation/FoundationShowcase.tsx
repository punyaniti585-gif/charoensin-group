"use client";

import { useCallback, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Pause, Play, Plus } from "lucide-react";
import { useFoundationContent } from "@/lib/foundation-content";
import FoundationTitle from "./FoundationTitle";
import { Reveal, fadeUp, luxEase } from "@/components/home/motion";
import FoundationDialog from "./FoundationDialog";
import ShotImage from "./ShotImage";
import { useAutoPlay } from "./useAutoPlay";

/** Four projects — fixed by the layout of the curved showcase */
const SPAN = 2; // slots rendered either side (only ±1 visible: 4 projects, no visible repeats)

/* Pose on the concave arc for a slot offset from the centre */
function arc(offset: number) {
  const a = Math.abs(offset);
  return {
    x: `${offset * 72}%`,
    rotateY: offset * -26,
    z: -a * 140,
    scale: 1 - a * 0.06,
    opacity: a > 1 ? 0 : 1 - a * 0.25,
  };
}

/**
 * Showcase — the four flagship projects on a curved 3D arc (navy card).
 * Infinite: slots are keyed by an unbounded position, so stepping either way
 * slides the arc and brings the next card in at the edge. Drag, arrows or
 * ← → keys move it; clicking a side card centres it, clicking the centre card
 * opens the project modal (photo, amount, place, extra crops).
 * Auto-plays every 4.5 s (gold fill in the active dot); hover, the modal
 * and the pause button hold it, manual steps restart the timer.
 */
export default function FoundationShowcase() {
  const f = useFoundationContent();
  const c = f.copy;
  const ITEMS = f.items;
  // The list of projects is edited in the back office, so its length varies
  const N = ITEMS.length;
  const mod = (k: number) => ((k % N) + N) % N;
  const reduce = useReducedMotion();
  const [pos, setPos] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);

  const advance = useCallback(() => setPos((p) => p + 1), []);
  /* Auto-play every 4.5 s; holds on hover (arc + controls) and while the modal is open */
  const { ref: autoRef, progress: autoProgress, reset: resetAuto, enabled: autoEnabled, stopped: autoStopped, toggle: toggleAuto, hoverProps } = useAutoPlay<HTMLElement>({ onAdvance: advance, paused: open !== null });
  /* Manual steps restart the timer */
  const step = useCallback(
    (d: number) => {
      setPos((p) => p + d);
      resetAuto();
    },
    [resetAuto],
  );
  const goTo = (i: number) => {
    let d = i - mod(pos);
    if (d > N / 2) d -= N;
    if (d < -N / 2) d += N;
    if (d) step(d);
    else resetAuto();
  };
  const close = useCallback(() => setOpen(null), []);

  const slots: number[] = [];
  for (let k = pos - SPAN - 1; k <= pos + SPAN + 1; k++) slots.push(k);

  const item = open === null ? null : ITEMS[open];
  const extra = open === null ? [] : f.shots.filter((s) => s.item === open);

  return (
    <section
      ref={autoRef}
      aria-labelledby="foundation-showcase-title"
      className="overflow-hidden rounded-[1.75rem] bg-[#17295e] py-16 text-[#FAF8F3] sm:py-20 lg:py-24"
    >
      <Reveal className="flex flex-col gap-6 px-5 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:px-12">
        <div>
          <FoundationTitle id="foundation-showcase-title" eyebrow={c.showcase.eyebrow} title={c.showcase.title} accent={c.showcase.accent} tone="dark" />
        </div>
        <motion.p variants={fadeUp} className="leading-relaxed max-w-sm font-sarabun text-[15px] font-light text-[#FAF8F3]/60">
          {c.showcase.hint}
        </motion.p>
      </Reveal>

      {/* Arc */}
      <div
        role="region"
        {...hoverProps}
        aria-roledescription="carousel"
        aria-label={c.showcase.eyebrow}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") {
            e.preventDefault();
            step(1);
          }
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            step(-1);
          }
          if (e.key === "Enter") setOpen(mod(pos));
        }}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          if (Math.abs(dx) > 70) {
            step(dx < 0 ? 1 : -1);
            d.x = e.clientX;
            d.moved = true;
          }
        }}
        onPointerUp={() => setTimeout(() => (drag.current = null))}
        onPointerCancel={() => (drag.current = null)}
        className="relative mx-auto mt-12 h-[22rem] max-w-[1680px] cursor-grab select-none outline-none [perspective:1400px] [touch-action:pan-y] focus-visible:ring-2 focus-visible:ring-[#C8A96A]/60 active:cursor-grabbing sm:h-[26rem] lg:mt-16 lg:h-[32rem]"
      >
        <div className="absolute inset-0 [transform-style:preserve-3d]">
          <AnimatePresence initial={false}>
            {slots.map((k) => {
              const offset = k - pos;
              const i = mod(k);
              const it = ITEMS[i];
              const centre = offset === 0;
              return (
                <motion.button
                  key={k}
                  type="button"
                  tabIndex={-1}
                  aria-hidden={!centre}
                  aria-label={centre ? `${c.showcase.open}: ${c.gallery.items[i].caption}` : undefined}
                  onClick={() => {
                    if (drag.current?.moved) return;
                    if (centre) setOpen(i);
                    else step(offset);
                  }}
                  className="absolute left-1/2 top-0 h-full w-[68%] -translate-x-1/2 sm:w-[46%] lg:w-[40%]"
                  style={{ zIndex: 10 - Math.abs(offset) }}
                  initial={arc(offset + Math.sign(offset))}
                  animate={arc(offset)}
                  exit={arc(offset + Math.sign(offset))}
                  transition={reduce ? { duration: 0 } : { duration: 0.75, ease: luxEase }}
                >
                  <span className={`group relative block h-full overflow-hidden rounded-[1.4rem] ${centre ? "ring-2 ring-[#C8A96A]" : "ring-1 ring-white/10"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={it.src} alt={`${c.gallery.items[i].place} — ${c.gallery.items[i].caption}`} draggable={false} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
                    <span aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#0f1b40]/95 via-[#0f1b40]/50 to-transparent" />
                    <span className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-1 p-5 text-left sm:p-6">
                      <span className="leading-relaxed font-sarabun text-sm text-[#C8A96A]">{c.gallery.items[i].place}</span>
                      <span className="font-kanit text-lg font-light leading-snug sm:text-2xl">{c.gallery.items[i].caption}</span>
                      <span className="font-kanit text-sm text-[#FAF8F3]/70">
                        {it.amount.toLocaleString("en-US")} {c.impact.baht}
                      </span>
                    </span>
                    {centre && (
                      <span aria-hidden className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#C8A96A] text-[#17295e]">
                        <Plus className="h-4 w-4" />
                      </span>
                    )}
                  </span>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      {/* Controls */}
      <div className="mt-10 flex items-center justify-center gap-5" {...hoverProps}>
        <button
          type="button"
          aria-label={c.gallery.prev}
          onClick={() => step(-1)}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#C8A96A]/60 text-[#C8A96A] transition-colors hover:bg-[#C8A96A] hover:text-[#17295e]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </button>
        <div className="flex items-center">
          {ITEMS.map((_, i) => {
            const on = mod(pos) === i;
            return (
              <button
                key={i}
                type="button"
                aria-label={c.gallery.items[i].caption}
                aria-current={on || undefined}
                onClick={() => goTo(i)}
                className="group flex h-11 items-center px-1"
              >
                <span className={`relative block h-1 overflow-hidden rounded-full transition-all duration-500 ${on ? "w-7 bg-white/25" : "w-1.5 bg-white/25 group-hover:bg-white/50"}`}>
                  {on && (
                    <motion.span
                      aria-hidden
                      className="absolute inset-0 origin-left bg-[#C8A96A]"
                      style={autoEnabled && !autoStopped ? { scaleX: autoProgress } : undefined}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          aria-label={c.gallery.next}
          onClick={() => step(1)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[#C8A96A] text-[#17295e] transition-colors hover:bg-[#d8bd85]"
        >
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
        {autoEnabled && (
          <button
            type="button"
            aria-label={autoStopped ? c.autoplay.play : c.autoplay.pause}
            aria-pressed={autoStopped}
            onClick={toggleAuto}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-[#FAF8F3]/80 transition-colors hover:border-[#C8A96A] hover:text-[#C8A96A]"
          >
            {autoStopped ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
          </button>
        )}
      </div>

      <FoundationDialog open={open !== null} onClose={close} label={item ? c.gallery.items[open!].caption : ""} closeLabel={c.gallery.close}>
        {item && open !== null && (
          <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div className="aspect-[4/3] overflow-hidden bg-[#17295e] lg:aspect-auto lg:min-h-[32rem]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.src} alt={c.gallery.items[open].caption} className="h-full w-full object-cover" />
            </div>
            <div className="flex flex-col p-6 sm:p-8 lg:p-10">
              <p className="leading-relaxed font-inter text-sm font-medium uppercase tracking-[0.3em] text-[#7D6532]">{c.hero.pillars[item.pillar].area}</p>
              <h3 className="mt-4 pr-10 font-kanit text-[clamp(1.6rem,3vw,2.4rem)] font-light leading-tight">{c.gallery.items[open].caption}</h3>
              <p className="leading-relaxed mt-2 font-sarabun text-[15px] text-[#14171F]/70">{c.gallery.items[open].place}</p>
              <div className="mt-6 rounded-2xl bg-[#17295e] px-5 py-4 text-[#FAF8F3]">
                <p className="leading-relaxed font-sarabun text-sm text-[#C8A96A]">{c.showcase.donated}</p>
                <p className="mt-1 font-kanit text-3xl font-light tabular-nums">
                  {item.amount.toLocaleString("en-US")} <span className="text-base text-[#FAF8F3]/60">{c.impact.baht}</span>
                </p>
              </div>
              <p className="mt-6 font-sarabun text-[15px] font-light leading-relaxed text-[#14171F]/70 whitespace-pre-line">{c.impact.pillars[item.pillar].desc}</p>
              <p className="leading-relaxed mt-6 font-sarabun text-sm text-[#7D6532]">{c.showcase.more}</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {extra.map((s, j) => (
                  <div key={j} className="aspect-square overflow-hidden rounded-xl">
                    <ShotImage shot={s} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </FoundationDialog>
    </section>
  );
}
