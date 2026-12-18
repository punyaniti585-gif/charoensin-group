"use client";

import React from "react";
import Image from "next/image";
import { FadeUp } from "@/components/ui/MotionWrapper";
import type { FormErrorCode } from "@/lib/submissions";

/* Shared building blocks of /contact and /whistleblowing: the wide Section
   Card, the home-page section header, the photo hero and the form controls. */

export function SectionCard({
  children,
  className = "",
  ...rest
}: React.HTMLAttributes<HTMLElement> & { children: React.ReactNode }) {
  return (
    <section
      className={`rounded-2xl sm:rounded-3xl border border-[#C8A96A]/45 bg-white px-5 py-7 sm:px-8 sm:py-9 lg:px-12 lg:py-11 ${className}`}
      {...rest}
    >
      {children}
    </section>
  );
}

export function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return (
    <p className={`flex items-center gap-3 font-inter text-sm font-medium uppercase tracking-[0.28em] ${light ? "text-[#E2CB9A]" : "text-[#7D6532]"}`}>
      <span aria-hidden className="h-px w-8 bg-[#C8A96A]" />
      {children}
    </p>
  );
}

/** Home-page section header: gold eyebrow + rule, title left, short copy right */
export function SectionHeader({ id, eyebrow, title, lead }: { id?: string; eyebrow: string; title: string; lead?: string }) {
  return (
    <div className="mb-7 flex flex-col gap-3 sm:mb-9 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 id={id} className="mt-3 font-kanit text-[clamp(1.6rem,3.2vw,2.5rem)] font-normal leading-tight text-[#17295e]">
          {title}
        </h2>
      </div>
      {lead && <p className="max-w-md whitespace-pre-line font-sarabun text-[17px] sm:text-lg leading-relaxed text-[#17295e]/70 lg:text-right">{lead}</p>}
    </div>
  );
}

/** Navy photo card used for the page heroes and the complaint banner */
export function PhotoCard({
  image,
  children,
  className = "",
  eager = false,
  labelledBy,
}: {
  image: string;
  children: React.ReactNode;
  className?: string;
  eager?: boolean;
  labelledBy?: string;
}) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={`relative isolate overflow-hidden rounded-2xl sm:rounded-3xl bg-[#17295e] text-white ${className}`}
    >
      <Image src={image} alt="" fill preload={eager} sizes="(min-width: 1680px) 1680px, 100vw" className="-z-20 object-cover object-center" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[#17295e]/80" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-gradient-to-t from-[#17295e] to-transparent" />
      {children}
    </section>
  );
}

export function Reveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <FadeUp delay={delay} distance={20} duration={0.7} className={className}>
      {children}
    </FadeUp>
  );
}

/* ---------------- Form controls ---------------- */

export const inputClass =
  "w-full rounded-xl border border-[#17295e]/15 bg-white px-4 py-3 font-sarabun text-[15px] text-[#17295e] placeholder:text-[#17295e]/35 transition-colors focus:border-[#C8A96A] focus:outline-none focus:ring-2 focus:ring-[#C8A96A]/35 aria-[invalid=true]:border-[#B4232A] aria-[invalid=true]:ring-[#B4232A]/20";

export function Field({
  id,
  label,
  required = false,
  requiredLabel,
  error,
  hint,
  className = "",
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  requiredLabel: string;
  /** Already-translated message */
  error?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-kanit text-sm text-[#17295e]">
        {label}
        {required && (
          <span className="text-[#B4232A]">
            {" "}
            <span aria-hidden>*</span>
            <span className="sr-only">({requiredLabel})</span>
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="leading-relaxed mt-1.5 font-sarabun text-sm text-[#17295e]/70">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="leading-relaxed mt-1.5 font-sarabun text-sm text-[#B4232A]">
          {error}
        </p>
      )}
    </div>
  );
}

/** aria wiring for a control inside <Field> */
export const fieldAria = (id: string, error?: FormErrorCode, hint?: boolean) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
});

/**
 * Honeypot: a field real visitors never see or reach. Bots that fill every
 * input give themselves away. Checked in the browser and again in the database.
 */
export function Honeypot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div aria-hidden className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0">
      {/* A name and attributes that autofill and password managers skip, so only bots fill it */}
      <label>
        Leave this field empty
        <input
          type="text"
          name="csg_hp_field"
          tabIndex={-1}
          autoComplete="off"
          data-lpignore="true"
          data-1p-ignore="true"
          data-bwignore="true"
          data-form-type="other"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  );
}

export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#17295e] px-7 py-3 font-kanit text-[15px] text-white transition-colors hover:bg-[#1b2c63] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

export const goldButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#C8A96A] px-7 py-3 font-kanit text-[15px] text-[#17295e] transition-colors hover:bg-[#d7bc85] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#17295e]";

export const ghostButton =
  "inline-flex items-center justify-center gap-2 rounded-full border border-[#C8A96A] bg-white px-6 py-3 font-kanit text-[15px] text-[#17295e] transition-colors hover:bg-[#FAF3E3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2";
