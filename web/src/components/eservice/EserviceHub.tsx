"use client";

import React, { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Search, SearchX, X } from "lucide-react";
import { csgEase } from "@/components/ui/MotionWrapper";
import { WRAP } from "@/components/about/layout";
import {
  eserviceCategories,
  eserviceSystems,
  ESERVICE_PLACEHOLDER_URL,
  type EserviceCategoryId,
  type EserviceSystem,
} from "@/data/eservice";
import { useT } from "@/i18n";

/* ==========================================================================
   /eservice — e-Service Hub (UI prototype, option A: one section per category)
   --------------------------------------------------------------------------
   Compact navy header → sticky toolbar (real-time search + category filter)
   → one section per category with its system cards. All content and links
   come from src/data/eservice.ts; nothing here talks to a server.
   Phones: cards are rows (icon left). sm and up: 2 → 3 → 4 column tiles.
   Motion: transform / opacity only, off under reduced motion.
   Palette: #17295e · #C8A96A · #FAF8F5 · #FCFBF9.
   ========================================================================== */

type Filter = "all" | EserviceCategoryId;

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F5]";

const norm = (s: string) => s.toLocaleLowerCase().replace(/\s+/g, " ").trim();

function SystemCard({ system }: { system: EserviceSystem }) {
  const { t } = useT();
  const Icon = system.icon;
  const placeholder = system.url === ESERVICE_PLACEHOLDER_URL;
  const external = /^https?:\/\//.test(system.url);
  return (
    <li>
      <a
        href={system.url}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        onClick={placeholder ? (e) => e.preventDefault() : undefined}
        className={`group relative flex h-full items-center gap-3.5 rounded-2xl border border-[#E9DFCC] bg-[#FCFBF9] p-3.5 transition-[transform,border-color] duration-200 hover:border-[#C8A96A] motion-safe:hover:-translate-y-0.5 sm:block sm:p-5 ${FOCUS_RING}`}
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#17295e] text-[#C8A96A]">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <span className="block min-w-0 flex-1 sm:mt-4">
          <span className="block font-kanit text-base font-medium leading-snug text-[#17295e] sm:pr-6">{t(system.title)}</span>
          <span className="mt-0.5 block font-sarabun text-sm leading-relaxed text-[#5C564E]">{t(system.desc)}</span>
        </span>
        <ArrowUpRight
          className="h-4 w-4 shrink-0 text-[#C8A96A] transition-transform duration-200 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5 sm:absolute sm:right-5 sm:top-5"
          aria-hidden
        />
        {external && <span className="sr-only">({t("เปิดในแท็บใหม่")})</span>}
      </a>
    </li>
  );
}

export default function EserviceHub() {
  const { t, tf } = useT();
  const reduce = useReducedMotion();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const q = norm(query);
    return eserviceCategories
      .filter((c) => filter === "all" || c.id === filter)
      .map((c) => ({
        ...c,
        items: eserviceSystems.filter(
          (s) => s.category === c.id && (!q || norm(s.title).includes(q) || norm(t(s.title)).includes(q)),
        ),
      }))
      .filter((c) => c.items.length > 0);
  }, [filter, query, t]);

  const total = groups.reduce((n, c) => n + c.items.length, 0);
  const reset = () => {
    setQuery("");
    setFilter("all");
  };

  const chips: { id: Filter; label: string }[] = [
    { id: "all", label: "ทั้งหมด" },
    ...eserviceCategories.map((c) => ({ id: c.id as Filter, label: c.label })),
  ];

  return (
    <div className="flex flex-col gap-2 p-2 sm:gap-3 sm:p-3">
      {/* Header — compact navy */}
      <section className="relative overflow-hidden rounded-[1.75rem] bg-[#17295e] text-white">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-28 h-[320px] w-[320px] rounded-full border border-[#C8A96A]/20" />
        <div className={`${WRAP} py-8 sm:py-10 lg:py-12`}>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: csgEase }}
            className="max-w-3xl"
          >
            <p className="inline-flex items-center gap-3 font-playfair text-sm tracking-[0.2em] text-[#C8A96A]">
              <span aria-hidden className="h-px w-8 bg-[#C8A96A]" />
              e-Service Hub
            </p>
            <h1 className="mt-3 font-kanit text-3xl font-semibold tracking-tight sm:text-4xl">{t("บริการงานภายใน")}</h1>
            <p className="mt-2 font-sarabun text-base leading-relaxed text-white/80 sm:text-lg">
              {t("ศูนย์รวมระบบบริการสำหรับพนักงานในเครือเจริญสิน")}
            </p>
          </motion.div>
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-[#C8A96A]/30 bg-[#FAF8F5]">
        {/* Sticky toolbar: search + category filter */}
        <div className="sticky top-[68px] z-30 lg:top-20">
          <div className={`${WRAP} pt-4 sm:pt-5`}>
            <div className="flex flex-col gap-2.5 rounded-2xl border border-[#C8A96A]/40 bg-[#FAF8F5] p-2.5 shadow-[0_12px_30px_-24px_rgba(23,41,94,0.5)] lg:flex-row lg:items-center">
              <label className="relative flex min-w-0 items-center lg:w-80 lg:shrink-0">
                <span className="sr-only">{t("ค้นหาชื่อระบบ")}</span>
                <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7D6532]" aria-hidden />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`${t("ค้นหาชื่อระบบ")}…`}
                  className="w-full rounded-full border border-[#C8A96A]/50 bg-white py-2.5 pl-10 pr-10 font-kanit text-base text-[#17295e] placeholder:text-[#5C564E] focus:border-[#C8A96A] focus:outline-none focus:ring-2 focus:ring-[#C8A96A]/40 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label={t("ล้างการค้นหา")}
                    className="absolute right-2 grid h-7 w-7 place-items-center rounded-full text-[#5C564E] hover:bg-[#F3EDE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                )}
              </label>
              <div
                role="group"
                aria-label={t("หมวดระบบ")}
                className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible"
              >
                {chips.map((c) => {
                  const on = filter === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setFilter(c.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 font-kanit text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-1 ${
                        on
                          ? "border-[#17295e] bg-[#17295e] text-white"
                          : "border-[#C8A96A]/40 bg-white text-[#17295e] hover:border-[#C8A96A]"
                      }`}
                    >
                      {t(c.label)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className={`${WRAP} space-y-10 py-8 sm:space-y-12 sm:py-10`}>
          <p className="sr-only" role="status">
            {total === 0 ? t("ไม่พบระบบที่ค้นหา") : tf("{n} ระบบ", { n: total })}
          </p>

          {total === 0 && (
            <div className="rounded-3xl border border-dashed border-[#C8A96A]/50 bg-white/60 px-6 py-14 text-center">
              <SearchX className="mx-auto h-7 w-7 text-[#C8A96A]" aria-hidden />
              <p className="mt-3 font-kanit text-lg text-[#17295e]">{t("ไม่พบระบบที่ค้นหา")}</p>
              <p className="mt-1 font-sarabun text-sm text-[#5C564E]">{t("ลองใช้คำอื่น หรือดูระบบทั้งหมด")}</p>
              <button
                type="button"
                onClick={reset}
                className={`mt-5 rounded-full border border-[#C8A96A] px-4 py-2 font-kanit text-sm text-[#17295e] hover:bg-[#F3EDE0] ${FOCUS_RING}`}
              >
                {t("ดูระบบทั้งหมด")}
              </button>
            </div>
          )}

          {groups.map((c) => (
            <section key={c.id} aria-labelledby={`eservice-${c.id}`}>
              <div className="mb-4 flex items-center justify-between gap-4 border-b border-[#C8A96A]/30 pb-3 sm:mb-5">
                <h2 id={`eservice-${c.id}`} className="flex items-center gap-3 font-kanit text-xl font-semibold text-[#17295e] sm:text-2xl">
                  <span aria-hidden className="h-5 w-[3px] shrink-0 bg-[#C8A96A]" />
                  {t(c.title)}
                </h2>
                <span className="shrink-0 font-kanit text-sm text-[#7D6532]">{tf("{n} ระบบ", { n: c.items.length })}</span>
              </div>
              <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
                {c.items.map((s) => (
                  <SystemCard key={s.id} system={s} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
