"use client";

import { useMemo } from "react";
import { activityShots, foundationGallery, foundationImpact, foundationLogo } from "@/data/foundation-data";
import { useFoundationCopy } from "@/i18n";
import type { FoundationDict } from "@/i18n/foundation";
import { useSiteContent } from "@/lib/site-content";

/* ==========================================================================
   /foundation — edits from /admin/site-content (tab "มูลนิธิ") over the
   built-in page
   --------------------------------------------------------------------------
   Texts are site_contents rows of page 'foundation', pictures are site_media
   rows (slots below) in the public "site-assets" bucket. Anything not edited
   keeps the value built into the code, and so does everything when Supabase
   cannot be reached. Thai edits show to Thai visitors, English edits to
   English visitors; Chinese and Japanese keep the built-in translations.
   Numbers and pictures apply to every language.

   The page has 4 pillars and 4 projects by design (the stacked deck, the
   curved showcase and the photo board are laid out for them), so the back
   office edits these but cannot add or remove one.
   ========================================================================== */

export const FOUNDATION_SLOT = {
  logo: "foundation/logo",
  pillar: (n: number) => `foundation/pillar/${n}`,
  item: (n: number) => `foundation/item/${n}`,
};

/** Digits of a saved number ("15,000,000" → 15000000), or undefined */
const numberOf = (value: string | undefined) => {
  if (!value) return undefined;
  const n = Number(value.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n >= 0 && n <= 1e12 ? n : undefined;
};

export function useFoundationContent() {
  const base = useFoundationCopy();
  const site = useSiteContent();

  return useMemo(() => {
    const edit = (key: string) => site.text("foundation", key);
    const tx = (key: string, fallback: string) => edit(key) ?? fallback;
    const shared = (key: string) => site.shared("foundation", key);
    const image = (slot: string) => {
      const m = site.media(slot);
      return m && !m.video && !m.pdf ? m.url : undefined;
    };

    const h = base.hero;
    const quoteLead = tx("hero.quoteLead", h.quoteLead);
    const quoteWords = h.quoteWords.map((w, i) => tx(`hero.quoteWord.${i + 1}`, w));
    const intention = edit("book.intention.quote");

    const copy: FoundationDict = {
      ...base,
      hero: {
        ...h,
        eyebrow: tx("hero.eyebrow", h.eyebrow),
        title: h.title.map((w, i) => tx(`hero.title.${i + 1}`, w)),
        accent: tx("hero.accent", h.accent),
        quoteLead,
        quoteWords,
        // Screen-reader sentence: follows the edited parts when any of them changed
        quote: edit("hero.quoteLead") || edit("hero.quoteWord.1") ? `${quoteLead}${quoteWords[0] ?? ""}${h.quoteTail}` : h.quote,
        cta: tx("hero.cta", h.cta),
        pillars: h.pillars.map((p, i) => ({ name: p.name, area: tx(`pillar.${i + 1}.area`, p.area) })),
      },
      about: {
        ...base.about,
        title: tx("about.title", base.about.title),
        story: tx("about.story", base.about.story),
        objectives: base.about.objectives.map((o, i) => tx(`about.objective.${i + 1}`, o)),
        partners: base.about.partners.map((p, i) => tx(`about.partner.${i + 1}`, p)),
      },
      impact: {
        ...base.impact,
        lead: tx("impact.lead", base.impact.lead),
        stats: base.impact.stats.map((s, i) => tx(`stat.${i + 1}.label`, s)),
        pillars: base.impact.pillars.map((p, i) => ({
          name: tx(`pillar.${i + 1}.name`, p.name),
          desc: tx(`pillar.${i + 1}.desc`, p.desc),
          projects: p.projects.map((x, j) => tx(`pillar.${i + 1}.project.${j + 1}.title`, x)),
        })),
      },
      gallery: {
        ...base.gallery,
        items: base.gallery.items.map((it, i) => ({ caption: tx(`item.${i + 1}.caption`, it.caption), place: tx(`item.${i + 1}.place`, it.place) })),
      },
      mission: { ...base.mission, eyebrow: tx("mission.eyebrow", base.mission.eyebrow), title: tx("mission.title", base.mission.title), accent: tx("mission.accent", base.mission.accent) },
      showcase: { ...base.showcase, eyebrow: tx("showcase.eyebrow", base.showcase.eyebrow), title: tx("showcase.title", base.showcase.title), accent: tx("showcase.accent", base.showcase.accent) },
      board: {
        ...base.board,
        eyebrow: tx("board.eyebrow", base.board.eyebrow),
        title: tx("board.title", base.board.title),
        accent: tx("board.accent", base.board.accent),
        lead: tx("board.lead", base.board.lead),
      },
      contact: {
        ...base.contact,
        eyebrow: tx("contact.eyebrow", base.contact.eyebrow),
        title: tx("contact.title", base.contact.title),
        accent: tx("contact.accent", base.contact.accent),
        lead: tx("contact.lead", base.contact.lead),
        support: tx("contact.support", base.contact.support),
      },
      book: {
        ...base.book,
        cover: { ...base.book.cover, name: tx("book.cover.name", base.book.cover.name), year: tx("book.cover.year", base.book.cover.year) },
        start: { ...base.book.start, title: tx("book.start.title", base.book.start.title), body: tx("book.start.body", base.book.start.body) },
        journey: {
          ...base.book.journey,
          title: tx("book.journey.title", base.book.journey.title),
          accent: tx("book.journey.accent", base.book.journey.accent),
          lead: tx("book.journey.lead", base.book.journey.lead),
          body: tx("book.journey.body", base.book.journey.body),
        },
        intention: {
          ...base.book.intention,
          quote: intention ?? base.book.intention.quote,
          by: tx("book.intention.by", base.book.intention.by),
          // The built-in text is a "waiting for the statement" note, shown greyed out
          pending: intention ? false : base.book.intention.pending,
        },
        transparency: {
          ...base.book.transparency,
          title: tx("book.transparency.title", base.book.transparency.title),
          accent: tx("book.transparency.accent", base.book.transparency.accent),
          body: tx("book.transparency.body", base.book.transparency.body),
        },
      },
    };

    const stats = foundationImpact.stats.map((s, i) => ({
      value: numberOf(shared(`stat.${i + 1}.value`)) ?? s.value,
      suffix: shared(`stat.${i + 1}.suffix`) ?? s.suffix,
    }));
    const pillars = foundationImpact.pillars.map((p, i) => ({
      ...p,
      image: image(FOUNDATION_SLOT.pillar(i + 1)) ?? p.image,
      projects: p.projects.map((x, j) => ({ ...x, amount: numberOf(shared(`pillar.${i + 1}.project.${j + 1}.amount`)) ?? x.amount })),
    }));
    const items = foundationGallery.items.map((it, i) => ({
      ...it,
      src: image(FOUNDATION_SLOT.item(i + 1)) ?? it.src,
      amount: numberOf(shared(`item.${i + 1}.amount`)) ?? it.amount,
    }));
    // The photo board shows each project photo in three crops
    const shots = activityShots.map((s) => ({ ...s, src: items[s.item]?.src ?? s.src }));

    return { copy, stats, pillars, items, shots, logo: image(FOUNDATION_SLOT.logo) ?? foundationLogo };
  }, [base, site]);
}
