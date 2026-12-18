"use client";

import { useCallback, useState } from "react";
import { motion, useReducedMotion, type PanInfo } from "framer-motion";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { foundationImpact } from "@/data/foundation-data";
import { useFoundationContent } from "@/lib/foundation-content";
import FoundationTitle from "./FoundationTitle";
import { useAutoPlay } from "./useAutoPlay";
import { Reveal, fadeUp, luxEase } from "@/components/home/motion";

/** Four pillars — fixed by the layout of the stacked deck */
const N = foundationImpact.pillars.length;

/* Resting pose of a card by its depth behind the front card */
const POSE = [
  { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 },
  { x: 34, y: 16, rotate: 5, scale: 0.95, opacity: 1 },
  { x: -28, y: 30, rotate: -4, scale: 0.9, opacity: 1 },
  { x: 0, y: 34, rotate: 0, scale: 0.86, opacity: 0 },
];
/* Frame colours behind the photo, front to back */
const FRAME = ["#ffffff", "#C8A96A", "#E6D9BF", "#E6D9BF"];

/**
 * Mission — the four pillars as a stack of layered cards on cream.
 * Pick a pillar from the list, use the arrows (or ← → keys), or swipe the
 * front card. Cards move with transform + opacity only.
 * Auto-plays every 4.5 s (gold progress bar under the active tab); hovering
 * the list or the cards holds it, any manual step restarts the timer.
 */
export default function FoundationMissionStack() {
  const f = useFoundationContent();
  const c = f.copy;
  const PILLARS = f.pillars;
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const advance = useCallback(() => setActive((a) => (a + 1) % N), []);
  const { ref: autoRef, progress: autoProgress, reset: resetAuto, enabled: autoEnabled, stopped: autoStopped, toggle: toggleAuto, hoverProps } = useAutoPlay<HTMLElement>({ onAdvance: advance });
  const go = (i: number) => {
    setActive(((i % N) + N) % N);
    resetAuto();
  };

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 60 || Math.abs(info.velocity.x) > 400) go(active + (info.offset.x < 0 ? 1 : -1));
  };

  return (
    <section
      ref={autoRef}
      id="foundation-mission"
      aria-labelledby="foundation-mission-title"
      className="scroll-mt-24 overflow-hidden rounded-[1.75rem] border border-[#C8A96A]/30 bg-[#FAF8F3] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24"
    >
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
        <Reveal>
          <FoundationTitle id="foundation-mission-title" eyebrow={c.mission.eyebrow} title={c.mission.title} accent={c.mission.accent} />
          <motion.p variants={fadeUp} className="mt-5 max-w-md font-sarabun text-[17px] sm:text-lg font-light leading-relaxed text-[#14171F]/70 whitespace-pre-line">
            {c.impact.lead}
          </motion.p>

          <motion.div
            variants={fadeUp}
            role="tablist"
            aria-label={c.mission.eyebrow}
            className="mt-8 flex flex-col gap-2"
            {...hoverProps}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                e.preventDefault();
                go(active + 1);
              }
              if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                e.preventDefault();
                go(active - 1);
              }
            }}
          >
            {PILLARS.map((p, i) => {
              const on = i === active;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  id={`mission-tab-${i}`}
                  aria-selected={on}
                  aria-controls="mission-panel"
                  tabIndex={on ? 0 : -1}
                  onClick={() => go(i)}
                  className={`relative flex items-center justify-between gap-4 overflow-hidden rounded-xl border px-4 py-3 text-left transition-colors duration-300 ${
                    on ? "border-[#17295e] text-[#FAF8F3]" : "border-[#C8A96A]/35 text-[#17295e] hover:border-[#C8A96A]"
                  }`}
                >
                  {on && (
                    <motion.span
                      layoutId="mission-tab-bg"
                      aria-hidden
                      className="absolute inset-0 -z-0 bg-[#17295e]"
                      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 34 }}
                    />
                  )}
                  {on && autoEnabled && !autoStopped && (
                    <motion.span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[#C8A96A]" style={{ scaleX: autoProgress }} />
                  )}
                  <span className="relative font-kanit text-base font-light sm:text-lg">{c.impact.pillars[i].name}</span>
                  <span className={`relative shrink-0 whitespace-nowrap font-sarabun text-sm sm:text-[15px] ${on ? "text-[#C8A96A]" : "text-[#7D6532]"}`}>{c.hero.pillars[i].area}</span>
                </button>
              );
            })}
          </motion.div>
        </Reveal>

        {/* Stack */}
        <div {...hoverProps}>
          <div id="mission-panel" role="tabpanel" aria-labelledby={`mission-tab-${active}`} className="relative mx-auto aspect-[4/5] w-full max-w-[34rem] sm:aspect-[5/5]">
            {PILLARS.map((p, i) => {
              const depth = (i - active + N) % N;
              const pose = POSE[Math.min(depth, POSE.length - 1)];
              const front = depth === 0;
              return (
                <motion.article
                  key={p.id}
                  aria-hidden={!front}
                  className="absolute inset-0 flex flex-col rounded-[1.5rem] p-3 shadow-[0_30px_60px_-35px_rgba(23,41,94,0.55)] will-change-transform sm:p-4"
                  style={{ zIndex: N - depth, backgroundColor: FRAME[depth], touchAction: front ? "pan-y" : undefined }}
                  initial={false}
                  animate={pose}
                  transition={reduce ? { duration: 0 } : { duration: 0.65, ease: luxEase }}
                  drag={front ? "x" : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.6}
                  onDragEnd={onDragEnd}
                >
                  <div className="relative min-h-0 flex-1 overflow-hidden rounded-[1.1rem] bg-[#17295e]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.image} alt={front ? c.impact.pillars[i].name : ""} draggable={false} className="h-full w-full object-cover" />
                    <span className="leading-relaxed absolute left-3 top-3 rounded-full bg-[#17295e]/85 px-3 py-1 font-sarabun text-sm text-[#C8A96A]">
                      {c.hero.pillars[i].area}
                    </span>
                  </div>
                  <div className="px-1 pb-1 pt-4 sm:px-2">
                    <h3 className="font-kanit text-xl font-light text-[#17295e] sm:text-2xl">{c.impact.pillars[i].name}</h3>
                    <p className="mt-1.5 line-clamp-2 font-sarabun text-[15px] font-light leading-relaxed text-[#14171F]/70">{c.impact.pillars[i].desc}</p>
                    <ul className="leading-relaxed mt-3 flex flex-col gap-1 border-t border-[#C8A96A]/30 pt-3 font-sarabun text-[15px]">
                      {p.projects.length ? (
                        p.projects.map((x, j) => (
                          <li key={j} className="flex items-baseline justify-between gap-4 text-[#17295e]">
                            <span className="truncate">{c.impact.pillars[i].projects[j]}</span>
                            <span className="shrink-0 font-kanit text-[#6B5A3A]">
                              {x.amount.toLocaleString("en-US")} {c.impact.baht}
                            </span>
                          </li>
                        ))
                      ) : (
                        <li className="text-[#6B5A3A]">{c.mission.noProjects}</li>
                      )}
                    </ul>
                  </div>
                </motion.article>
              );
            })}
          </div>

          <div className="mx-auto mt-10 flex max-w-[34rem] items-center justify-between">
            <span className="font-kanit text-sm text-[#17295e]/70 tabular-nums">
              <span className="text-[#17295e]">{active + 1}</span> / {N}
            </span>
            <div className="flex gap-2">
              {autoEnabled && (
                <button
                  type="button"
                  aria-label={autoStopped ? c.autoplay.play : c.autoplay.pause}
                  aria-pressed={autoStopped}
                  onClick={toggleAuto}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#17295e]/15 text-[#17295e]/70 transition-colors hover:border-[#C8A96A] hover:text-[#7D6532]"
                >
                  {autoStopped ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
                </button>
              )}
              <button
                type="button"
                aria-label={c.mission.prev}
                onClick={() => go(active - 1)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#C8A96A] text-[#7D6532] transition-colors hover:bg-[#C8A96A] hover:text-[#17295e]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                aria-label={c.mission.next}
                onClick={() => go(active + 1)}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#17295e] text-[#C8A96A] transition-colors hover:bg-[#1c2b5e]"
              >
                <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
