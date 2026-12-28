"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  CalendarDays,
  Car,
  Flower2,
  Fuel,
  Gift,
  GraduationCap,
  HandCoins,
  HandHeart,
  HeartPulse,
  Inbox,
  Mail,
  Phone,
  PiggyBank,
  Plus,
  Search,
  ShieldCheck,
  Shirt,
  Umbrella,
  X,
  type LucideIcon,
} from "lucide-react";
import { useT } from "@/i18n";
import {
  BENEFITS,
  COMPANY_FILTERS,
  CORE_VALUES,
  FAQ_ITEMS,
  JOURNEY_STEPS,
  POLICY_PILLARS,
  TRAINING_PROGRAMS,
  type CompanyKey,
  type ContentKey,
} from "@/data/careers-data";
import { telHref } from "@/data/locations-data";
import { useCareersContent, useJobPositions } from "@/lib/careers";
import { useHydratedReducedMotion } from "@/lib/use-hydrated-reduced-motion";
import { ghostButton, goldButton, primaryButton } from "@/components/contact/shared";
import { CountUp, Eyebrow, GoldText, MaskLine, SectionHeading } from "./type";
import JobCard from "./JobCard";
import { TrackLinkBox } from "@/components/track/TrackLinks";
import "./careers.css";

const EASE = [0.16, 1, 0.3, 1] as const;

const BENEFIT_ICONS: Record<string, LucideIcon> = {
  PiggyBank,
  GraduationCap,
  CalendarDays,
  HeartPulse,
  ShieldCheck,
  Umbrella,
  Shirt,
  Gift,
  Fuel,
  Car,
  Flower2,
  HandHeart,
  HandCoins,
};

type Filter = "all" | "urgent" | CompanyKey;

const SECTIONS = [
  { id: "positions", label: "ตำแหน่งงาน" },
  { id: "policy", label: "นโยบายการบริหารงานบุคคล" },
  { id: "training", label: "การอบรมและสัมมนา" },
  { id: "benefits", label: "สวัสดิการ" },
  { id: "values", label: "ค่านิยมองค์กร" },
  { id: "journey", label: "ขั้นตอนการสมัคร" },
] as const;

const card = "rounded-2xl sm:rounded-3xl border border-[#C8A96A]/45";
const cardPad = "px-5 py-7 sm:px-8 sm:py-9 lg:px-10 lg:py-10";

/** Fade + rise when scrolled into view (opacity only under reduced motion) */
function Rise({
  children,
  delay = 0,
  className = "",
  onMount = false,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  /** Animate on mount (above the fold) instead of when scrolled into view */
  onMount?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
      {...(onMount ? { animate: { opacity: 1, y: 0 } } : { whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-40px" } })}
      transition={{ duration: reduce ? 0.2 : 0.7, delay: reduce ? 0 : delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** "เปิดรับ {n} ตำแหน่ง" with the number counting up */
function Counted({ template, value, className }: { template: string; value: number; className: string }) {
  const [before, after = ""] = template.split("{n}");
  return (
    <>
      {before}
      <CountUp value={value} className={className} />
      {after}
    </>
  );
}

/* ---------------- Hero ---------------- */

function Hero({
  query,
  setQuery,
  total,
  urgent,
}: {
  query: string;
  setQuery: (v: string) => void;
  total: number;
  urgent: number;
}) {
  const { t } = useT();
  const c = useCareersContent();
  const goPositions = () => document.getElementById("positions")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <section
      aria-labelledby="careers-hero-title"
      className="relative isolate overflow-hidden rounded-2xl bg-[#17295e] text-white sm:rounded-3xl"
    >
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="relative z-10 flex flex-col justify-center px-5 py-10 sm:px-9 sm:py-14 lg:px-14 lg:py-20">
          <Eyebrow light>Careers</Eyebrow>
          <h1 id="careers-hero-title" className="mt-4 font-kanit text-4xl font-semibold leading-[1.3] sm:text-5xl lg:text-6xl">
            <MaskLine delay={0.1} onMount>
              {c("hero.title1", t)}
            </MaskLine>
            <MaskLine delay={0.24} onMount>
              <GoldText>{c("hero.title2", t)}</GoldText>
            </MaskLine>
          </h1>
          <Rise delay={0.45} onMount>
            <p className="mt-5 max-w-xl whitespace-pre-line font-sarabun text-lg leading-relaxed text-white/80 lg:text-xl">
              {c("hero.lead", t)}
            </p>

            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                goPositions();
              }}
              className="mt-7 flex max-w-xl items-center gap-2 rounded-full bg-white p-1.5 pl-5"
            >
              <Search aria-hidden className="h-4 w-4 shrink-0 text-[#17295e]/70" />
              <label htmlFor="careers-hero-search" className="sr-only">
                {t("ค้นหาตำแหน่งงาน")}
              </label>
              <input
                id="careers-hero-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("ค้นหาตำแหน่ง หรือบริษัท")}
                className="min-w-0 flex-1 bg-transparent py-2 font-sarabun text-[15px] text-[#17295e] placeholder:text-[#17295e]/70 focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-full bg-[#17295e] px-5 py-2.5 font-kanit text-sm text-white transition-colors hover:bg-[#1b2c63] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2"
              >
                {t("ค้นหา")}
              </button>
            </form>

            <p className="mt-5 flex flex-wrap items-baseline gap-x-5 gap-y-1 font-sarabun text-base text-white/80">
              {total > 0 && (
                <span>
                  <Counted template={t("เปิดรับ {n} ตำแหน่ง")} value={total} className="mx-1 font-garamond text-3xl text-[#E2CB9A]" />
                </span>
              )}
              {urgent > 0 && (
                <span className="inline-flex items-baseline gap-2">
                  <span>
                    <Counted template={t("รับสมัครด่วน {n} ตำแหน่ง")} value={urgent} className="mx-1 font-garamond text-3xl text-[#FDE68A]" />
                  </span>
                </span>
              )}
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <button type="button" onClick={goPositions} className={goldButton}>
                {t("ดูตำแหน่งงานว่าง")}
                <ArrowDown aria-hidden className="h-4 w-4" />
              </button>
              <a
                href="#values"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/35 px-6 py-3 font-kanit text-[15px] text-white transition-colors hover:border-[#E2CB9A] hover:text-[#E2CB9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {t("รู้จักค่านิยมของเรา")}
              </a>
            </div>
          </Rise>
        </div>

        {/* Team photo: transparent cut-out standing on a champagne panel */}
        <div className="relative min-h-[15rem] sm:min-h-[20rem] lg:min-h-[34rem]">
          <div aria-hidden className="absolute inset-3 rounded-2xl bg-[#EDE3CC] sm:inset-4 lg:inset-5 lg:rounded-3xl" />
          <div aria-hidden className="absolute inset-3 overflow-hidden rounded-2xl sm:inset-4 lg:inset-5 lg:rounded-3xl">
            <span className="absolute -right-10 -top-16 font-garamond text-[22rem] leading-none text-[#C8A96A]/25 lg:text-[30rem]">S</span>
          </div>
          <motion.div
            className="absolute inset-x-3 bottom-3 top-6 will-change-transform sm:inset-x-4 sm:bottom-4 lg:inset-x-5 lg:bottom-5 lg:top-16"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.25, ease: EASE }}
          >
            <Image
              src="/img/careers/team-cheer.webp"
              alt={t("ทีมงานรุ่นใหม่ของกลุ่มบริษัทเจริญสิน")}
              fill
              loading="eager"
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="rounded-b-2xl object-contain object-bottom lg:rounded-b-3xl"
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Section rail (desktop) + chips (mobile) ---------------- */

function useActiveSection() {
  const [active, setActive] = useState<string>(SECTIONS[0].id);
  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => el !== null);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return active;
}

function SectionNav() {
  const { t } = useT();
  const active = useActiveSection();
  return (
    <nav aria-label={t("หัวข้อในหน้านี้")} className="lg:sticky lg:top-28 lg:self-start">
      {/* mobile / tablet: scrollable chips */}
      <ul className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:-mx-5 sm:px-5 lg:hidden">
        {SECTIONS.map((s) => (
          <li key={s.id} className="shrink-0">
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? "true" : undefined}
              className={`block rounded-full border px-4 py-2 font-kanit text-sm transition-colors ${
                active === s.id ? "border-[#17295e] bg-[#17295e] text-white" : "border-[#C8A96A]/50 bg-white text-[#17295e]"
              }`}
            >
              {t(s.label)}
            </a>
          </li>
        ))}
      </ul>

      {/* desktop: sticky rail */}
      <div className={`hidden bg-white p-5 lg:block ${card}`}>
        <p className="font-inter text-sm font-semibold uppercase tracking-[0.2em] text-[#7D6532]">{t("หัวข้อในหน้านี้")}</p>
        <ul className="mt-4 space-y-1">
          {SECTIONS.map((s) => {
            const on = active === s.id;
            return (
              <li key={s.id} className="relative">
                {on && (
                  <motion.span
                    layoutId="careers-rail"
                    aria-hidden
                    className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-[#17295e]"
                    transition={{ duration: 0.35, ease: EASE }}
                  />
                )}
                <a
                  href={`#${s.id}`}
                  aria-current={on ? "true" : undefined}
                  className={`block py-1.5 pl-4 font-kanit text-base leading-snug transition-colors hover:text-[#17295e] ${
                    on ? "text-[#17295e]" : "text-[#17295e]/70"
                  }`}
                >
                  {t(s.label)}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

/* ---------------- Positions ---------------- */

function Positions({ query, setQuery }: { query: string; setQuery: (v: string) => void }) {
  const { t, tf } = useT();
  const { positions, loading } = useJobPositions();
  const c = useCareersContent();
  const hasPositions = positions.length > 0;
  const [company, setCompany] = useState<Filter>("all");
  const urgentCount = positions.filter((p) => p.urgent).length;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return positions.filter((p) => {
      if (company === "urgent" ? !p.urgent : company !== "all" && p.companyKey !== company) return false;
      if (!q) return true;
      return [p.title, p.companyName, p.location ?? "", t(p.title), t(p.companyName), t(p.location ?? "")].some((s) =>
        s.toLowerCase().includes(q),
      );
    });
  }, [positions, company, query, t]);

  return (
    <section id="positions" aria-labelledby="careers-positions-title" className={`scroll-mt-28 bg-white ${card} ${cardPad}`}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <SectionHeading id="careers-positions-title" eyebrow="Open positions">
            {t("ตำแหน่งงานที่เปิดรับ")}
          </SectionHeading>
        </div>
        {hasPositions && (
          <p className="font-sarabun text-base text-[#17295e]/70" aria-live="polite">
            {tf("แสดง {n} ตำแหน่ง", { n: shown.length })}
          </p>
        )}
      </div>

      {/* Nothing is built in: the list is whatever HR has published in /admin */}
      {!hasPositions &&
        (loading ? (
          <div role="status" className="mt-6 flex flex-col gap-4">
            <span className="sr-only">{t("กำลังโหลดตำแหน่งงาน...")}</span>
            {[0, 1, 2].map((i) => (
              <div key={i} aria-hidden className="animate-pulse rounded-2xl border border-[#17295e]/10 bg-[#FDFBF6] p-5 motion-reduce:animate-none sm:p-6">
                <div className="h-5 w-2/5 rounded-full bg-[#EFE7D6]" />
                <div className="mt-3 h-4 w-3/5 rounded-full bg-[#EFE7D6]" />
                <div className="mt-5 h-4 w-1/3 rounded-full bg-[#EFE7D6]" />
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-3xl border border-dashed border-[#C8A96A]/60 bg-[#FDFBF6] px-6 py-12 text-center sm:py-14">
            <span aria-hidden className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#C8A96A]/50 bg-white text-[#7D6532]">
              <Inbox className="h-6 w-6" />
            </span>
            <p className="mt-5 font-kanit text-xl text-[#17295e] sm:text-2xl">{t("ขณะนี้ยังไม่มีตำแหน่งงานที่เปิดรับสมัคร")}</p>
            <p className="mx-auto mt-2 max-w-xl font-sarabun text-base leading-relaxed text-[#17295e]/75">
              {t("สามารถฝากประวัติไว้กับฝ่ายทรัพยากรบุคคลได้ เราจะติดต่อกลับเมื่อมีตำแหน่งที่เหมาะสมกับคุณ")}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <a href={`mailto:${c("hr.email", t)}`} className={primaryButton}>
                <Mail aria-hidden className="h-4 w-4" />
                {t("ฝากประวัติทางอีเมล")}
              </a>
              <a href="#journey" className={ghostButton}>
                {t("ดูขั้นตอนการสมัคร")}
              </a>
            </div>
          </div>
        ))}

      {hasPositions && (
        <>
      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label={t("กรองตามบริษัท")} className="flex flex-wrap gap-2">
          {COMPANY_FILTERS.map((f, i) => {
            const on = company === f.key;
            const urgentOn = company === "urgent";
            return (
              <React.Fragment key={f.key}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setCompany(f.key)}
                className={`rounded-full border px-4 py-2 font-kanit text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2 ${
                  on ? "border-[#17295e] bg-[#17295e] text-white" : "border-[#C8A96A]/50 bg-white text-[#17295e] hover:bg-[#FAF3E3]"
                }`}
              >
                {t(f.label)}
              </button>
              {/* "รับสมัครด่วน (n)" sits right after "ทั้งหมด" */}
              {i === 0 && urgentCount > 0 && (
                <button
                  type="button"
                  aria-pressed={urgentOn}
                  onClick={() => setCompany("urgent")}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 font-kanit text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2 ${
                    urgentOn
                      ? "border-transparent bg-gradient-to-r from-[#7F1D1D] to-[#B91C1C] text-white"
                      : "border-[#B91C1C]/40 bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2]"
                  }`}
                >
                  {tf("รับสมัครด่วน ({n})", { n: urgentCount })}
                </button>
              )}
              </React.Fragment>
            );
          })}
        </div>

        <div className="relative w-full lg:w-80">
          <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#17295e]/70" />
          <label htmlFor="careers-search" className="sr-only">
            {t("ค้นหาตำแหน่งงาน")}
          </label>
          <input
            id="careers-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("ค้นหาตำแหน่ง หรือบริษัท")}
            className="w-full rounded-full border border-[#17295e]/15 bg-white py-2.5 pl-11 pr-10 font-sarabun text-base text-[#17295e] placeholder:text-[#17295e]/70 focus:border-[#C8A96A] focus:outline-none focus:ring-2 focus:ring-[#C8A96A]/35"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("ล้างการค้นหา")}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#17295e]/70 hover:bg-[#F1E9D6]"
            >
              <X aria-hidden className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <ul className="mt-6 flex flex-col gap-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((job, i) => (
            <JobCard key={job.slug} job={job} index={i} />
          ))}
        </AnimatePresence>
      </ul>

      {shown.length === 0 && (
        <div className="mt-2 rounded-2xl border border-dashed border-[#C8A96A]/60 bg-[#FDFBF6] px-6 py-10 text-center">
          <p className="font-kanit text-lg text-[#17295e]">{t("ยังไม่มีตำแหน่งที่ตรงกับการค้นหา")}</p>
          <p className="leading-relaxed mt-1 font-sarabun text-[15px] text-[#17295e]/70">{t("ลองเลือกบริษัทอื่น หรือล้างคำค้นหา")}</p>
          <button
            type="button"
            onClick={() => {
              setCompany("all");
              setQuery("");
            }}
            className={`${ghostButton} mt-5`}
          >
            {t("ดูตำแหน่งทั้งหมด")}
          </button>
        </div>
      )}

        </>
      )}
    </section>
  );
}

/* ---------------- Policy + training (bento) ---------------- */

const PILLAR_MS = 4000;

function PolicyAndTraining() {
  const { t } = useT();
  const c = useCareersContent();
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const stillView = useHydratedReducedMotion(); // decides what is rendered
  const [paused, setPaused] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  /** Training box scrolls inside itself on wide screens; the fade hints there is more below */
  const trainRef = useRef<HTMLElement>(null);
  const [moreBelow, setMoreBelow] = useState(false);
  useEffect(() => {
    const el = trainRef.current;
    if (!el) return;
    const check = () => setMoreBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 8);
    check();
    el.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", check);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    if (reduce || paused) return;
    const id = window.setInterval(() => setActive((i) => (i + 1) % POLICY_PILLARS.length), PILLAR_MS);
    return () => window.clearInterval(id);
  }, [reduce, paused, active]);

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const n = POLICY_PILLARS.length;
    const next = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : -1;
    if (next < 0) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  };

  const pillar = POLICY_PILLARS[active];
  const detailKey = `policy.${active + 1}.detail` as ContentKey;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <section
        id="policy"
        aria-labelledby="careers-policy-title"
        className={`scroll-mt-28 bg-[#FBF8F1] ${card} p-3 sm:p-4`}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {/* Team banner: cream → champagne frame, the photo's white backdrop multiplies into it */}
        <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-gradient-to-b from-[#FAF6EE] to-[#EFE6D5] sm:aspect-[16/7]">
          <motion.div
            className="absolute inset-0 will-change-transform"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.08, y: 24 }}
            whileInView={{ opacity: 1, scale: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: reduce ? 0.2 : 1.2, ease: EASE }}
          >
            <Image
              src="/img/careers/team-standing.webp"
              alt={t("ทีมงานกลุ่มบริษัทเจริญสินในชุดยูนิฟอร์ม")}
              fill
              sizes="(min-width: 1280px) 52vw, 100vw"
              className="object-cover object-[50%_46%] mix-blend-multiply"
            />
          </motion.div>
        </div>

        <div className="px-3 pb-4 pt-7 sm:px-5 sm:pb-6 lg:px-7">
          <Rise>
            <SectionHeading id="careers-policy-title" eyebrow="Why Charoensin">
              {t("นโยบายการบริหารงานบุคคล")}
            </SectionHeading>
            <p className="mt-4 whitespace-pre-line font-sarabun text-base leading-relaxed text-[#17295e]/75 lg:text-lg">{c("policy.intro", t)}</p>
          </Rise>

          <div role="tablist" aria-label={t("นโยบายการบริหารงานบุคคล")} className="mt-7 grid grid-cols-3 gap-2 sm:gap-3">
            {POLICY_PILLARS.map((p, i) => {
              const on = i === active;
              return (
                <button
                  key={p.en}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  id={`policy-tab-${i}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls="policy-panel"
                  tabIndex={on ? 0 : -1}
                  onClick={() => setActive(i)}
                  onKeyDown={(e) => onTabKey(e, i)}
                  className={`flex min-w-0 flex-col items-start gap-1 rounded-2xl border px-3 py-3 text-left transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2 sm:flex-row sm:items-center sm:gap-3 sm:px-4 ${
                    on ? "border-[#17295e] bg-[#17295e] text-white" : "border-[#C8A96A]/45 bg-white text-[#17295e] hover:border-[#C8A96A]"
                  }`}
                >
                  <span className={`font-garamond text-xl leading-none transition-colors duration-300 sm:text-2xl ${on ? "text-[#E2CB9A]" : "text-[#7D6532]"}`}>
                    0{i + 1}
                  </span>
                  <span className="font-garamond text-base font-semibold leading-tight sm:text-lg">{p.en}</span>
                </button>
              );
            })}
          </div>

          <div
            id="policy-panel"
            role="tabpanel"
            aria-labelledby={`policy-tab-${active}`}
            aria-live="polite"
            className="relative mt-3 min-h-[9.5rem] overflow-hidden rounded-2xl bg-[#17295e] px-5 py-5 text-white sm:min-h-[8.5rem] sm:px-6"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: reduce ? 0.15 : 0.35, ease: EASE }}
              >
                <p className="font-garamond text-xl font-semibold text-[#E2CB9A] sm:text-2xl">{pillar.en}</p>
                <p className="mt-1 font-kanit text-base font-semibold leading-snug lg:text-lg">{c(`policy.${active + 1}.body` as ContentKey, t)}</p>
                <p className="mt-2 whitespace-pre-line font-sarabun text-base leading-relaxed text-white/75">{c(detailKey, t)}</p>
              </motion.div>
            </AnimatePresence>
            {!stillView && !paused && (
              <motion.span
                key={`bar-${active}`}
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[#C8A96A]"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: PILLAR_MS / 1000, ease: "linear" }}
              />
            )}
          </div>
        </div>
      </section>

      <div className="relative xl:sticky xl:top-24 xl:self-start">
      <section
        ref={trainRef}
        id="training"
        aria-labelledby="careers-training-title"
        className={`training-scroll flex scroll-mt-28 flex-col border-[#17295e] bg-[#17295e] px-6 py-9 text-white sm:px-10 sm:py-11 lg:px-12 lg:py-12 xl:max-h-[calc(100vh-7.5rem)] xl:overflow-y-auto ${card}`}
      >
        <Rise>
          <SectionHeading id="careers-training-title" eyebrow="Learning & development" light>
            {t("การอบรมและสัมมนา")}
          </SectionHeading>
          <p className="mt-4 font-sarabun text-base leading-relaxed text-white/75 lg:text-lg">
            {t("เราลงทุนในการเรียนรู้ของพนักงานทุกระดับ เพื่อให้ทุกคนเติบโตในสายงานของตัวเอง")}
          </p>
        </Rise>

        <ol className="mt-9 flex flex-1 flex-col justify-center divide-y divide-white/15 border-y border-white/15">
          {TRAINING_PROGRAMS.map((p, i) => (
            <motion.li
              key={p.title}
              className="group relative flex gap-5 py-6 pl-5"
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: -18 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: reduce ? 0.2 : 0.6, delay: reduce ? 0 : 0.15 + i * 0.14, ease: EASE }}
            >
              <span
                aria-hidden
                className="absolute bottom-5 left-0 top-5 w-0.5 origin-top scale-y-0 rounded-full bg-[#E2CB9A] shadow-[0_0_12px_rgba(226,203,154,0.85)] transition-transform duration-300 group-hover:scale-y-100 motion-reduce:transition-none"
              />
              <span className="font-garamond text-3xl leading-none text-[#E2CB9A] transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-0.5 motion-reduce:transition-none">
                0{i + 1}
              </span>
              <div className="min-w-0">
                <h3 className="font-kanit text-xl font-semibold leading-snug">{c(`training.${i + 1}.title` as ContentKey, t)}</h3>
                <p className="mt-1.5 whitespace-pre-line font-sarabun text-base leading-relaxed text-white/70">{c(`training.${i + 1}.body` as ContentKey, t)}</p>
              </div>
            </motion.li>
          ))}
        </ol>

        <Link
          href="/news/?cat=activities"
          className="group mt-9 inline-flex items-center gap-2 self-start rounded-full border border-[#E2CB9A]/60 px-6 py-3 font-kanit text-base text-[#E2CB9A] transition-colors duration-300 hover:border-[#E2CB9A] hover:bg-[#E2CB9A]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2CB9A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#17295e]"
        >
          {t("ดูประกาศและข่าวการอบรม")}
          <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" />
        </Link>
      </section>
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-px bottom-px hidden h-24 rounded-b-3xl bg-gradient-to-t from-[#17295e] via-[#17295e]/80 to-transparent transition-opacity duration-300 xl:block ${moreBelow ? "opacity-100" : "opacity-0"}`}
      />
      </div>
    </div>
  );
}

/* ---------------- Benefits (marquee) ---------------- */

function BenefitChip({ label, icon, dup = false }: { label: string; icon: string; dup?: boolean }) {
  const Icon = BENEFIT_ICONS[icon] ?? ShieldCheck;
  return (
    <li
      aria-hidden={dup || undefined}
      className={`group flex shrink-0 items-center gap-3 rounded-full border border-[#C8A96A]/45 bg-white py-2 pl-2 pr-5 transition-colors duration-300 hover:border-[#C8A96A] hover:bg-[#FDFBF6] ${dup ? "careers-marquee__dup" : ""}`}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F1E9D6] text-[#8A6F3A] transition-[transform,background-color,color] duration-300 group-hover:-translate-y-0.5 group-hover:-rotate-6 group-hover:scale-110 group-hover:bg-[#17295e] group-hover:text-[#E2CB9A] motion-reduce:transition-none motion-reduce:group-hover:transform-none">
        <Icon aria-hidden className="h-5 w-5" />
      </span>
      <span className="whitespace-nowrap font-kanit text-base text-[#17295e]">{label}</span>
    </li>
  );
}

function Benefits() {
  const { t, tf } = useT();
  const c = useCareersContent();
  const items = BENEFITS.map((b, i) => ({ icon: b.icon, label: c(`benefit.${i + 1}` as ContentKey, t) }));
  const half = Math.ceil(items.length / 2);
  const rows = [items.slice(0, half), items.slice(half)];

  return (
    <section id="benefits" aria-labelledby="careers-benefits-title" className={`scroll-mt-28 overflow-hidden bg-white ${card} py-7 sm:py-9 lg:py-10`}>
      <div className="flex flex-col gap-3 px-5 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:px-10">
        <Rise>
          <SectionHeading id="careers-benefits-title" eyebrow="Care & wellbeing">
            {t("สวัสดิการของเรา")}
          </SectionHeading>
        </Rise>
        <p className="max-w-md font-sarabun text-[17px] sm:text-lg leading-relaxed text-[#17295e]/70 lg:text-right">
          {tf("สวัสดิการ {n} รายการ เพื่อคุณภาพชีวิตและการพัฒนาไปด้วยกัน", { n: BENEFITS.length })}
        </p>
      </div>

      <div className="mt-7 space-y-3">
        {rows.map((row, r) => (
          <div key={r} className="careers-marquee">
            <ul className={`careers-marquee__track ${r === 1 ? "careers-marquee__track--reverse" : ""}`}>
              {row.map((b) => (
                <BenefitChip key={b.label} {...b} />
              ))}
              {/* second copy makes the loop seamless; hidden from assistive tech */}
              {row.map((b) => (
                <BenefitChip key={`dup-${b.label}`} {...b} dup />
              ))}
            </ul>
          </div>
        ))}
      </div>

      <p className="leading-relaxed mt-6 px-5 font-sarabun text-sm text-[#17295e]/70 sm:px-8 lg:px-10">* {c("benefits.note", t)}</p>
    </section>
  );
}

/* ---------------- Values: tabs + rotating S emblem ---------------- */

function Values() {
  const { t } = useT();
  const c = useCareersContent();
  const reduce = useReducedMotion();
  const stillView = useHydratedReducedMotion(); // decides what is rendered
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  // Rotation = one full turn across the section's scroll + whatever was dragged
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const drag = useMotionValue(0);
  const raw = useTransform([scrollYProgress, drag], ([p, d]: number[]) => p * 360 + d);
  const rotateY = useSpring(raw, { stiffness: 70, damping: 18, mass: 0.6 });

  const pick = (i: number) => {
    if (i !== active && !reduce) drag.set(drag.get() + 180);
    setActive(i);
  };

  return (
    <section ref={ref} id="values" aria-labelledby="careers-values-title" className={`scroll-mt-28 bg-[#FBF8F1] ${card} ${cardPad}`}>
      <Rise>
        <SectionHeading id="careers-values-title" eyebrow="Our shared values">
          {t("ค่านิยมที่เชื่อมเราให้ก้าวไปด้วยกัน")}
        </SectionHeading>
        <p className="mt-3 max-w-2xl font-sarabun text-[17px] sm:text-lg leading-relaxed text-[#17295e]/70">
          {t("หลักคิดในการทำงานที่สร้างความไว้วางใจและคุณค่าในระยะยาว")}
        </p>
      </Rise>

      <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
        <div className="flex flex-col items-center">
          <div className="relative aspect-square w-[min(70vw,20rem)] [perspective:1100px]">
            <span aria-hidden className="absolute inset-[6%] rounded-full border border-[#C8A96A]/50" />
            <span aria-hidden className="absolute inset-[16%] rounded-full bg-white" />
            <motion.div
              className="absolute inset-[18%] cursor-grab touch-pan-y will-change-transform active:cursor-grabbing"
              style={reduce ? undefined : { rotateY }}
              onPan={reduce ? undefined : (_, info) => drag.set(drag.get() + info.delta.x * 0.9)}
            >
              <Image
                src="/img/careers/s-emblem.webp"
                alt={t("สัญลักษณ์ S ของกลุ่มบริษัทเจริญสิน")}
                fill
                sizes="320px"
                draggable={false}
                className="select-none object-contain"
              />
            </motion.div>
          </div>
          {!stillView && <p className="leading-relaxed mt-3 font-sarabun text-sm text-[#17295e]/70">{t("ลากเพื่อหมุนสัญลักษณ์ · 360°")}</p>}
        </div>

        <div className="min-w-0">
          <div role="tablist" aria-label={t("ค่านิยมองค์กร")} className="flex flex-wrap gap-2">
            {CORE_VALUES.map((v, i) => {
              const on = i === active;
              return (
                <button
                  key={v.en}
                  type="button"
                  role="tab"
                  id={`careers-value-tab-${i}`}
                  aria-selected={on}
                  aria-controls="careers-value-panel"
                  onClick={() => pick(i)}
                  className={`relative rounded-full border px-4 py-2 font-garamond text-[17px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2 ${
                    on ? "border-[#17295e] text-white" : "border-[#C8A96A]/50 bg-white text-[#17295e] hover:bg-[#FAF3E3]"
                  }`}
                >
                  {on && (
                    <motion.span
                      layoutId="careers-value-pill"
                      aria-hidden
                      className="absolute inset-0 rounded-full bg-[#17295e]"
                      transition={{ duration: 0.4, ease: EASE }}
                    />
                  )}
                  <span className="relative">{v.en}</span>
                </button>
              );
            })}
          </div>

          <div id="careers-value-panel" role="tabpanel" aria-labelledby={`careers-value-tab-${active}`} className="mt-5 min-h-[17rem] sm:min-h-[13rem]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                <p className="font-garamond text-lg text-[#7D6532]">
                  0{active + 1} / 0{CORE_VALUES.length}
                </p>
                <h3 className="mt-1 font-kanit text-2xl font-semibold leading-snug text-[#17295e] lg:text-[1.75rem]">{c(`value.${active + 1}.title` as ContentKey, t)}</h3>
                <p className="mt-3 whitespace-pre-line font-sarabun text-base leading-[1.85] text-[#17295e]/80 lg:text-lg">{c(`value.${active + 1}.body` as ContentKey, t)}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Application journey + FAQ ---------------- */

function Journey() {
  const { t } = useT();
  const c = useCareersContent();
  const reduce = useReducedMotion();
  const listRef = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: listRef, offset: ["start 75%", "end 55%"] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 90, damping: 22 });
  const [open, setOpen] = useState<number | null>(0);

  const phone = c("hr.phone", t);
  const email = c("hr.email", t);

  return (
    <section id="journey" aria-labelledby="careers-journey-title" className={`scroll-mt-28 bg-white ${card} ${cardPad}`}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:gap-14">
        <div>
          <Rise>
            <SectionHeading id="careers-journey-title" eyebrow="Your application journey">
              {t("ขั้นตอนการสมัครงาน")}
            </SectionHeading>
          </Rise>

          <ol ref={listRef} className="relative mt-8 space-y-4 pl-12">
            <span aria-hidden className="absolute bottom-8 left-[1.05rem] top-8 w-px bg-[#C8A96A]/30" />
            <motion.span
              aria-hidden
              className="absolute bottom-8 left-[1.05rem] top-8 w-px origin-top bg-[#A28757]"
              style={reduce ? undefined : { scaleY }}
            />
            {JOURNEY_STEPS.map((s, i) => (
              <li key={s.title} className="relative">
                <Rise delay={0.06 * i} className="group">
                  <span className="absolute -left-12 top-3.5 flex h-9 w-9 items-center justify-center rounded-full border border-[#C8A96A] bg-white font-garamond text-base text-[#8A6F3A] transition-[transform,background-color,color] duration-300 group-hover:-translate-y-1 group-hover:scale-110 group-hover:bg-[#17295e] group-hover:text-[#E2CB9A] motion-reduce:transition-none motion-reduce:group-hover:transform-none">
                    0{i + 1}
                  </span>
                  <div className="rounded-2xl border border-[#C8A96A]/25 px-4 py-3 transition-colors duration-300 group-hover:border-[#C8A96A] group-hover:bg-[#FDFBF6]">
                    <h3 className="font-kanit text-xl font-semibold leading-snug text-[#17295e]">{c(`journey.${i + 1}.title` as ContentKey, t)}</h3>
                    <p className="mt-1 whitespace-pre-line font-sarabun text-base leading-relaxed text-[#17295e]/70">{c(s.bodyKey, t)}</p>
                  </div>
                </Rise>
              </li>
            ))}
          </ol>

          <a href="#positions" className={`${primaryButton} mt-9`}>
            {t("เลือกตำแหน่งและเริ่มสมัคร")}
            <ArrowRight aria-hidden className="h-4 w-4" />
          </a>

          <TrackLinkBox className="mt-5 max-w-md" />
        </div>

        <div className="min-w-0">
          <h3 className="font-kanit text-2xl font-semibold text-[#17295e]">{t("คำถามที่พบบ่อย")}</h3>
          <ul className="mt-4 divide-y divide-[#17295e]/10 border-y border-[#17295e]/10">
            {FAQ_ITEMS.map((f, i) => {
              const on = open === i;
              return (
                <li key={f.q}>
                  <button
                    type="button"
                    aria-expanded={on}
                    aria-controls={`careers-faq-${i}`}
                    onClick={() => setOpen(on ? null : i)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left font-kanit text-base text-[#17295e] lg:text-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
                  >
                    {c(`faq.${i + 1}.q` as ContentKey, t)}
                    <Plus
                      aria-hidden
                      className={`h-4 w-4 shrink-0 text-[#7D6532] transition-transform duration-300 motion-reduce:transition-none ${on ? "rotate-45" : ""}`}
                    />
                  </button>
                  <div id={`careers-faq-${i}`} hidden={!on}>
                    <motion.p
                      key={on ? "open" : "closed"}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, ease: EASE }}
                      className="whitespace-pre-line pb-4 font-sarabun text-base leading-relaxed text-[#17295e]/75"
                    >
                      {c(f.aKey, t)}
                    </motion.p>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-6 rounded-2xl border border-[#C8A96A]/40 bg-[#FBF8F1] p-5 sm:p-6">
            <h3 className="font-kanit text-lg text-[#17295e]">{t("ติดต่อฝ่ายสรรหา")}</h3>
            <p className="leading-relaxed mt-1 font-sarabun text-[15px] text-[#17295e]/70">
              {t("หากมีข้อสงสัยหรือติดขัดในการสมัครงาน")} · {c("hr.hours", t)}
            </p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 font-sarabun text-[15px]">
              <a href={telHref(phone)} className="inline-flex items-center gap-2 text-[#17295e] underline-offset-2 hover:underline">
                <Phone aria-hidden className="h-4 w-4 text-[#7D6532]" />
                {phone}
              </a>
              <a href={`mailto:${email}`} className="inline-flex items-center gap-2 text-[#17295e] underline-offset-2 hover:underline">
                <Mail aria-hidden className="h-4 w-4 text-[#7D6532]" />
                {email}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Page ---------------- */

/**
 * /careers — navy hero with search, then the open positions, then (beside a
 * sticky section rail) HR policy + training, benefits, values and the
 * application journey.
 */
export default function CareersPage() {
  const [query, setQuery] = useState("");
  const { positions } = useJobPositions();
  const urgent = positions.filter((p) => p.urgent).length;

  return (
    <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-3 px-3 sm:gap-5 sm:px-5 lg:px-6">
      <Hero query={query} setQuery={setQuery} total={positions.length} urgent={urgent} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-5 lg:grid-cols-[13.5rem_minmax(0,1fr)]">
        <SectionNav />
        <div className="flex min-w-0 flex-col gap-3 sm:gap-5">
          <Positions query={query} setQuery={setQuery} />
          <PolicyAndTraining />
          <Benefits />
          <Values />
          <Journey />
        </div>
      </div>
    </div>
  );
}
