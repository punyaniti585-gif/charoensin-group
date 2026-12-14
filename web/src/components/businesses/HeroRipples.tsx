"use client";

import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";

/**
 * Water-droplet ripples behind the /businesses hero (option B).
 * - Ambient: a drop lands every ~3.5s at a random spot in an empty zone.
 * - Click: the hero calls `drop(x, y)` (px inside the hero) on empty space.
 * Each drop = 3 concentric rings (gold 60%, gold 35%, navy 15%) + a soft
 * impact glow; transform: scale() + opacity only. At most 8 drops live at
 * once; finished drops remove themselves. Disabled for reduced motion.
 */

const MAX_DROPS = 8;
const AMBIENT_EVERY = 3500;
const RING = 120; // px, scaled up to ~2.4–3.2×

const RINGS = [
  { border: "1.5px solid rgba(200,169,106,0.6)", scale: 2.4, delay: 0 },
  { border: "1px solid rgba(200,169,106,0.35)", scale: 2.8, delay: 0.16 },
  { border: "1px solid rgba(30,58,138,0.15)", scale: 3.2, delay: 0.32 },
];

/** Empty background zones (percent of the hero box) for ambient drops */
const ZONES = [
  { x: [3, 36], y: [78, 95] }, // under the CTA buttons
  { x: [38, 50], y: [6, 30] }, // gap between text and cards, top
  { x: [38, 50], y: [70, 94] }, // gap between text and cards, bottom
  { x: [55, 95], y: [88, 97] }, // under the cards
  { x: [3, 30], y: [4, 16] }, // above the eyebrow
];

type Drop = { id: number; x: number; y: number; ambient: boolean };

export type HeroRipplesHandle = { drop: (x: number, y: number) => void };

const HeroRipples = forwardRef<HeroRipplesHandle, { enabled: boolean }>(function HeroRipples({ enabled }, ref) {
  const boxRef = useRef<HTMLDivElement>(null);
  const inView = useInView(boxRef);
  const [drops, setDrops] = useState<Drop[]>([]);
  const nextId = useRef(0);

  const add = useCallback((x: number, y: number, ambient: boolean) => {
    setDrops((list) => [...list, { id: nextId.current++, x, y, ambient }].slice(-MAX_DROPS));
  }, []);
  const remove = useCallback((id: number) => setDrops((list) => list.filter((d) => d.id !== id)), []);

  useImperativeHandle(ref, () => ({ drop: (x, y) => enabled && add(x, y, false) }), [enabled, add]);

  // Ambient drops only while the hero is on screen
  useEffect(() => {
    if (!enabled || !inView) return;
    const tick = () => {
      const box = boxRef.current;
      if (!box || document.hidden) return;
      const z = ZONES[Math.floor(Math.random() * ZONES.length)];
      const rand = (r: number[]) => r[0] + Math.random() * (r[1] - r[0]);
      add((rand(z.x) / 100) * box.clientWidth, (rand(z.y) / 100) * box.clientHeight, true);
    };
    const first = window.setTimeout(tick, 900);
    const id = window.setInterval(tick, AMBIENT_EVERY);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [enabled, inView, add]);

  return (
    <div ref={boxRef} aria-hidden="true" className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
      {enabled &&
        drops.map((d) => (
          <span key={d.id} className="absolute" style={{ left: d.x, top: d.y }}>
            {/* impact glow */}
            <motion.span
              className="absolute rounded-full"
              style={{
                width: 80,
                height: 80,
                left: -40,
                top: -40,
                background: "radial-gradient(circle, rgba(200,169,106,0.35) 0%, transparent 70%)",
              }}
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: 1.6, opacity: 0 }}
              transition={{ duration: 0.9, ease: "easeOut" }}
            />
            {RINGS.map((r, i) => (
              <motion.span
                key={i}
                className="absolute rounded-full will-change-transform"
                style={{ width: RING, height: RING, left: -RING / 2, top: -RING / 2, border: r.border }}
                initial={{ scale: 0.1, opacity: d.ambient ? 0.75 : 1 }}
                animate={{ scale: r.scale, opacity: 0 }}
                transition={{ duration: d.ambient ? 3 : 1.3, delay: r.delay, ease: [0.22, 1, 0.36, 1] }}
                onAnimationComplete={i === RINGS.length - 1 ? () => remove(d.id) : undefined}
              />
            ))}
          </span>
        ))}
    </div>
  );
});

export default HeroRipples;
