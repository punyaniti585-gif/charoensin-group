"use client";

import React, { useCallback, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll } from "framer-motion";
import { ArrowDown } from "lucide-react";
import type { BusinessPageData } from "@/data/businesses-data";
import { luxEase } from "./motion";
import HeroStage3D from "./HeroStage3D";
import HeroRipples, { type HeroRipplesHandle } from "./HeroRipples";
import AffiliatesMenu, { AffiliatesHeroPanel } from "@/components/common/AffiliatesMenu";
import { useT } from "@/i18n";

type Props = Pick<BusinessPageData, "hero"> & {
  /** Id of the section the CTA scrolls to (stats) */
  ctaTargetId: string;
};

/**
 * Hero — fills the first screen (minus the site header) on desktop:
 *   [ eyebrow · headline · subtitle · CTA | 3D cards 01→05 ]
 * Text motion: gold eyebrow line draws left→right, headline masked
 * slide-up with a soft gold shimmer, subtitle + CTA fade up in sequence.
 */
export default function BusinessHero({ hero, ctaTargetId }: Props) {
  const reduce = useReducedMotion();
  const { t } = useT();
  const sectionRef = useRef<HTMLElement>(null);
  const ripplesRef = useRef<HeroRipplesHandle>(null);
  const affButtonWrap = useRef<HTMLDivElement>(null);
  const affPanelId = useId();
  const [affOpen, setAffOpen] = useState(false);
  const closeAff = useCallback((refocus = false) => {
    setAffOpen(false);
    if (refocus) affButtonWrap.current?.querySelector<HTMLButtonElement>("button[aria-controls]")?.focus();
  }, []);

  // Click on empty hero space → ripple at the pointer (links / buttons keep working)
  const onHeroClick = (e: React.MouseEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("a, button, [role=button], input, select, textarea")) return;
    const box = sectionRef.current?.getBoundingClientRect();
    if (box) ripplesRef.current?.drop(e.clientX - box.left, e.clientY - box.top);
  };

  // 0 → 1 while the hero scrolls from its top to fully out of view
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  const scrollToTarget = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById(ctaTargetId);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", `#${ctaTargetId}`);
  };

  return (
    <section
      ref={sectionRef}
      onClick={onHeroClick}
      className="relative w-full bg-[#FAF8F3] overflow-hidden flex items-center py-10 sm:py-12 lg:py-10 lg:min-h-[calc(100svh-5.25rem)]"
    >
      <HeroRipples ref={ripplesRef} enabled={reduce === false} />

      {/* Blueprint grid ambience */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.07] pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(to right, #CCA369 1px, transparent 1px), linear-gradient(to bottom, #CCA369 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute -top-60 -right-60 w-[900px] h-[900px] rounded-full bg-radial from-[#CCA369]/14 via-[#CCA369]/4 to-transparent pointer-events-none"
      />

      <div className="relative w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* ================= Text ================= */}
          <div className="lg:col-span-5 lg:order-1">
            {/* Eyebrow: gold line draws left → right, label fades after it */}
            <div className="flex items-center gap-3">
              <motion.span
                aria-hidden="true"
                className="block w-10 h-px bg-[#CCA369] origin-left"
                initial={reduce ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.7, ease: luxEase }}
              />
              <motion.span
                className="text-sm sm:text-sm uppercase tracking-[0.3em] text-[#6B5A3A] font-inter font-semibold"
                initial={reduce ? false : { opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.35, ease: luxEase }}
              >
                {hero.eyebrow}
              </motion.span>
            </div>

            {/* Headline: masked slide-up + soft gold shimmer */}
            <h1 className="mt-4 text-5xl sm:text-6xl xl:text-7xl font-bold font-kanit tracking-tight leading-[1.3]">
              <span className="inline-block overflow-hidden align-bottom -mx-[0.2em] px-[0.2em] pt-[0.3em] pb-[0.2em] -mt-[0.27em] -mb-[0.23em]">
                <motion.span
                  className="inline-block text-[#1F1F1F]"
                  initial={reduce ? false : { y: "100%" }}
                  animate={{ y: "0%" }}
                  transition={{ duration: 1, delay: 0.45, ease: luxEase }}
                >
                  <span className="text-gold-shimmer [--shimmer-base:#1F1F1F]">{hero.title}</span>
                </motion.span>
              </span>
            </h1>

            <motion.div
              aria-hidden="true"
              className="mt-6 h-[1.5px] w-24 bg-[#CCA369] origin-left"
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, delay: 0.75, ease: luxEase }}
            />

            <motion.p
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.9, ease: luxEase }}
              className="mt-6 text-base lg:text-lg font-sarabun text-[#1F1F1F]/80 leading-relaxed max-w-md whitespace-pre-line"
            >
              {hero.subtitle}
            </motion.p>

            <motion.div
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 1.05, ease: luxEase }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
            <a
              href={`#${ctaTargetId}`}
              onClick={scrollToTarget}
              className="group inline-flex items-center gap-3 pl-6 pr-2 py-2 rounded-full bg-[#17295e] hover:bg-[#1c2b5e] text-white font-kanit text-sm font-medium shadow-[0_10px_30px_rgba(23,41,94,0.22)] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2"
            >
              {t("ภาพรวมกลุ่มธุรกิจ")}
              <span className="w-8 h-8 rounded-full bg-[#C8A96A] text-[#17295e] flex items-center justify-center transition-transform duration-300 group-hover:translate-y-0.5">
                <ArrowDown className="w-4 h-4" />
              </span>
            </a>
            <div ref={affButtonWrap}>
              <AffiliatesMenu variant="hero" open={affOpen} onToggle={() => setAffOpen((o) => !o)} panelId={affPanelId} />
            </div>
            </motion.div>
          </div>

          {/* "บริษัทในเครือ" panel — expands inside the hero (pushes content down).
              Mobile: right under the buttons (before the stacked cards);
              lg: a full-width row under text + cards. */}
          <AnimatePresence initial={false}>
            {affOpen && (
              <motion.div
                key="affiliates"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.35, ease: luxEase }}
                className="relative z-10 -mt-4 lg:mt-0 lg:col-span-12 lg:order-3"
              >
                <AffiliatesHeroPanel id={affPanelId} onClose={closeAff} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* ================= 3D cards ================= */}
          <div className="lg:col-span-7 lg:order-2">
            <HeroStage3D tiles={hero.tiles} progress={scrollYProgress} />
          </div>
        </div>
      </div>
    </section>
  );
}
