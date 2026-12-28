"use client";

import React from "react";
import Image from "next/image";
import { MotionConfig, motion, useReducedMotion } from "framer-motion";
import { visionAndMissionData } from "@/data/about-data";
import PopPortrait from "./PopPortrait";
import { useAboutContent } from "@/lib/about-content";
import { csgEase } from "@/components/ui/MotionWrapper";
import { Quote } from "lucide-react";

/** Letter: title, gold rule, then each paragraph and hairline, one after another.
    Each starts when it comes into view (so on phones they follow the reader). */
const once = { once: true, amount: "some", margin: "0px 0px -8% 0px" } as const;
const reveal = (i: number) => ({
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: once,
  transition: { duration: 1.1, delay: 0.15 + i * 0.14, ease: csgEase },
});
const draw = (i: number) => ({
  initial: { scaleX: 0, opacity: 0 },
  whileInView: { scaleX: 1, opacity: 1 },
  viewport: once,
  transition: { duration: 1.4, delay: 0.15 + i * 0.14, ease: csgEase },
});

const WRITE_EASE = [0.65, 0, 0.35, 1] as const;

function Signature({ src, alt, reduce }: { src: string; alt: string; reduce: boolean }) {
  const dur = 2.2;
  return (
    <motion.div
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.8 }}
      className="relative mt-3 h-16 w-44 overflow-hidden"
    >
      {/* window slides from −100% to 0 … */}
      <motion.div
        className="absolute inset-0 overflow-hidden"
        variants={{ hidden: { x: reduce ? "0%" : "-100%" }, show: { x: "0%", transition: { duration: reduce ? 0 : dur, delay: 0.3, ease: WRITE_EASE } } }}
      >
        {/* … while the image slides from +100% to 0, so it stays put and is uncovered left → right */}
        <motion.div
          className="absolute inset-0"
          variants={{ hidden: { x: reduce ? "0%" : "100%" }, show: { x: "0%", transition: { duration: reduce ? 0 : dur, delay: 0.3, ease: WRITE_EASE } } }}
        >
          <Image src={src} alt={alt} fill sizes="176px" className="object-contain" />
        </motion.div>
      </motion.div>
      {/* gold pen nib riding the writing edge (always in the markup, so it matches
          the static HTML; never shown with reduced motion) */}
        <motion.span
          aria-hidden
          className="absolute left-0 top-1/2 -mt-1 h-2 w-2 rounded-full bg-[#C8A96A] shadow-[0_0_0_3px_rgba(200,169,106,0.25)]"
          variants={{
            hidden: { x: 0, opacity: 0 },
            show: reduce ? { opacity: 0 } : {
              x: [0, 176],
              opacity: [0, 1, 1, 0],
              transition: { duration: dur, delay: 0.3, ease: WRITE_EASE, opacity: { duration: dur, delay: 0.3, times: [0, 0.08, 0.9, 1] } },
            },
          }}
        />
    </motion.div>
  );
}

export default function ChairmanMessage() {
  const shouldReduceMotion = useReducedMotion();
  const { chairmanMessage: cmData } = visionAndMissionData;
  const about = useAboutContent();
  const chairmanMessage = {
    ...cmData,
    ...about.copy.chairman,
    image: about.images.chairmanPhoto ?? cmData.image,
    signature: about.images.chairmanSignature ?? cmData.signature,
  };

  return (
    <MotionConfig reducedMotion="user">
    <section
      id="chairman"
      className="relative w-full pt-4 md:pt-6 pb-12 md:pb-16 overflow-hidden scroll-mt-28"
    >
      {/* Decorative Gold Radial Glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-radial from-[#C8A96A]/10 via-transparent to-transparent blur-3xl" />
      </div>

      <div className="relative mx-auto w-full max-w-[1440px] px-6 lg:px-14">
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: csgEase }}
          className="relative rounded-3xl bg-gradient-to-br from-[#FAF7F2] via-white to-[#F7F1E7] border-2 border-[#C8A96A]/60 p-6 sm:p-10 lg:p-12 shadow-[0_18px_50px_rgba(107,90,58,0.12)] overflow-hidden"
        >
          {/* Subtle Inner Golden Border Outline */}
          <div className="absolute inset-2.5 sm:inset-3.5 rounded-[22px] border border-[#C8A96A]/25 pointer-events-none" />

          {/* Luxury Watermark Quote Icon */}
          <Quote className="absolute -bottom-6 -right-6 w-40 h-40 text-[#C8A96A]/10 pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left: Chairman Portrait with Gold Ring Frame & Signature */}
            <div className="lg:col-span-4 flex flex-col items-center text-center">
              {/* Pop-out portrait (head rises above the beige disc), as the board cards */}
              <PopPortrait
                src={chairmanMessage.image}
                alt={chairmanMessage.name}
                className="w-44 sm:w-48 lg:w-52 mb-4"
                sizes="(max-width: 640px) 176px, 208px"
                eager
              />

              <h3 className="text-xl sm:text-2xl font-bold font-kanit text-[#17295e]">
                {chairmanMessage.name}
              </h3>
              <span className="text-sm font-kanit font-medium text-[#6B5A3A] mt-0.5">
                {chairmanMessage.role}
              </span>

              {/* Signature "written live": on first view it is revealed left → right
                  (an overflow window slides in while the image counter-slides, so
                  only transform changes) with a small gold pen nib travelling along.
                  Reduced motion: shown at once. */}
              <Signature src={chairmanMessage.signature} alt={`ลายเซ็น ${chairmanMessage.name}`} reduce={!!shouldReduceMotion} />
            </div>

            {/* Right: Chairman's Letter Body (Clean Title without tag badge) */}
            <div className="lg:col-span-8 space-y-4">
              <motion.h3 {...reveal(0)} className="text-2xl sm:text-3xl lg:text-4xl font-bold font-kanit text-[#17295e] leading-snug tracking-tight">
                {chairmanMessage.title}
              </motion.h3>
              <motion.div aria-hidden {...draw(1)} className="origin-left w-16 h-1 bg-gradient-to-r from-[#C8A96A] to-[#E6C786] rounded-full mb-4" />

              <div className="space-y-3.5 text-[15px] sm:text-base font-sarabun text-[#5C564E] leading-relaxed">
                {chairmanMessage.paragraphs.map((p, idx) => (
                  <React.Fragment key={`chair-p-${idx}`}>
                    {idx > 0 && <motion.div aria-hidden {...draw(1 + idx * 2)} className="h-px origin-left bg-[#C8A96A]/40" />}
                    <motion.p {...reveal(2 + idx * 2)} className="whitespace-pre-line">{p}</motion.p>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
    </MotionConfig>
  );
}
