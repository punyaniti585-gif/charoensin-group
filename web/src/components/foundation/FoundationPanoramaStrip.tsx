"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { activityShots, type ActivityShot } from "@/data/foundation-data";
import { useFoundationCopy } from "@/i18n";
import { Reveal, fadeUp } from "@/components/home/motion";
import ShotImage from "./ShotImage";

const GAP = 18;

/**
 * Panoramic curved strip (V.2): the activity photos run sideways as the page
 * scrolls, and each one turns (rotateY) and recedes by how far it sits from
 * the centre of the screen — a concave, panoramic band.
 * transform / opacity only; reduced motion = a plain scrollable row.
 */
export default function FoundationPanoramaStrip() {
  const c = useFoundationCopy();
  const reduce = !!useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const [vw, setVw] = useState(1440);
  const tile = vw < 640 ? 180 : 260;

  useEffect(() => {
    const on = () => setVw(window.innerWidth);
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const stripW = activityShots.length * (tile + GAP);
  const x = useTransform(scrollYProgress, [0, 1], [vw * 0.15, -(stripW - vw * 0.85)]);

  return (
    <section ref={ref} aria-labelledby="foundation-strip-title" className="overflow-hidden bg-white py-16 sm:py-24">
      <Reveal className="home-shell">
        <motion.p variants={fadeUp} className="inline-flex items-center gap-3 font-inter text-[11px] font-medium uppercase tracking-[0.3em] text-[#a28757]">
          <span aria-hidden className="h-px w-8 bg-[#a28757]" />
          {c.wall.eyebrow}
        </motion.p>
        <motion.h2 variants={fadeUp} id="foundation-strip-title" className="mt-4 font-kanit text-3xl font-normal tracking-tight text-[#111e46] sm:text-4xl">
          {c.wall.title}
        </motion.h2>
      </Reveal>

      <div className={`mt-12 [perspective:1100px] ${reduce ? "overflow-x-auto" : ""}`}>
        <motion.div style={reduce ? undefined : { x }} className="flex w-max py-6 [transform-style:preserve-3d]">
          {activityShots.map((s, i) => (
            <StripTile
              key={i}
              i={i}
              shot={s}
              x={x}
              vw={vw}
              tile={tile}
              reduce={reduce}
              caption={c.gallery.items[s.item]?.caption ?? ""}
            />
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function StripTile({
  i,
  shot,
  x,
  vw,
  tile,
  reduce,
  caption,
}: {
  i: number;
  shot: ActivityShot;
  x: MotionValue<number>;
  vw: number;
  tile: number;
  reduce: boolean;
  caption: string;
}) {
  const transform = useTransform(x, (xv) => {
    const off = (xv + i * (tile + GAP) + tile / 2 - vw / 2) / (vw / 2); // -1 … 1 across the screen
    const t = Math.max(-1.4, Math.min(1.4, off));
    return `rotateY(${-t * 34}deg) translateZ(${Math.abs(t) * 90}px)`;
  });
  return (
    <motion.figure style={{ width: tile, marginRight: GAP, transform: reduce ? undefined : transform }} className="shrink-0">
      <div className="aspect-[3/4] overflow-hidden rounded-xl bg-[#F1EADC] shadow-[0_24px_40px_-26px_rgba(17,30,70,0.55)]">
        <ShotImage shot={shot} alt={caption} />
      </div>
      <figcaption className="mt-3 truncate font-kanit text-sm text-[#111e46]">{caption}</figcaption>
    </motion.figure>
  );
}
