"use client";

import React from "react";
import { motion, type Variants } from "framer-motion";

const ease = [0.22, 1, 0.36, 1] as const;

/** Parent that staggers its MaskLine / FadeItem children when scrolled into view */
export function RevealGroup({
  children,
  className,
  as = "div",
  stagger = 0.09,
  amount = 0.4,
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "header";
  stagger?: number;
  amount?: number;
}) {
  const Comp = as === "header" ? motion.header : motion.div;
  return (
    <Comp
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: stagger } } }}
    >
      {children}
    </Comp>
  );
}

const lineV: Variants = {
  hidden: { y: "108%" },
  show: { y: "0%", transition: { duration: 0.85, ease } },
};
const fadeV: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease } },
};

/**
 * Masked line reveal: the text slides up from behind its own bottom edge.
 * Thai has no spaces between words, so a whole line / heading moves as one
 * unit instead of being split into words.
 */
export function MaskLine({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className="-mb-[0.2em] -ml-[0.2em] -mt-[0.3em] block overflow-hidden pb-[0.2em] pl-[0.2em] pr-[0.2em] pt-[0.3em]">
      <motion.span variants={lineV} className={`block ${className ?? ""}`}>
        {children}
      </motion.span>
    </span>
  );
}

/** Staggered fade-up for eyebrows, leads and buttons */
export function FadeItem({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div variants={fadeV} className={className}>
      {children}
    </motion.div>
  );
}

/** Section header: eyebrow · masked title · lead, with optional right-side slot */
export function SectionHeading({
  id,
  eyebrow,
  title,
  lead,
  aside,
}: {
  id: string;
  eyebrow: string;
  title: string;
  lead?: string;
  aside?: React.ReactNode;
}) {
  return (
    <RevealGroup as="header" className="flex flex-wrap items-end justify-between gap-4 px-1">
      <div className="max-w-2xl">
        <FadeItem>
          <p className="leading-relaxed inline-flex items-center gap-3 font-inter text-sm font-medium uppercase tracking-[0.3em] text-[#7D6532]">
            <span aria-hidden className="h-px w-8 bg-[#a28757]" />
            {eyebrow}
          </p>
        </FadeItem>
        <h2 id={id} className="mt-2 font-kanit text-2xl font-normal text-[#17295e] sm:text-3xl lg:text-[2.1rem]">
          <MaskLine>{title}</MaskLine>
        </h2>
        {lead && (
          <FadeItem>
            <p className="mt-2 font-sarabun text-base text-[#14171F]/70">{lead}</p>
          </FadeItem>
        )}
      </div>
      {aside && <FadeItem>{aside}</FadeItem>}
    </RevealGroup>
  );
}
