"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Clock3, ExternalLink } from "lucide-react";
import { companyPhotos, resolveCompanyId, type BusinessGroup, type Company } from "@/data/businesses-data";
import { useT } from "@/i18n";
import { luxEase } from "./motion";
import { OPEN_COMPANY_EVENT, type OpenCompanyDetail } from "@/components/common/AffiliatesMenu";
import Lightbox, { ZoomBadge } from "./Lightbox";

/* The `?company=` deep link, read as an external value (null in the static HTML) */
const subscribeNever = () => () => {};
const readCompanyParam = () => new URLSearchParams(window.location.search).get("company");
const readNoCompanyParam = () => null;

interface Props {
  group: BusinessGroup;
  index: number;
}

/**
 * One business group "chapter":
 *  1. Header — photo (clip-path reveal) + number, name, tagline, highlights
 *  2. Company tabs (companies with content) → detail panel
 *  3. Directory grid for companies whose content is still pending
 * Chapters alternate photo side and background tone.
 */
export default function BusinessChapter({ group, index }: Props) {
  const reduce = useReducedMotion();
  const { t, name } = useT();
  const flip = index % 2 === 1;
  const ready = group.companies.filter((c) => c.status === "ready");
  const pending = group.companies.filter((c) => c.status === "pending");
  const [activeId, setActiveId] = useState(ready[0]?.id);
  const active = ready.find((c) => c.id === activeId) ?? ready[0];
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  // Pending company picked by deep link / dropdown: its directory card glows briefly
  const [highlightId, setHighlightId] = useState<string | null>(null);
  useEffect(() => {
    if (!highlightId) return;
    const timer = window.setTimeout(() => setHighlightId(null), 2600);
    return () => window.clearTimeout(timer);
  }, [highlightId]);

  // Deep link: /businesses/?company=marni#real-estate opens that company's tab
  // (the Navbar mega-menu builds these links via companyHref). Companies without
  // a tab (pending) get their directory card highlighted; legacy ids such as the
  // old combined "manwood-luigi-batani" resolve through resolveCompanyId.
  const linkParam = useSyncExternalStore(subscribeNever, readCompanyParam, readNoCompanyParam);
  const linked = linkParam ? resolveCompanyId(linkParam) : null;
  const linkedHere = linked !== null && group.companies.some((c) => c.id === linked);
  const [appliedLink, setAppliedLink] = useState<string | null>(null);
  if (linked !== appliedLink) {
    setAppliedLink(linked);
    if (ready.some((c) => c.id === linked)) setActiveId(linked!);
    else if (pending.some((c) => c.id === linked)) setHighlightId(linked);
  }
  // The browser scrolled to #group before hydration; re-anchor once laid out
  useEffect(() => {
    if (!linkedHere) return;
    const raf = requestAnimationFrame(() => document.getElementById(group.id)?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(raf);
  }, [linkedHere, group.id]);

  // Same-page pick from the hero "บริษัทในเครือ" dropdown: open the tab (if the
  // company has one) and smooth-scroll to this group
  useEffect(() => {
    const onOpen = (e: Event) => {
      const { id, group: groupId } = (e as CustomEvent<OpenCompanyDetail>).detail;
      if (groupId !== group.id) return;
      const status = group.companies.find((c) => c.id === id)?.status;
      if (status === "ready") setActiveId(id);
      else if (status === "pending") setHighlightId(id);
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById(group.id)?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    };
    window.addEventListener(OPEN_COMPANY_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_COMPANY_EVENT, onOpen);
  }, [group]);

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = (i + (e.key === "ArrowRight" ? 1 : -1) + ready.length) % ready.length;
    setActiveId(ready[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section
      id={group.id}
      aria-labelledby={`${group.id}-title`}
      className={`relative w-full py-16 sm:py-20 lg:py-24 scroll-mt-16 ${
        flip ? "bg-white" : "bg-[#FAF8F3]"
      }`}
    >
      <div className="max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
        {/* ================= Header ================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          {/* The in-view trigger sits on this UNCLIPPED wrapper: browsers treat a
              target clipped to zero area as never intersecting, so the clipped
              element itself can't be the whileInView target. */}
          <motion.div
            initial={reduce ? false : "hidden"}
            whileInView="show"
            viewport={{ once: true, margin: "-120px" }}
            className={`lg:col-span-6 ${flip ? "lg:order-2" : ""}`}
          >
          <motion.div
            variants={{
              hidden: { clipPath: flip ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)" },
              show: { clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 1.2, ease: luxEase } },
            }}
            className="relative aspect-[16/10] rounded-3xl overflow-hidden border border-[#CCA369]/30 shadow-[0_18px_44px_rgba(107,90,58,0.14)] bg-[#E9DFCC]"
          >
            <motion.div
              className="absolute inset-0"
              variants={{
                hidden: { scale: 1.12 },
                show: { scale: 1, transition: { duration: 1.6, ease: luxEase } },
              }}
            >
              <Image
                src={group.image}
                alt={t(group.imageAlt)}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </motion.div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
            <span className="absolute bottom-4 left-5 font-playfair text-6xl sm:text-7xl font-semibold text-white/90 drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)] leading-none">
              {group.number}
            </span>
          </motion.div>
          </motion.div>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-120px" }}
            transition={{ duration: 0.9, delay: 0.15, ease: luxEase }}
            className="lg:col-span-6"
          >
            <span className="inline-flex items-center gap-2 text-sm sm:text-sm uppercase tracking-[0.3em] text-[#7D6532] font-inter font-semibold">
              <span className="w-8 h-px bg-[#CCA369]" />
              {group.number} · {group.nameEn}
            </span>
            <h2
              id={`${group.id}-title`}
              className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold font-kanit tracking-tight text-[#1F1F1F]"
            >
              {t(group.nameTh)}
            </h2>
            <p className="mt-2 font-kanit text-base sm:text-lg text-[#6B5A3A]">{t(group.tagline)}</p>
            <p className="mt-4 font-sarabun text-[15px] sm:text-base text-[#1F1F1F]/75 leading-relaxed">
              {t(group.description)}
            </p>
            <ul className="mt-6 flex flex-wrap gap-2">
              {group.highlights.map((h) => (
                <li
                  key={h}
                  className="px-3.5 py-1.5 rounded-full border border-[#CCA369]/50 bg-white/80 text-sm sm:text-sm font-kanit text-[#6B5A3A]"
                >
                  {t(h)}
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        {/* ================= Company tabs + panel ================= */}
        {active && (
          <div className="mt-12 lg:mt-16">
            <div
              role="tablist"
              aria-label={`${t("บริษัทในกลุ่ม")}: ${t(group.nameTh)}`}
              className="flex gap-2 overflow-x-auto no-scrollbar snap-x -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 border-b border-[#CCA369]/30"
            >
              {ready.map((c, i) => {
                const selected = c.id === active.id;
                return (
                  <button
                    key={c.id}
                    ref={(el) => {
                      tabRefs.current[i] = el;
                    }}
                    role="tab"
                    id={`${group.id}-tab-${c.id}`}
                    aria-selected={selected}
                    aria-controls={`${group.id}-panel`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveId(c.id)}
                    onKeyDown={(e) => onTabKey(e, i)}
                    className={`relative snap-start shrink-0 flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 mb-2 rounded-full border transition-colors duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CCA369] ${
                      selected
                        ? "border-[#CCA369] bg-white text-[#1F1F1F]"
                        : "border-transparent text-[#1F1F1F]/70 hover:text-[#1F1F1F] hover:bg-white/70"
                    }`}
                  >
                    <span className="relative w-8 h-8 rounded-full overflow-hidden bg-white border border-[#CCA369]/30 shrink-0">
                      <Image src={c.logo} alt={`${t("โลโก้")} ${name(c.nameTh, c.nameEn)}`} fill sizes="32px" className="object-contain p-0.5" />
                    </span>
                    <span className="font-kanit text-sm font-medium whitespace-nowrap">{t(c.shortName)}</span>
                    {selected && (
                      <motion.span
                        layoutId={`${group.id}-tab-underline`}
                        className="absolute -bottom-[11px] left-4 right-4 h-[2px] bg-[#CCA369] rounded-full"
                        transition={{ duration: reduce ? 0 : 0.45, ease: luxEase }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div
              id={`${group.id}-panel`}
              role="tabpanel"
              aria-labelledby={`${group.id}-tab-${active.id}`}
              className="mt-6"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active.id}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
                  transition={{ duration: reduce ? 0.15 : 0.45, ease: luxEase }}
                >
                  <CompanyPanel company={active} group={group} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        )}

        {/* ================= Pending directory ================= */}
        {pending.length > 0 && (
          <div className={active ? "mt-10" : "mt-12 lg:mt-16"}>
            <h3 className="font-kanit text-base sm:text-lg font-semibold text-[#1F1F1F] flex items-center gap-3">
              {t(active ? "บริษัทอื่นในกลุ่ม" : "บริษัทในกลุ่ม")}
              <span className="flex-1 h-px bg-[#CCA369]/30" />
            </h3>
            <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
              {pending.map((c, i) => (
                <motion.li
                  key={c.id}
                  initial={reduce ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.6, delay: i * 0.06, ease: luxEase }}
                  id={`company-${c.id}`}
                  className={`flex flex-col gap-3 p-3 rounded-2xl bg-white border transition-[border-color,box-shadow] duration-500 ${
                    highlightId === c.id
                      ? "border-[#CCA369] ring-2 ring-[#CCA369]/50"
                      : "border-[#CCA369]/25 hover:border-[#CCA369]/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="relative w-12 h-12 rounded-xl overflow-hidden bg-white border border-[#CCA369]/25 shrink-0">
                      <Image src={c.logo} alt={`${t("โลโก้")} ${name(c.nameTh, c.nameEn)}`} fill sizes="48px" className="object-contain p-1" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-kanit text-sm font-medium text-[#1F1F1F] leading-snug">
                        {name(c.nameTh, c.nameEn)}
                      </span>
                      <span className="leading-relaxed mt-1 inline-flex items-center gap-1 text-sm font-sarabun text-[#7D6532]">
                        <Clock3 className="w-3 h-3" aria-hidden="true" />
                        {t("รอข้อมูลจากบริษัท")}
                      </span>
                    </span>
                  </div>
                  <CompanyActions company={c} size="sm" className="mt-auto" />
                </motion.li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

/** "ดูรายละเอียด" (→ /businesses/[slug]) + "เยี่ยมชมเว็บไซต์" (only when the company has one) */
export function CompanyActions({
  company,
  size = "md",
  className = "",
}: {
  company: Company;
  size?: "sm" | "md";
  className?: string;
}) {
  const { t } = useT();
  const pad = size === "sm" ? "px-3.5 py-1.5 text-sm" : "px-5 py-2.5 text-sm";
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      <Link
        href={`/businesses/${company.slug}`}
        className={`group inline-flex items-center gap-2 ${pad} rounded-full bg-[#17295e] hover:bg-[#8A6F3A] text-white font-kanit font-medium transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2`}
      >
        {t("ดูรายละเอียด")}
        <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
      </Link>
      {company.website && (
        <a
          href={company.website}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-2 ${pad} rounded-full border border-[#a28757] text-[#17295e] bg-white hover:bg-[#17295e] hover:border-[#17295e] hover:text-white font-kanit font-medium transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2`}
        >
          {t("เยี่ยมชมเว็บไซต์")}
          <ExternalLink className="w-4 h-4" aria-hidden="true" />
          <span className="sr-only">{t("(เปิดในแท็บใหม่)")}</span>
        </a>
      )}
    </div>
  );
}

/** Detail panel for one company (photo + gallery | content + actions) */
function CompanyPanel({ company, group }: { company: Company; group: BusinessGroup }) {
  const { t, name, lang } = useT();
  const photos = companyPhotos(company, group);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const photo = photos[photoIdx] ?? photos[0];
  const companyName = name(company.nameTh, company.nameEn);

  return (
    <article className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 p-4 sm:p-6 lg:p-8 rounded-3xl bg-white border border-[#CCA369]/30 shadow-[0_14px_40px_rgba(107,90,58,0.10)]">
      {/* Photo */}
      <div className="lg:col-span-5">
        <button
          type="button"
          onClick={() => setLightbox(photoIdx)}
          aria-label={`${t("ขยายภาพ")}: ${t(photo.alt)}`}
          className="group relative block w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#E9DFCC] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={photo.src}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="absolute inset-0"
            >
              <span className="absolute inset-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100">
                <Image src={photo.src} alt={t(photo.alt)} fill sizes="(max-width: 1024px) 100vw, 40vw" className="object-cover" />
              </span>
            </motion.span>
          </AnimatePresence>
          <ZoomBadge />
        </button>
        {photos.length > 1 && (
          <div className="mt-3 grid grid-cols-5 gap-2">
            {photos.map((p, i) => (
              <button
                key={p.src}
                type="button"
                onClick={() => setPhotoIdx(i)}
                aria-label={`${t("ดูภาพ")}: ${t(p.alt)}`}
                aria-pressed={i === photoIdx}
                className={`group relative aspect-square rounded-lg overflow-hidden border-2 transition-[border-color,opacity] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] ${
                  i === photoIdx ? "border-[#CCA369]" : "border-transparent opacity-70 hover:opacity-100"
                }`}
              >
                <span className="absolute inset-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100">
                  <Image src={p.src} alt="" fill sizes="80px" className="object-cover" />
                </span>
                <ZoomBadge className="!top-1 !right-1 !w-5 !h-5 [&_svg]:!w-2.5 [&_svg]:!h-2.5" />
              </button>
            ))}
          </div>
        )}
        <Lightbox photos={photos} index={lightbox} onIndex={(i) => { setLightbox(i); setPhotoIdx(i); }} onClose={() => setLightbox(null)} label={companyName} />
      </div>

      {/* Content */}
      <div className="lg:col-span-7 flex flex-col">
        <div className="flex items-center gap-4">
          <span className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-white border border-[#CCA369]/30 shrink-0">
            <Image src={company.logo} alt={`${t("โลโก้")} ${companyName}`} fill sizes="64px" className="object-contain p-1" />
          </span>
          <div className="min-w-0">
            <h3 className="font-kanit text-lg sm:text-xl lg:text-2xl font-semibold text-[#1F1F1F] leading-snug">
              {companyName}
            </h3>
            {company.nameEn && lang === "th" && (
              <p className="leading-relaxed font-inter text-sm sm:text-sm uppercase tracking-[0.15em] text-[#7D6532] mt-0.5">
                {company.nameEn}
              </p>
            )}
          </div>
        </div>

        {company.tagline && (
          <p className="mt-4 font-kanit text-base sm:text-lg text-[#6B5A3A]">{t(company.tagline)}</p>
        )}

        {company.facts && company.facts.length > 0 && (
          <dl
            className={`mt-5 grid gap-px rounded-2xl overflow-hidden bg-[#CCA369]/25 border border-[#CCA369]/25 ${
              company.facts.length === 1
                ? "grid-cols-1 w-full sm:w-56"
                : company.facts.length === 2
                ? "grid-cols-2 w-full sm:max-w-md"
                : "grid-cols-3"
            }`}
          >
            {company.facts.map((f) => (
              <div key={f.label} className="bg-[#FAF7F2] px-4 py-3">
                <dt className="sr-only">{t(f.label)}</dt>
                <dd className="font-playfair text-2xl sm:text-3xl font-semibold text-[#1F1F1F] leading-none">
                  {t(f.value)}
                </dd>
                <dd className="leading-relaxed mt-1.5 font-sarabun text-sm text-[#6B5A3A]">{t(f.label)}</dd>
              </div>
            ))}
          </dl>
        )}

        {company.description && (
          <p className="mt-5 font-sarabun text-[15px] sm:text-[15px] text-[#1F1F1F]/80 leading-relaxed">
            {t(company.description)}
          </p>
        )}

        <CompanyActions company={company} className="mt-6 lg:mt-auto lg:pt-6" />
      </div>
    </article>
  );
}
