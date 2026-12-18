"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
  type Variants,
} from "framer-motion";
import { VISION_IMAGE, useAboutContent } from "@/lib/about-content";
import { WRAP } from "./layout";

/* ==========================================================================
   Vision — pop-out arch (after the V.2 vision view)
   --------------------------------------------------------------------------
   Left: a top-rounded arch with a thin champagne line on warm cream; the
   background-removed figures stand in it and their heads and shoulders rise
   above the curve (/img/about/vision-cutout.webp: the arch interior is part
   of the cut-out, the area above it is transparent).
   Motion (transform / opacity only, off with reduced motion):
     • entrance: arch scales in, then the figures rise (y 28 → 0)
     • idle: a slow float (±6px, 6s loop)
     • pointer: figures follow ±12/8px, the arch half as much, the copy drifts
       the other way (fine pointers only, spring-smoothed)
     • scroll: the figures drift up a little faster than the arch as the
       section passes
   ========================================================================== */

const EASE = [0.16, 1, 0.3, 1] as const;

function usePointerParallax(ref: React.RefObject<HTMLElement | null>) {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 80, damping: 18, mass: 0.7 });
  const sy = useSpring(my, { stiffness: 80, damping: 18, mass: 0.7 });

  useEffect(() => {
    const el = ref.current;
    if (!el || reduce || !window.matchMedia("(pointer: fine)").matches) return;
    let frame = 0;
    let last: PointerEvent | null = null;
    const apply = () => {
      frame = 0;
      if (!last || !ref.current) return;
      const r = ref.current.getBoundingClientRect();
      mx.set((last.clientX - r.left) / r.width - 0.5);
      my.set((last.clientY - r.top) / r.height - 0.5);
    };
    const move = (e: PointerEvent) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const leave = () => {
      last = null;
      mx.set(0);
      my.set(0);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [ref, reduce, mx, my]);

  return { sx, sy };
}

const useLayer = (v: MotionValue<number>, px: number) => useTransform(v, (n) => n * px);

export default function VisionAndMission() {
  const reduce = useReducedMotion();
  const about = useAboutContent();
  const { copy } = about;
  const v = copy.vision;
  const ref = useRef<HTMLElement>(null);

  const { sx, sy } = usePointerParallax(ref);
  const figX = useLayer(sx, 24);
  const figY = useLayer(sy, 16);
  const archX = useLayer(sx, 12);
  const archY = useLayer(sy, 8);
  const txtX = useLayer(sx, -16);
  const txtY = useLayer(sy, -8);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const figScroll = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [36, -36]);
  const archScroll = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [16, -16]);

  const d = (n: number) => (reduce ? 0 : n);
  const backdrop: Variants = {
    hidden: { opacity: 0, scale: reduce ? 1 : 0.94 },
    show: { opacity: 1, scale: 1, transition: { duration: 1, ease: EASE } },
  };
  const figure: Variants = {
    hidden: { opacity: 0, y: d(28), scale: reduce ? 1 : 0.97 },
    show: { opacity: 1, y: 0, scale: 1, transition: { duration: 1.1, delay: d(0.35), ease: EASE } },
  };
  const fadeUp = (delay: number): Variants => ({
    hidden: { opacity: 0, y: d(20) },
    show: { opacity: 1, y: 0, transition: { duration: 0.9, delay: d(delay), ease: EASE } },
  });
  const rule = (delay: number): Variants => ({
    hidden: { opacity: 0, scaleX: reduce ? 1 : 0 },
    show: { opacity: 1, scaleX: 1, transition: { duration: 0.8, delay: d(delay), ease: EASE } },
  });

  return (
    <motion.section
      ref={ref}
      id="vision"
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.3 }}
      className="relative w-full py-14 md:py-20 scroll-mt-28"
    >
      <div className={`${WRAP} grid items-center gap-12 lg:grid-cols-2 lg:gap-16 xl:gap-24`}>
        {/* ---- Arch + pop-out figures ---- */}
        <div className="relative mx-auto aspect-[760/823] w-full max-w-[400px] sm:max-w-[440px] lg:max-w-[560px] lg:w-[min(100%,62vh)]">
          {/* arch: thin champagne line around a warm-cream panel */}
          <motion.div style={{ x: archX, y: archY }} className="absolute inset-0 will-change-transform" aria-hidden>
            <motion.div style={{ y: archScroll }} className="absolute inset-0">
              <motion.div variants={backdrop} className="absolute inset-x-[1.5%] bottom-0 top-[30.5%] origin-bottom">
                <div className="absolute inset-0 rounded-t-full bg-[#F1E9D8]" />
                <div className="absolute -inset-2.5 rounded-t-full border border-[#C8A96A] sm:-inset-3.5" />
              </motion.div>
            </motion.div>
          </motion.div>

          {/* figures: pointer → scroll → idle float → entrance */}
          <motion.div style={{ x: figX, y: figY }} className="absolute inset-0 will-change-transform">
            <motion.div style={{ y: figScroll }} className="absolute inset-0">
              <motion.div
                className="absolute inset-0"
                animate={reduce ? undefined : { y: [0, -6, 0] }}
                transition={reduce ? undefined : { duration: 6, ease: "easeInOut", repeat: Infinity }}
              >
                <motion.div variants={figure} className="absolute inset-0 origin-bottom">
                  <Image src={about.images.vision ?? VISION_IMAGE} alt={v.imageAlt} fill loading="eager" sizes="(min-width: 1024px) 560px, 90vw" className="object-contain object-bottom" />
                </motion.div>
              </motion.div>
            </motion.div>
            <motion.span
              variants={fadeUp(0.8)}
              className="absolute right-0 top-[31%] z-10 rounded-full bg-[#17295e]/90 px-3 py-1 font-kanit text-sm tracking-wide text-[#E4CC94] sm:text-sm"
            >
              {v.aiBadge}
            </motion.span>
          </motion.div>
        </div>

        {/* ---- Copy (drifts opposite to the pointer) ---- */}
        <motion.div style={{ x: txtX, y: txtY }} className="max-w-xl will-change-transform lg:max-w-none">
          <motion.div variants={fadeUp(0.55)} className="flex items-center gap-4">
            <motion.span variants={rule(0.6)} className="h-px w-12 origin-left bg-[#C8A96A]" aria-hidden />
            <span className="font-kanit text-sm font-medium uppercase tracking-[0.32em] text-[#7D6532]">{v.kicker}</span>
          </motion.div>
          <motion.h2
            variants={fadeUp(0.68)}
            className="mt-4 font-kanit text-4xl font-semibold leading-tight tracking-tight text-[#17295e] sm:text-5xl lg:text-6xl"
          >
            {v.title}
          </motion.h2>
          <motion.span variants={rule(0.82)} className="mt-6 block h-[2px] w-20 origin-left bg-[#C8A96A]" aria-hidden />
          <motion.p
            variants={fadeUp(0.92)}
            className="mt-6 font-sarabun text-lg leading-[1.8] text-[#5C564E] sm:text-xl lg:text-2xl whitespace-pre-line"
          >
            {v.lead}
          </motion.p>
        </motion.div>
      </div>
    </motion.section>
  );
}
