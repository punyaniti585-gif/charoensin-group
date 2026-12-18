"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { companyHref, getAffiliates } from "@/data/businesses-data";
import { SLOT, useMenuCategories, useSiteContent } from "@/lib/site-content";
import { useT } from "@/i18n";

const AFFILIATES = getAffiliates();
/** Short Thai legal name of an affiliate ("บจก. …", also its i18n key), as in the navbar dropdown */
const AFFILIATE_LABEL = new Map(AFFILIATES.map((a) => [a.id, a.label]));

/** Every company in the 5 groups (same list as the mega menu) */
const listCompanies = (categories: ReturnType<typeof useMenuCategories>) =>
  categories.flatMap((cat) =>
  cat.companies.map((c) => ({
    id: c.id,
    shortName: c.shortName,
    nameTh: c.nameTh,
    nameEn: c.nameEn,
    logo: c.logo,
    number: cat.number,
    group: cat.key,
    href: companyHref(c.id, cat.key),
  })),
  );
type ListedCompany = ReturnType<typeof listCompanies>[number];

/** Hero "บริษัทในเครือ" panel: the 13 affiliates, by business group */
const HERO_AFFILIATES = ["csa", "cpl", "manwood", "ttn", "smn", "adb", "eagle", "csr", "unitel", "mitsufuku", "csj", "ccap", "tws"];
const heroCompanies = (all: ListedCompany[]) =>
  HERO_AFFILIATES.map((id) => all.find((c) => c.id === id)).filter((c): c is ListedCompany => !!c);

/** Event the /businesses chapters listen to: open a company tab in place */
export const OPEN_COMPANY_EVENT = "csg:open-company";
export type OpenCompanyDetail = { id: string; group: string };
const ease = [0.22, 1, 0.36, 1] as const;

const HERO_BUTTON =
  "group inline-flex items-center gap-2 px-5 py-3 rounded-full border border-[#a28757] bg-white/70 text-[#17295e] hover:bg-[#17295e] hover:border-[#17295e] hover:text-white font-kanit text-sm font-medium transition-colors duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2";

/**
 * "บริษัทในเครือ ▾"
 *  - variant "mega": inside the Navbar mega menu; the 13 affiliate companies
 *    linking to /businesses/[slug]; opens on hover or click, 2 columns.
 *  - variant "hero": the /businesses hero button only. The hero owns the
 *    open state and renders <AffiliatesHeroPanel> in its own flow, so the
 *    panel expands downward inside the hero and never covers the headline.
 */
export default function AffiliatesMenu(
  props:
    | { variant: "mega"; onNavigate?: () => void; className?: string }
    | { variant: "hero"; open: boolean; onToggle: () => void; panelId: string; className?: string },
) {
  const { t } = useT();
  if (props.variant === "hero") {
    return (
      <button
        type="button"
        aria-expanded={props.open}
        aria-controls={props.panelId}
        onClick={props.onToggle}
        className={`${HERO_BUTTON} ${props.className ?? ""}`}
      >
        {t("บริษัทในเครือ")}
        <ChevronDown
          className={`w-4 h-4 transition-transform duration-300 motion-reduce:transition-none ${props.open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
    );
  }
  return <MegaAffiliates onNavigate={props.onNavigate} className={props.className} />;
}

/**
 * Hero panel: the 13 affiliate companies in a wide logo grid, in the
 * hero's normal flow (pushes the content down). Picking a company opens its
 * tab on this page (no reload) and keeps ?company= in the URL.
 */
export function AffiliatesHeroPanel({ id, onClose }: { id: string; onClose: (refocus?: boolean) => void }) {
  const { t, name } = useT();
  const ref = useRef<HTMLDivElement>(null);
  // Names and logos follow the edits made in /admin/site-content
  const COMPANIES = heroCompanies(listCompanies(useMenuCategories()));

  // Esc closes; bring the whole panel into view once it has expanded
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose(true);
    window.addEventListener("keydown", onKey);
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // after the enter animation, so the measured box is final
    const timer = window.setTimeout(() => ref.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "nearest" }), 380);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(timer);
    };
  }, [onClose]);

  const pick = (e: React.MouseEvent, c: ListedCompany) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onClose();
    history.replaceState(null, "", c.href);
    window.dispatchEvent(new CustomEvent<OpenCompanyDetail>(OPEN_COMPANY_EVENT, { detail: { id: c.id, group: c.group } }));
  };

  return (
    <div ref={ref} id={id} className="scroll-mb-4 rounded-2xl border border-[#C8A96A]/60 bg-[#FAF6EE] p-3 sm:p-4 shadow-[0_18px_44px_rgba(23,41,94,0.10)]">
      <p className="leading-relaxed px-2 pb-2 mb-1 border-b border-[#CCA369]/30 font-inter text-sm uppercase tracking-[0.2em] text-[#7D6532]">
        {t("บริษัทในเครือ")} · {COMPANIES.length}
      </p>
      <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-2 gap-y-0.5">
        {COMPANIES.map((c) => {
          // Thai legal name (as in the navbar dropdown); other languages via the i18n phrase table
          const label = name(AFFILIATE_LABEL.get(c.id) ?? c.nameTh, c.nameEn);
          return (
          <li key={c.id}>
            <a
              href={c.href}
              onClick={(e) => pick(e, c)}
              title={name(c.nameTh, c.nameEn)}
              className="group flex items-center gap-3 py-2 px-2 sm:px-3 rounded-xl transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
            >
              <span className="logo-plate relative block h-10 w-20 shrink-0">
                <Image src={c.logo} alt="" fill sizes="80px" className="object-contain mix-blend-multiply" />
              </span>
              <span className="min-w-0 flex-1 leading-snug font-kanit text-sm font-medium text-[#17295e]">{label}</span>
              <span className="shrink-0 font-playfair text-sm text-[#7D6532]">{c.number}</span>
            </a>
          </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Navbar mega-menu dropdown (13 affiliates → /businesses/[slug]) */
function MegaAffiliates({ onNavigate, className = "" }: { onNavigate?: () => void; className?: string }) {
  const { t, name } = useT();
  const site = useSiteContent();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const close = useCallback((refocus = false) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close(true);
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) close();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, close]);

  return (
    <div ref={wrapRef} className={`relative ${className}`} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#CCA369]/60 text-sm font-medium text-[#6B5A3A] hover:border-[#a28757] hover:text-[#17295e] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CCA369]"
      >
        {t("บริษัทในเครือ")}
        <ChevronDown
          className={`w-4 h-4 transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          // pt-2 bridges the gap so the hover doesn't drop between button and panel
          <motion.div
            id={panelId}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease }}
            className="absolute right-0 top-full z-20 pt-2 w-[min(520px,90vw)]"
          >
            <div className="rounded-2xl border border-[#C8A96A]/60 bg-[#FAF6EE] p-3 shadow-[0_20px_50px_rgba(23,41,94,0.16)]">
              <p className="leading-relaxed px-2 pb-2 mb-1 border-b border-[#CCA369]/30 font-inter text-sm uppercase tracking-[0.2em] text-[#7D6532]">
                {t("บริษัทในเครือ")} · {AFFILIATES.length}
              </p>
              <ul className="grid gap-1 grid-cols-2">
                {AFFILIATES.map((a) => ({ ...a, logo: site.media(SLOT.companyLogo(a.id))?.url ?? a.logo })).map((a) => (
                  <li key={a.id}>
                    <Link
                      href={a.href}
                      onClick={() => {
                        setOpen(false);
                        onNavigate?.();
                      }}
                      className="group flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
                    >
                      <span className="min-w-0 font-kanit text-sm leading-snug text-[#1F1F1F]/85 group-hover:text-[#17295e] transition-colors">
                        {name(a.label)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
