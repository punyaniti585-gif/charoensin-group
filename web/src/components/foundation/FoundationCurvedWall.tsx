"use client";

import { useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ArrowRight, X } from "lucide-react";
import { activityShots, foundationGallery, type ActivityShot } from "@/data/foundation-data";
import { useFoundationCopy } from "@/i18n";
import { luxEase } from "@/components/home/motion";
import ShotImage from "./ShotImage";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* 3D layout (px / deg). Tunnel: viewer inside a ring. Wall: a gentle arc
   seen from in front. Tiles move between the two along the shortest turn. */
const N = activityShots.length;
const TUNNEL_R = 620;
const WALL_R = 1500;
const WALL_STEP = 11;
const WALL_PUSH = 720; // distance from the viewer to the wall's centre tile

/**
 * Tunnel → curved wall gallery (V.1 wall only, V.4 with the tunnel)
 *  Pinned while scrolling. With `tunnel`, the activity photos first ring the
 *  viewer and spin with the scroll, then unfold into a curved wall (CSS 3D:
 *  perspective + rotateY + translateZ, driven by scroll progress). Once the
 *  wall settles, a project list appears; choosing a project dims the other
 *  photos and pulls a spotlight card out to the centre with its summary.
 *  transform / opacity only; reduced motion = the settled wall, no pin.
 */
export default function FoundationCurvedWall({ tunnel = true }: { tunnel?: boolean }) {
  const c = useFoundationCopy();
  const w = c.wall;
  const reduce = !!useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [ready, setReady] = useState(!tunnel);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  /** 0 = tunnel, 1 = wall */
  const morph = useTransform(scrollYProgress, (v) => (reduce || !tunnel ? 1 : smooth(clamp01((v - 0.1) / 0.5))));
  const listOpacity = useTransform(morph, [0.85, 1], [0, 1]);

  useMotionValueEvent(morph, "change", (v) => {
    const ok = v > 0.95;
    setReady((r) => (r === ok ? r : ok));
    if (!ok) setSelected(null);
  });

  const pick = (i: number) => setSelected((s) => (s === i ? null : i));
  const item = selected !== null ? foundationGallery.items[selected] : null;
  const itemCopy = selected !== null ? c.gallery.items[selected] : null;
  const pillarCopy = item ? c.impact.pillars[item.pillar] : null;

  return (
    <section aria-labelledby="foundation-wall-title" className="bg-[#FAF8F3]">
      <div ref={ref} style={reduce ? undefined : { height: tunnel ? "280svh" : "170svh" }} className="relative">
        <div className={`${reduce ? "relative h-[80svh]" : "sticky top-0 h-svh"} overflow-hidden`}>
          {/* Heading */}
          <div className="home-shell relative z-20 pt-24 sm:pt-28">
            <p className="inline-flex items-center gap-3 font-inter text-[11px] font-medium uppercase tracking-[0.3em] text-[#a28757]">
              <span aria-hidden className="h-px w-8 bg-[#a28757]" />
              {w.eyebrow}
            </p>
            <h2 id="foundation-wall-title" className="mt-4 max-w-xl font-kanit text-3xl font-normal leading-tight tracking-tight text-[#111e46] sm:text-4xl">
              {w.title}
            </h2>
          </div>

          {/* 3D scene */}
          <div className="absolute inset-0 [perspective:1000px] lg:right-[18rem]">
            <div className="absolute left-1/2 top-[56%] h-0 w-0 scale-[0.55] [transform-style:preserve-3d] sm:scale-[0.75] lg:scale-100">
              {activityShots.map((shot, i) => (
                <WallTile
                  key={i}
                  i={i}
                  shot={shot}
                  morph={morph}
                  progress={scrollYProgress}
                  dim={selected !== null && shot.item !== selected}
                  onPick={ready ? () => pick(shot.item) : undefined}
                  label={c.gallery.items[shot.item]?.caption ?? ""}
                />
              ))}
            </div>
          </div>

          {/* Project list */}
          <motion.nav
            aria-label={w.toc}
            style={{ opacity: listOpacity }}
            className={`absolute z-20 ${ready ? "" : "pointer-events-none"} inset-x-0 bottom-6 lg:inset-x-auto lg:bottom-auto lg:right-8 lg:top-1/2 lg:w-72 lg:-translate-y-1/2 lg:rounded-2xl lg:border lg:border-[#a28757]/20 lg:bg-[#FAF8F3] lg:p-6 lg:shadow-[0_24px_50px_-30px_rgba(17,30,70,0.5)]`}
          >
            <p className="mb-3 hidden font-inter text-[11px] uppercase tracking-[0.3em] text-[#14171F]/45 lg:block">{w.toc}</p>
            <ol className="home-shell flex gap-2 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-visible lg:px-0">
              {foundationGallery.items.map((it, i) => (
                <li key={i} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => pick(i)}
                    aria-pressed={selected === i}
                    className={`group flex w-full items-baseline gap-3 rounded-full border px-4 py-2 text-left transition-colors lg:rounded-none lg:border-0 lg:border-b lg:px-0 lg:py-3 ${
                      selected === i
                        ? "border-[#111e46] bg-[#111e46] text-white lg:bg-transparent lg:text-[#a28757]"
                        : "border-[#111e46]/15 bg-white text-[#111e46] lg:border-[#111e46]/10 lg:bg-transparent hover:text-[#a28757]"
                    }`}
                  >
                    <span className="font-playfair text-sm tabular-nums opacity-60">{String(i + 1).padStart(2, "0")}</span>
                    <span className="whitespace-nowrap font-kanit text-sm lg:whitespace-normal lg:text-base">{c.gallery.items[i]?.caption ?? it.caption}</span>
                  </button>
                </li>
              ))}
            </ol>
          </motion.nav>

          {/* Spotlight */}
          <AnimatePresence>
            {item && itemCopy && (
              <motion.article
                key={selected}
                initial={{ opacity: 0, scale: 0.8, y: 40 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                transition={{ duration: 0.55, ease: luxEase }}
                className="absolute left-1/2 top-[54%] z-30 w-[min(88vw,26rem)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl bg-white shadow-[0_40px_80px_-30px_rgba(17,30,70,0.6)] lg:left-[calc(50%-9rem)]"
              >
                <div className="relative aspect-[4/3]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.src} alt={itemCopy.caption} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    aria-label={w.close}
                    className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-[#111e46] hover:bg-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="p-5 sm:p-6">
                  <p className="font-sarabun text-xs text-[#a28757]">{itemCopy.place}</p>
                  <h3 className="mt-1 font-kanit text-xl text-[#111e46]">{itemCopy.caption}</h3>
                  <p className="mt-1 font-playfair text-2xl text-[#111e46] tabular-nums">
                    {item.amount.toLocaleString("en-US")} <span className="font-sarabun text-sm text-[#14171F]/50">{c.impact.baht}</span>
                  </p>
                  {pillarCopy && <p className="mt-3 font-sarabun text-sm leading-relaxed text-[#14171F]/65">{pillarCopy.desc}</p>}
                  <a href="#initiatives" className="group mt-4 inline-flex items-center gap-2 font-kanit text-sm text-[#111e46]">
                    <span className="border-b border-[#C8A96A] pb-0.5">{w.readMore}</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                  </a>
                </div>
              </motion.article>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

function WallTile({
  i,
  shot,
  morph,
  progress,
  dim,
  onPick,
  label,
}: {
  i: number;
  shot: ActivityShot;
  morph: MotionValue<number>;
  progress: MotionValue<number>;
  dim: boolean;
  onPick?: () => void;
  label: string;
}) {
  const transform = useTransform([morph, progress], ([m, p]: number[]) => {
    const pan = (p - 0.75) * -14; // the settled wall still drifts a little
    const wallA = (i - (N - 1) / 2) * WALL_STEP + pan;
    const tunnelA = (i * 360) / N + p * 260;
    const diff = ((((tunnelA - wallA) % 360) + 540) % 360) - 180; // shortest turn
    const a = wallA + diff * (1 - m);
    const r = lerp(TUNNEL_R, WALL_R, m);
    const z = lerp(0, WALL_R - WALL_PUSH, m);
    return `translateZ(${z}px) rotateY(${a}deg) translateZ(${-r}px)`;
  });

  return (
    <motion.div style={{ transform }} className="absolute -left-[140px] -top-[200px] h-[400px] w-[280px] [backface-visibility:hidden]">
      <motion.button
        type="button"
        tabIndex={-1}
        aria-label={label}
        onClick={onPick}
        animate={{ opacity: dim ? 0.22 : 1, scale: dim ? 0.96 : 1 }}
        whileHover={onPick ? { scale: 1.03 } : undefined}
        transition={{ duration: 0.45, ease: luxEase }}
        className={`block h-full w-full overflow-hidden rounded-xl border-4 border-white bg-[#F1EADC] shadow-[0_24px_50px_-28px_rgba(17,30,70,0.6)] ${onPick ? "cursor-pointer" : "cursor-default"}`}
      >
        <ShotImage shot={shot} />
      </motion.button>
    </motion.div>
  );
}
