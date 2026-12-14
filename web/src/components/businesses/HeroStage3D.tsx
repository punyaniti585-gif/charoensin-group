"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import type { BusinessPageData } from "@/data/businesses-data";
import { luxEase } from "./motion";
import ValueChainLines from "./ValueChainLines";

/** Max pointer tilt (deg) on a hovered card */
const POINTER_TILT = 6;

/** Smooth-scroll to a business group section (instant for reduced motion) */
function scrollToGroup(e: React.MouseEvent, id: string, reduce: boolean) {
  const target = document.getElementById(id);
  if (!target) return;
  e.preventDefault();
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", `#${id}`);
}

/** Champagne glow drifting slowly behind the cards (translate only) */
function AmbientGlow({ reduce, className = "" }: { reduce: boolean; className?: string }) {
  return (
    <motion.div
      aria-hidden="true"
      className={`absolute pointer-events-none rounded-full will-change-transform ${className}`}
      style={{ background: "radial-gradient(circle, rgba(200,169,106,0.14) 0%, transparent 70%)" }}
      animate={reduce ? undefined : { x: [0, 40, -30, 0], y: [0, -30, 20, 0] }}
      transition={{ duration: 22, ease: "easeInOut", repeat: Infinity }}
    />
  );
}

type Tile = BusinessPageData["hero"]["tiles"][number];

/**
 * Desktop slots — brick layout that reads in order:
 *   01 · 02 · 03   (top row)
 *     04 · 05      (bottom row, offset half a card)
 * Each card sits a step further forward in depth, so 01→05 also reads as a
 * cascade toward the viewer on the tilted stage.
 */
const SLOTS = [
  { left: "0%", top: "3%", width: "31%", height: "45%", z: 0 }, // 01
  { left: "34.5%", top: "0%", width: "31%", height: "45%", z: 15 }, // 02
  { left: "69%", top: "3%", width: "31%", height: "45%", z: 30 }, // 03
  { left: "17.25%", top: "52%", width: "31%", height: "45%", z: 45 }, // 04
  { left: "51.75%", top: "55%", width: "31%", height: "45%", z: 60 }, // 05
];

/** Stage tilt (deg) — cards counter-rotate to face the viewer on hover */
const TILT_X = 8;
const TILT_Y = -8;

/**
 * Hero 3D perspective cards.
 * - lg+: tilted stage (rotateX 8° / rotateY -8°), cards on staggered Z planes,
 *   glass labels, soft shadows. Hover lifts a card and turns it upright.
 *   Scrolling slides the cards up diagonally and adds a slight twist,
 *   staggered 01→05 (transform/opacity only).
 * - <lg: flat 2-column grid (no 3D) so nothing overflows on phones.
 */
export default function HeroStage3D({
  tiles,
  progress,
}: {
  tiles: Tile[];
  progress: MotionValue<number>;
}) {
  const reduce = useReducedMotion();
  const stageRotateX = useTransform(progress, [0, 1], [TILT_X, TILT_X + 6]);
  const linesOpacity = useTransform(progress, [0, 0.45], [1, 0]);
  const [active, setActive] = useState<number | null>(null);

  return (
    <>
      {/* ---------- Desktop: 3D stage ---------- */}
      <div
        className="hidden lg:block relative h-[clamp(400px,62vh,600px)]"
        style={{ perspective: "1800px", perspectiveOrigin: "60% 40%" }}
      >
        <AmbientGlow reduce={!!reduce} className="-inset-[18%]" />
        <motion.div
          className="absolute inset-0"
          style={{
            transformStyle: "preserve-3d",
            rotateX: reduce ? TILT_X : stageRotateX,
            rotateY: TILT_Y,
          }}
        >
          <ValueChainLines reduce={!!reduce} opacity={linesOpacity} />
          {tiles.map((tile, i) => (
            <StageCard
              key={tile.groupId + i}
              tile={tile}
              index={i}
              progress={progress}
              reduce={!!reduce}
              active={active === i}
              dimmed={active !== null && active !== i}
              onActive={(on) => setActive((cur) => (on ? i : cur === i ? null : cur))}
            />
          ))}
        </motion.div>
      </div>

      {/* ---------- Mobile / tablet: flat grid ---------- */}
      <div className="lg:hidden relative grid grid-cols-2 gap-3">
        <AmbientGlow reduce={!!reduce} className="-inset-[10%]" />
        {tiles.map((tile, i) => (
          <motion.a
            key={tile.groupId + i}
            href={`#${tile.groupId}`}
            onClick={(e) => scrollToGroup(e, tile.groupId, !!reduce)}
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 + i * 0.08, ease: luxEase }}
            className={`group relative overflow-hidden rounded-2xl border border-[#CCA369]/30 bg-[#E9DFCC] shadow-[0_10px_24px_rgba(107,90,58,0.14)] ${
              i === 0 ? "col-span-2 aspect-[16/9]" : "aspect-[4/3]"
            }`}
          >
            <CardFace tile={tile} sizes="(max-width: 1024px) 50vw, 1px" compact={i !== 0} />
          </motion.a>
        ))}
      </div>
    </>
  );
}

function StageCard({
  tile,
  index,
  progress,
  reduce,
  active,
  dimmed,
  onActive,
}: {
  tile: Tile;
  index: number;
  progress: MotionValue<number>;
  reduce: boolean;
  active: boolean;
  dimmed: boolean;
  onActive: (on: boolean) => void;
}) {
  const slot = SLOTS[index];
  const hover = active;
  const setHover = onActive;
  const [entered, setEntered] = useState(false);

  // Pointer tilt: -0.5…0.5 across the card → ±POINTER_TILT deg, sprung
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const spring = { stiffness: 180, damping: 20, mass: 0.6 };
  const tiltY = useSpring(useTransform(px, [-0.5, 0.5], [-POINTER_TILT, POINTER_TILT]), spring);
  const tiltX = useSpring(useTransform(py, [-0.5, 0.5], [POINTER_TILT, -POINTER_TILT]), spring);
  const onPointerMove = (e: React.PointerEvent) => {
    if (reduce || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const resetTilt = () => {
    px.set(0);
    py.set(0);
  };

  // Scroll-linked diagonal slide-up + twist, staggered by index
  const start = index * 0.05;
  const end = 0.75 + index * 0.05;
  const y = useTransform(progress, [start, end], [0, -(60 + index * 22)]);
  const x = useTransform(progress, [start, end], [0, -(18 + index * 8)]);
  const rotateZ = useTransform(progress, [start, end], [0, -(1.5 + index * 0.6)]);

  return (
    // Outer: placement + scroll motion
    <motion.div
      className="absolute will-change-transform"
      style={{
        left: slot.left,
        top: slot.top,
        width: slot.width,
        height: slot.height,
        transformStyle: "preserve-3d",
        x: reduce ? 0 : x,
        y: reduce ? 0 : y,
        rotateZ: reduce ? 0 : rotateZ,
        zIndex: hover ? 100 : slot.z,
      }}
    >
      {/* Ambient float: slow 5px bob, staggered per card */}
      <motion.div
        className="w-full h-full"
        style={{ transformStyle: "preserve-3d" }}
        animate={reduce ? undefined : { y: [0, -5, 0] }}
        transition={{ duration: 4.4 + index * 0.15, ease: "easeInOut", repeat: Infinity, delay: index * 0.7 }}
      >
      {/* Pointer tilt layer */}
      <motion.div
        className="w-full h-full"
        style={{ transformStyle: "preserve-3d", rotateX: reduce ? 0 : tiltX, rotateY: reduce ? 0 : tiltY }}
        onPointerMove={onPointerMove}
        onPointerLeave={resetTilt}
      >
      {/* Inner: entrance + hover (lift and turn upright) */}
      <motion.a
        href={`#${tile.groupId}`}
        onClick={(e) => scrollToGroup(e, tile.groupId, reduce)}
        aria-label={`${tile.number} ${tile.group} — ${tile.label}`}
        onHoverStart={() => setHover(true)}
        onHoverEnd={() => setHover(false)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        initial={reduce ? false : { opacity: 0, z: slot.z - 120, y: 40 }}
        animate={
          hover && !reduce
            ? { opacity: 1, z: slot.z + 70, y: -10, rotateX: -TILT_X, rotateY: -TILT_Y, scale: 1.03 }
            : { opacity: dimmed ? 0.78 : 1, z: slot.z, y: 0, rotateX: 0, rotateY: 0, scale: 1 }
        }
        onAnimationComplete={() => setEntered(true)}
        transition={
          hover
            ? { duration: 0.5, ease: luxEase }
            : { duration: entered ? 0.5 : 0.9, ease: luxEase, delay: entered ? 0 : 0.25 + index * 0.12 }
        }
        className={`group block w-full h-full rounded-2xl overflow-hidden border bg-[#E9DFCC] shadow-[0_22px_44px_-20px_rgba(107,90,58,0.45)] transition-colors duration-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CCA369] ${
          hover ? "border-[#CCA369]" : "border-white/50"
        }`}
      >
        <CardFace tile={tile} sizes="(max-width: 1024px) 1px, 22vw" eager flatGlass />
        {/* Gold edge glow — opacity only */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-inset ring-[#C8A96A] shadow-[inset_0_0_24px_rgba(200,169,106,0.55),0_0_28px_rgba(200,169,106,0.55)] transition-opacity duration-500 ${
            hover ? "opacity-100" : "opacity-0"
          }`}
        />
      </motion.a>
      </motion.div>
      </motion.div>
    </motion.div>
  );
}

/** Photo + glass number badge + glass label */
/**
 * flatGlass: inside the moving 3D stage, backdrop-filter would be recomputed
 * on every scroll frame, so the stage uses a tinted (non-blurred) glass.
 */
function CardFace({
  tile,
  sizes,
  compact = false,
  eager = false,
  flatGlass = false,
}: {
  tile: Tile;
  sizes: string;
  compact?: boolean;
  eager?: boolean;
  flatGlass?: boolean;
}) {
  const glass = flatGlass ? "bg-[#0f1b40]/60" : "bg-[#0f1b40]/60 backdrop-blur-md";
  const badgeGlass = flatGlass ? "bg-[#1F1F1F]/70" : "bg-[#1F1F1F]/55 backdrop-blur-md";
  return (
    <>
      <Image
        src={tile.src}
        alt={tile.alt}
        fill
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.06] motion-reduce:transition-none"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0f1b40]/80 via-black/10 to-transparent" />

      {/* Glass number badge */}
      <span className={`absolute top-2.5 left-2.5 inline-flex items-center justify-center min-w-10 h-10 px-2 rounded-full ${badgeGlass} border border-[#E6C786]/70 font-playfair text-base font-semibold text-[#E6C786] shadow-[0_6px_16px_rgba(0,0,0,0.3)]`}>
        {tile.number}
      </span>
      <span className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full ${glass} border border-white/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300`}>
        <ArrowUpRight className="w-4 h-4" />
      </span>

      {/* Glass label */}
      <span
        className={`absolute left-2.5 right-2.5 bottom-2.5 rounded-xl ${glass} border border-white/35 text-white ${
          compact ? "px-2.5 py-1.5" : "px-3 py-2"
        }`}
      >
        <span className={`block font-kanit font-semibold leading-tight drop-shadow ${compact ? "text-sm" : "text-sm"}`}>
          {tile.group}
        </span>
        <span className={`block font-sarabun text-white/85 leading-snug truncate ${compact ? "text-sm" : "text-sm"}`}>
          {tile.label}
        </span>
      </span>
    </>
  );
}
