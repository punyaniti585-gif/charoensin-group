"use client";

import { useCallback, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { activityShots } from "@/data/foundation-data";
import { useFoundationCopy } from "@/i18n";
import { Reveal, fadeUp, luxEase } from "@/components/home/motion";
import FoundationDialog from "./FoundationDialog";
import ShotImage from "./ShotImage";

/* Interleaved so the same photo never sits next to itself in any grid width */
const ORDER = [0, 5, 10, 3, 6, 11, 4, 1, 8, 2, 7, 9];
const SHOTS = ORDER.map((i) => activityShots[i]);
const N = SHOTS.length;
/* Hand-placed tilt and nudge per polaroid (repeats every 6) */
const TILT = [-4, 3, -1.5, 5, -3, 2];
const NUDGE = [0, 14, -6, 8, -10, 4];

/**
 * Activity board — polaroids pinned at natural angles on champagne cream.
 * Hover / focus straightens and lifts a photo; click opens the lightbox
 * (← → keys, prev / next, caption, n / total).
 */
export default function FoundationActivityBoard() {
  const c = useFoundationCopy();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState<number | null>(null);
  const [dir, setDir] = useState(1);

  const close = useCallback(() => setOpen(null), []);
  const step = useCallback((d: number) => {
    setDir(d);
    setOpen((o) => (o === null ? o : (o + d + N) % N));
  }, []);
  const onKey = useCallback((k: string) => (k === "ArrowRight" ? step(1) : k === "ArrowLeft" ? step(-1) : undefined), [step]);

  const shot = open === null ? null : SHOTS[open];
  const caption = (i: number) => c.gallery.items[SHOTS[i].item];

  return (
    <section
      aria-labelledby="foundation-board-title"
      className="overflow-hidden rounded-[1.75rem] border border-[#C8A96A]/30 bg-[#F4EDE0] px-5 py-16 sm:px-8 sm:py-20 lg:px-12 lg:py-24"
    >
      <Reveal className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <motion.p variants={fadeUp} className="inline-flex items-center gap-3 font-inter text-[11px] font-medium uppercase tracking-[0.3em] text-[#a28757]">
            <span aria-hidden className="h-px w-8 bg-[#a28757]" />
            {c.board.eyebrow}
          </motion.p>
          <motion.h2 variants={fadeUp} id="foundation-board-title" className="mt-5 font-kanit font-light leading-[1.1] tracking-tight text-[#111e46] text-[clamp(2.2rem,4.6vw,4rem)]">
            {c.board.title} <span className="inline-block text-[#a28757]">{c.board.accent}</span>
          </motion.h2>
        </div>
        <motion.p variants={fadeUp} className="max-w-sm font-sarabun text-sm font-light text-[#14171F]/60">
          {c.board.lead}
        </motion.p>
      </Reveal>

      <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:mt-16 lg:grid-cols-4 xl:grid-cols-6">
        {SHOTS.map((s, i) => {
          const t = TILT[i % TILT.length];
          return (
            <motion.li
              key={i}
              className="relative hover:z-10 focus-within:z-10"
              initial={reduce ? false : { opacity: 0, y: 30, rotate: t * 2 }}
              whileInView={{ opacity: 1, y: NUDGE[i % NUDGE.length], rotate: t }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.8, delay: (i % 6) * 0.06, ease: luxEase }}
            >
              <motion.button
                type="button"
                onClick={() => setOpen(i)}
                aria-label={caption(i).caption}
                className="block w-full bg-white p-2 pb-9 text-left shadow-[0_18px_30px_-20px_rgba(17,30,70,0.5)] outline-none focus-visible:ring-2 focus-visible:ring-[#111e46] sm:p-2.5 sm:pb-11"
                whileHover={reduce ? undefined : { rotate: -t, y: -12, scale: 1.05, zIndex: 5 }}
                whileFocus={reduce ? undefined : { rotate: -t, y: -12, scale: 1.05, zIndex: 5 }}
                transition={{ type: "spring", stiffness: 300, damping: 22 }}
                style={{ position: "relative" }}
              >
                <span className="block aspect-square overflow-hidden bg-[#111e46]">
                  <ShotImage shot={s} />
                </span>
                <span className="absolute inset-x-2.5 bottom-2.5 truncate font-sarabun text-xs text-[#111e46]/70 sm:bottom-3.5">{caption(i).caption}</span>
              </motion.button>
            </motion.li>
          );
        })}
      </ul>

      <FoundationDialog open={open !== null} onClose={close} label={shot ? caption(open!).caption : ""} closeLabel={c.gallery.close} onKey={onKey}>
        {shot && open !== null && (
          <div className="p-3 sm:p-4">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[1.1rem] bg-[#111e46] sm:aspect-[16/10]">
              <AnimatePresence initial={false} custom={dir}>
                <motion.div
                  key={open}
                  className="absolute inset-0"
                  custom={dir}
                  initial={reduce ? false : { opacity: 0, x: `${dir * 6}%` }}
                  animate={{ opacity: 1, x: "0%" }}
                  exit={reduce ? undefined : { opacity: 0, x: `${dir * -6}%` }}
                  transition={{ duration: 0.5, ease: luxEase }}
                >
                  <ShotImage shot={shot} alt={caption(open).caption} />
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 px-2 pb-2 pt-5 sm:px-3">
              <div>
                <p className="font-kanit text-lg font-light sm:text-xl">{caption(open).caption}</p>
                <p className="font-sarabun text-sm text-[#14171F]/60">{caption(open).place}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-kanit text-sm tabular-nums text-[#111e46]/60">
                  {open + 1} / {N}
                </span>
                <button
                  type="button"
                  aria-label={c.gallery.prev}
                  onClick={() => step(-1)}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C8A96A] text-[#a28757] transition-colors hover:bg-[#C8A96A] hover:text-[#111e46]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={c.gallery.next}
                  onClick={() => step(1)}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#111e46] text-[#C8A96A] transition-colors hover:bg-[#1c2b5e]"
                >
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
          </div>
        )}
      </FoundationDialog>
    </section>
  );
}
