"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Building2, ChevronRight, MapPin, Phone, Search } from "lucide-react";
import { useT, fill } from "@/i18n";
import { companyHref } from "@/data/businesses-data";
import { useContactPage } from "@/lib/global-content";
import {
  LOCATION_GROUPS,
  mapEmbedUrl,
  mapLinkUrl,
  telHref,
  type CompanyLocation,
  type LocationGroup,
} from "@/data/locations-data";
import { SectionCard, SectionHeader, inputClass } from "./shared";

const ZH_NAME = "陳振誠集團";
/** Rows shown before "view all" */
const COLLAPSED = 7;

/**
 * "สถานที่ตั้ง" — search by affiliate name, filter by the 5 business groups,
 * pick a company; the info card and the Google Map follow the selection.
 */
export default function ContactLocations() {
  const page = useContactPage();
  const c = page.contact.locations;
  const companyLocations = page.locations;
  const { t, name, lang } = useT();
  const zh = lang === "zh-CN" || lang === "zh-TW";

  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<LocationGroup | "">("");
  const [selectedId, setSelectedId] = useState(companyLocations[0].id);
  const [expanded, setExpanded] = useState(false);

  const label = (l: CompanyLocation) => (l.id === "csg-main" && zh ? ZH_NAME : name(l.nameTh, l.nameEn));

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return companyLocations.filter((l) => {
      if (group && l.group !== group) return false;
      if (!q) return true;
      return l.nameTh.toLowerCase().includes(q) || l.nameEn.toLowerCase().includes(q);
    });
  }, [query, group, companyLocations]);

  const filtering = query.trim() !== "" || group !== "";
  const visible = filtering || expanded ? matches : matches.slice(0, COLLAPSED);
  const selected = companyLocations.find((l) => l.id === selectedId) ?? companyLocations[0];
  const selectedName = label(selected);
  const groupLabel = selected.group ? t(LOCATION_GROUPS.find((g) => g.id === selected.group)?.label ?? "") : c.groupOffice;

  return (
    <SectionCard id="locations" aria-labelledby="contact-locations-title" className="scroll-mt-28">
      <SectionHeader id="contact-locations-title" eyebrow={c.eyebrow} title={c.title} lead={c.lead} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)] lg:gap-7">
        {/* ---------------- Search + list ---------------- */}
        <div className="flex min-w-0 flex-col rounded-2xl border border-[#C8A96A]/35 bg-[#FDFBF6] p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:grid-cols-1 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <div className="relative">
              <label htmlFor="location-search" className="sr-only">
                {c.search}
              </label>
              <input
                id="location-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={c.search}
                maxLength={80}
                className={`${inputClass} pr-11`}
              />
              <Search aria-hidden className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D6532]" />
            </div>
            <div>
              <label htmlFor="location-group" className="sr-only">
                {c.groupFilter}
              </label>
              <select
                id="location-group"
                value={group}
                onChange={(e) => setGroup(e.target.value as LocationGroup | "")}
                className={inputClass}
              >
                <option value="">{c.allGroups}</option>
                {LOCATION_GROUPS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {t(g.label)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ul aria-label={c.listLabel} className="mt-4 max-h-[26rem] flex-1 overflow-y-auto rounded-xl border border-[#17295e]/10 bg-white">
            {visible.map((l) => {
              const active = l.id === selected.id;
              return (
                <li key={l.id} className="border-b border-[#17295e]/8 last:border-b-0">
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(l.id)}
                    className={`flex w-full items-center gap-3 px-4 py-3 text-left font-sarabun text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C8A96A] ${
                      active ? "bg-[#FAF3E3] text-[#17295e] shadow-[inset_3px_0_0_#C8A96A]" : "text-[#17295e]/80 hover:bg-[#FAF8F3]"
                    }`}
                  >
                    <Building2 aria-hidden className="h-4 w-4 shrink-0 text-[#7D6532]" />
                    <span className="min-w-0 flex-1">{label(l)}</span>
                    <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-[#7D6532]" />
                  </button>
                </li>
              );
            })}
            {visible.length === 0 && <li className="leading-relaxed px-4 py-6 text-center font-sarabun text-[15px] text-[#17295e]/70">{c.empty}</li>}
          </ul>

          <p aria-live="polite" className="sr-only">
            {visible.length}
          </p>

          {!filtering && matches.length > COLLAPSED && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
              className="mt-4 inline-flex w-fit items-center gap-2 rounded-full font-kanit text-sm text-[#17295e] transition-colors hover:text-[#7D6532] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
            >
              {expanded ? c.showLess : fill(c.viewAll, { n: companyLocations.length })}
              <ArrowRight aria-hidden className={`h-4 w-4 transition-transform ${expanded ? "-rotate-90" : ""}`} />
            </button>
          )}
        </div>

        {/* ---------------- Map + info card ---------------- */}
        <div className="relative flex min-w-0 flex-col gap-4">
          <div
            aria-live="polite"
            className="rounded-2xl border border-[#C8A96A]/45 bg-white p-5 lg:absolute lg:right-4 lg:top-4 lg:z-10 lg:w-[min(22rem,60%)] lg:shadow-[0_12px_32px_rgba(23,41,94,0.14)]"
          >
            <p className="leading-relaxed font-inter text-sm uppercase tracking-[0.2em] text-[#7D6532]">{c.position}</p>
            <h3 className="mt-2 font-kanit text-lg leading-snug text-[#17295e]">{selectedName}</h3>
            <p className="leading-relaxed mt-1 font-sarabun text-sm text-[#7D6532]">{groupLabel}</p>
            <p className="mt-3 flex gap-2 font-sarabun text-[15px] leading-relaxed text-[#17295e]/75">
              <MapPin aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-[#7D6532]" />
              <span className="whitespace-pre-line">{selected.address}</span>
            </p>
            <a
              href={telHref(selected.phone)}
              className="mt-2 flex w-fit items-center gap-2 font-inter text-sm font-medium text-[#17295e] hover:text-[#7D6532]"
            >
              <Phone aria-hidden className="h-4 w-4 text-[#7D6532]" />
              {selected.phone}
            </a>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#17295e]/10 pt-3 font-kanit text-sm">
              <a
                href={selected.mapUrl ?? mapLinkUrl(selected.mapQuery)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#17295e] hover:text-[#7D6532]"
              >
                {c.viewMap}
                <ArrowRight aria-hidden className="h-3.5 w-3.5" />
              </a>
              {selected.companyId && (
                <Link href={companyHref(selected.companyId)} className="inline-flex items-center gap-1.5 text-[#17295e] hover:text-[#7D6532]">
                  {c.company}
                  <ArrowRight aria-hidden className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>

          <div className="relative min-h-[20rem] flex-1 overflow-hidden rounded-2xl border border-[#17295e]/10 bg-[#E9EEF0] sm:min-h-[26rem] lg:min-h-[34rem]">
            <iframe
              key={selected.id}
              title={fill(c.mapTitle, { name: selectedName })}
              src={mapEmbedUrl(selected.mapQuery)}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="absolute inset-0 h-full w-full border-0"
            />
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
