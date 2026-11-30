"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, type MotionValue } from "framer-motion";
import { luxEase } from "./motion";

/**
 * Gold value-chain network behind the hero cards 01–05.
 * Drawn in real pixels (measured), so the r=3 light dots stay round.
 * Outer loop links an outer edge of every card (01→02→03→05→04→01);
 * short connectors run through the gaps between neighbouring cards.
 * Dots travel the loop with SVG animateMotion (a transform), hidden for
 * reduced motion. Card slots (percent) must match SLOTS in HeroStage3D.
 */
export default function ValueChainLines({
  reduce,
  opacity,
}: {
  reduce: boolean;
  /** Scroll-linked fade */
  opacity: MotionValue<number>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setSize({ w: Math.round(width), h: Math.round(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  let loop = "";
  let links: string[] = [];
  let nodes: [number, number][] = [];
  if (size) {
    const { w, h } = size;
    const p = (x: number, y: number) => `${((x / 100) * w).toFixed(1)} ${((y / 100) * h).toFixed(1)}`;
    const xy = (x: number, y: number): [number, number] => [(x / 100) * w, (y / 100) * h];
    // card outer edge points: 01 left, 02 top, 03 right, 05 bottom, 04 bottom
    loop = [
      `M ${p(0, 25.5)}`,
      `C ${p(-5, 6)} ${p(28, -8)} ${p(50, 0)}`,
      `C ${p(72, -8)} ${p(105, 6)} ${p(100, 25.5)}`,
      `C ${p(107, 58)} ${p(90, 108)} ${p(67.25, 100)}`,
      `C ${p(58, 105)} ${p(42, 103)} ${p(32.75, 97)}`,
      `C ${p(12, 106)} ${p(-7, 58)} ${p(0, 25.5)}`,
      "Z",
    ].join(" ");
    links = [
      `M ${p(31, 25.5)} C ${p(33, 25.5)} ${p(32.5, 22.5)} ${p(34.5, 22.5)}`, // 01–02
      `M ${p(65.5, 22.5)} C ${p(67.5, 22.5)} ${p(67, 25.5)} ${p(69, 25.5)}`, // 02–03
      `M ${p(15.5, 48)} C ${p(15.5, 51)} ${p(24, 50)} ${p(26, 52)}`, // 01–04
      `M ${p(50, 45)} C ${p(50, 48)} ${p(50, 50)} ${p(50, 53.5)}`, // 02 → 04/05
      `M ${p(84.5, 48)} C ${p(84.5, 52)} ${p(76, 52)} ${p(74, 55)}`, // 03–05
      `M ${p(48.25, 74.5)} C ${p(50, 74.5)} ${p(50, 77.5)} ${p(51.75, 77.5)}`, // 04–05
    ];
    nodes = [xy(0, 25.5), xy(50, 0), xy(100, 25.5), xy(67.25, 100), xy(32.75, 97)];
  }

  return (
    <motion.div ref={ref} aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ opacity, transform: "translateZ(-40px)" }}>
      {size && (
        <svg width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`} className="absolute inset-0 overflow-visible" fill="none">
          <motion.path
            d={loop}
            stroke="#C8A96A"
            strokeOpacity={0.32}
            strokeWidth={1.25}
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 2.2, delay: 0.6, ease: luxEase }}
          />
          {links.map((d, i) => (
            <motion.path
              key={i}
              d={d}
              stroke="#C8A96A"
              strokeOpacity={0.25}
              strokeWidth={1}
              strokeDasharray="3 4"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 1.6 + i * 0.1 }}
            />
          ))}
          {nodes.map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={5} stroke="#C8A96A" strokeOpacity={0.45} strokeWidth={1} fill="#FAF8F3" />
              <circle cx={x} cy={y} r={1.8} fill="#C8A96A" fillOpacity={0.7} />
            </g>
          ))}
          {!reduce &&
            [0, 1, 2].map((i) => (
              <circle key={i} r={3} fill="#C8A96A" opacity={0.85}>
                <animateMotion dur="18s" repeatCount="indefinite" begin={`${-i * 6}s`} path={loop} />
              </circle>
            ))}
        </svg>
      )}
    </motion.div>
  );
}
