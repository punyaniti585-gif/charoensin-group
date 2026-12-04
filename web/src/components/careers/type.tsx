"use client";

import React, { useEffect, useRef, useState } from "react";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import { useT } from "@/i18n";

/* Careers typography + text motion. Everything moves with transform /
   opacity only and falls back to a plain fade under reduced motion. */

export const EASE = [0.16, 1, 0.3, 1] as const;

/** Section label: gold rule + small caps ("OPEN POSITIONS") */
export function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return (
    <p
      className={`flex items-center gap-3 font-inter text-sm font-semibold uppercase tracking-[0.2em] ${
        light ? "text-[#E2CB9A]" : "text-[#9A7B3C]"
      }`}
    >
      <span aria-hidden className="h-px w-8 bg-[#C8A96A]" />
      {children}
    </p>
  );
}

/** One line sliding up out of its own clip box — on mount, or when scrolled into view */
export function MaskLine({
  children,
  delay = 0,
  onMount = false,
}: {
  children: React.ReactNode;
  delay?: number;
  onMount?: boolean;
}) {
  const reduce = useReducedMotion();
  // Watch the clip box, not the moving line: the line starts fully clipped,
  // so an observer on it would never see it enter the viewport.
  const box = useRef<HTMLSpanElement>(null);
  const inView = useInView(box, { once: true, margin: "-60px" });
  const from = reduce ? { opacity: 0 } : { y: "110%" };
  const to = reduce ? { opacity: 1 } : { y: 0 };
  return (
    <span ref={box} className="block overflow-hidden pb-[0.14em]">
      <motion.span
        className="block will-change-transform"
        initial={from}
        animate={onMount || inView ? to : from}
        transition={{ duration: reduce ? 0.2 : 0.95, delay: reduce ? 0 : delay, ease: EASE }}
      >
        {children}
      </motion.span>
    </span>
  );
}

/** Section header: eyebrow fades up, then the title rises out of its mask */
export function SectionHeading({
  id,
  eyebrow,
  children,
  light = false,
}: {
  id: string;
  eyebrow: string;
  children: React.ReactNode;
  light?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <div>
      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: reduce ? 0.2 : 0.6, ease: EASE }}
      >
        <Eyebrow light={light}>{eyebrow}</Eyebrow>
      </motion.div>
      <h2
        id={id}
        className={`mt-3 font-kanit text-3xl font-semibold leading-[1.2] sm:text-4xl ${light ? "text-white" : "text-[#111e46]"}`}
      >
        <MaskLine delay={0.12}>{children}</MaskLine>
      </h2>
    </div>
  );
}

/** Champagne-gold gradient text (static fill — nothing animates the gradient) */
export function GoldText({ children }: { children: React.ReactNode }) {
  return (
    <span className="bg-gradient-to-r from-[#C8A96A] via-[#F3E3B8] to-[#C8A96A] bg-clip-text text-transparent">{children}</span>
  );
}

/** Number that counts up from 0 the first time it is on screen */
export function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!inView || reduce) return;
    const controls = animate(0, value, {
      duration: 1.1,
      ease: EASE,
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, value, reduce]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {reduce && inView ? value : shown}
    </span>
  );
}

/** "รับสมัครด่วน" — amber→orange pill with a pinging dot (Option A) */
export function UrgentBadge({ size = "md" }: { size?: "md" | "lg" }) {
  const { t } = useT();
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 rounded-full bg-gradient-to-r from-[#FBBF24] to-[#F97316] font-kanit font-semibold text-[#3B1D02] ${
        size === "lg" ? "px-4 py-1.5 text-sm" : "px-3 py-1 text-[13px]"
      }`}
    >
      <PingDot className="text-[#7C2D12]" />
      {t("รับสมัครด่วน")}
    </span>
  );
}

export function PingDot({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`relative flex h-2 w-2 ${className}`}>
      <span className="absolute inline-flex h-full w-full rounded-full bg-current opacity-75 motion-safe:animate-ping" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-current" />
    </span>
  );
}
