"use client";

import { motion, useReducedMotion } from "framer-motion";

/**
 * Ratchaphruek (Cassia fistula, the golden shower — Thailand's national
 * flower) as inline SVG: a hanging raceme of five-petal blossoms plus loose
 * drifting flowers. Soft golden-yellow on the navy card; kept to the edges
 * and low in opacity so the copy in the middle stays readable. Motion is
 * transform-only and switches off with reduced motion.
 */

const PETAL = "#F6D365";
const PETAL_EDGE = "#E8B923";

function Blossom({ cx, cy, r, rot = 0, o = 1 }: { cx: number; cy: number; r: number; rot?: number; o?: number }) {
  return (
    <g opacity={o}>
      {[0, 1, 2, 3, 4].map((k) => (
        <ellipse
          key={k}
          cx={cx}
          cy={cy - r * 0.56}
          rx={r * 0.44}
          ry={r * 0.64}
          fill={PETAL}
          fillOpacity={0.62}
          stroke={PETAL_EDGE}
          strokeOpacity={0.7}
          strokeWidth={0.7}
          transform={`rotate(${rot + k * 72} ${cx} ${cy})`}
        />
      ))}
      <circle cx={cx} cy={cy} r={r * 0.17} fill="#C98A12" fillOpacity={0.85} />
      {[0, 1, 2, 3, 4].map((k) => (
        <circle
          key={k}
          cx={cx}
          cy={cy - r * 0.34}
          r={r * 0.045}
          fill="#8A5A0B"
          fillOpacity={0.7}
          transform={`rotate(${k * 72 + 36} ${cx} ${cy})`}
        />
      ))}
    </g>
  );
}

/** One hanging raceme, root at the top centre of a 120 × 340 box */
function Spray({ className, flip = false, delay = 0 }: { className: string; flip?: boolean; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.svg
      aria-hidden
      viewBox="0 0 120 340"
      className={`pointer-events-none absolute ${className}`}
      style={{ transformOrigin: "50% 0%", scaleX: flip ? -1 : 1 }}
      animate={reduce ? undefined : { rotate: [-1.6, 1.8, -1.6] }}
      transition={{ duration: 9, delay, repeat: Infinity, ease: "easeInOut" }}
    >
      {/* branch */}
      <path d="M60 0 C 74 50, 44 110, 62 176 C 70 208, 60 236, 64 262" fill="none" stroke="#B88A2E" strokeOpacity={0.55} strokeWidth={1.6} strokeLinecap="round" />
      {/* leaves */}
      <path d="M62 30 C 82 22 98 30 104 44 C 88 50 72 46 62 30 Z" fill="#7FA36A" fillOpacity={0.35} />
      <path d="M52 84 C 34 78 20 88 16 102 C 32 106 46 100 52 84 Z" fill="#7FA36A" fillOpacity={0.32} />
      {/* blossoms, larger near the root, smaller toward the tip */}
      <Blossom cx={50} cy={64} r={19} rot={8} />
      <Blossom cx={74} cy={112} r={21} rot={30} />
      <Blossom cx={52} cy={150} r={17} rot={-12} />
      <Blossom cx={72} cy={192} r={18} rot={20} />
      <Blossom cx={58} cy={226} r={14} rot={4} />
      <Blossom cx={68} cy={256} r={11} rot={40} o={0.9} />
      {/* buds at the tip */}
      <ellipse cx={62} cy={282} rx={4.6} ry={7} fill={PETAL} fillOpacity={0.55} stroke={PETAL_EDGE} strokeOpacity={0.6} strokeWidth={0.6} />
      <ellipse cx={66} cy={300} rx={3.4} ry={5.2} fill="#9BB87A" fillOpacity={0.5} />
      <ellipse cx={64} cy={314} rx={2.4} ry={3.8} fill="#9BB87A" fillOpacity={0.4} />
    </motion.svg>
  );
}

function Drifter({ className, r, rot, d }: { className: string; r: number; rot: number; d: number }) {
  const reduce = useReducedMotion();
  const s = r * 2 + 6;
  return (
    <motion.svg
      aria-hidden
      viewBox={`0 0 ${s} ${s}`}
      className={`pointer-events-none absolute ${className}`}
      style={{ width: s, height: s }}
      animate={reduce ? undefined : { y: [0, 14, 0], rotate: [rot, rot + 14, rot] }}
      transition={{ duration: d, repeat: Infinity, ease: "easeInOut" }}
    >
      <Blossom cx={s / 2} cy={s / 2} r={r} rot={rot} o={0.8} />
    </motion.svg>
  );
}

export default function RatchaphruekDecor() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* warm golden glow so the navy card feels sunlit, not cold */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_0%,rgba(246,211,101,0.16),transparent_70%),radial-gradient(ellipse_45%_50%_at_100%_100%,rgba(232,185,35,0.12),transparent_70%),radial-gradient(ellipse_45%_50%_at_0%_100%,rgba(232,185,35,0.10),transparent_70%)]" />
      <Spray className="-top-2 -left-3 h-[300px] w-[106px] opacity-60 sm:left-[2%] sm:h-[360px] sm:w-[128px] sm:opacity-90 lg:left-[5%] lg:h-[400px] lg:w-[142px]" delay={0} />
      <Spray className="-top-2 -right-3 h-[250px] w-[88px] opacity-60 sm:right-[2%] sm:h-[320px] sm:w-[114px] sm:opacity-90 lg:right-[6%] lg:h-[370px] lg:w-[132px]" flip delay={2.5} />
      <Drifter className="bottom-[10%] left-[6%] opacity-70 max-sm:hidden" r={14} rot={12} d={11} />
      <Drifter className="bottom-[18%] right-[8%] opacity-70 max-sm:hidden" r={11} rot={-20} d={13} />
      <Drifter className="bottom-[6%] left-[22%] opacity-50" r={8} rot={36} d={10} />
      <Drifter className="bottom-[8%] right-[24%] opacity-50" r={9} rot={6} d={12} />
    </div>
  );
}
