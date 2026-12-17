"use client";

import { useMemo } from "react";
import { ACTIVITY_CROPS, foundationGallery, foundationImpact, foundationLogo } from "@/data/foundation-data";
import { LIST_ID_RE, LIST_MAX, parseIdList } from "@/lib/about-content";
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

   The page has 4 pillars by design (the stacked deck is laid out for them).
   The showcase projects are a list: one row 'item.list' (lang 'th') holds
   the JSON array of ids in display order; the built-in four keep the ids
   "1"–"4". Each pillar lists up to PROJECT_SLOTS supported projects.
   ========================================================================== */

export const FOUNDATION_SLOT = {
  logo: "foundation/logo",
  pillar: (n: number) => `foundation/pillar/${n}`,
  item: (id: number | string) => `foundation/item/${id}`,
  /** Photo on the first page of the "our journey" book; falls back to the 4th showcase project */
  bookStart: "foundation/book/start",
};

export const FOUNDATION_ITEM_LIST = "item.list";
/** Built-in showcase projects keep these ids, so their translations and photos still apply */
export const ITEM_BUILTIN = foundationGallery.items.map((it, i) => ({ ...it, id: String(i + 1), index: i }));
/** Supported projects the back office can list under one pillar */
export const PROJECT_SLOTS = 4;
const FRAMES = foundationGallery.items.map((it) => it.frame);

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

    /** Text of an item added in the back office: visitor's language → English → Thai */
    const fresh = (key: string) => edit(key) ?? site.raw("foundation", key, "en") ?? site.raw("foundation", key, "th") ?? "";

    /* ----- Showcase projects (list) ----- */
    const pillarCount = foundationImpact.pillars.length;
    const listed = (parseIdList(shared(FOUNDATION_ITEM_LIST)) ?? ITEM_BUILTIN.map((b) => b.id)).slice(0, LIST_MAX);
    const project = (id: string, order: number) => {
      if (!LIST_ID_RE.test(id)) return null;
      const b = ITEM_BUILTIN.find((x) => x.id === id);
      const k = (field: string) => `item.${id}.${field}`;
      const caption = b ? tx(k("caption"), base.gallery.items[b.index]?.caption ?? b.caption) : fresh(k("caption"));
      const src = image(FOUNDATION_SLOT.item(id)) ?? b?.src;
      if (!caption || !src) return null;
      const pillar = Number(shared(k("pillar")));
      return {
        id,
        src,
        caption,
        place: b ? tx(k("place"), base.gallery.items[b.index]?.place ?? b.place) : fresh(k("place")),
        amount: numberOf(shared(k("amount"))) ?? b?.amount ?? 0,
        pillar: Number.isInteger(pillar) && pillar >= 1 && pillar <= pillarCount ? pillar - 1 : (b?.pillar ?? 0),
        frame: b?.frame ?? FRAMES[order % FRAMES.length],
      };
    };
    type Project = NonNullable<ReturnType<typeof project>>;
    let items = listed.map(project).filter((p): p is Project => p !== null);
    if (items.length === 0) items = ITEM_BUILTIN.map((b, i) => project(b.id, i)).filter((p): p is Project => p !== null);

    /* ----- Projects listed under each pillar (up to PROJECT_SLOTS, empty slots skipped) ----- */
    const pillarProjects = foundationImpact.pillars.map((p, i) =>
      Array.from({ length: PROJECT_SLOTS }, (_, j) => {
        const b = p.projects[j];
        const key = `pillar.${i + 1}.project.${j + 1}`;
        const title = b ? tx(`${key}.title`, base.impact.pillars[i]?.projects[j] ?? b.title) : fresh(`${key}.title`);
        return title ? { title, amount: numberOf(shared(`${key}.amount`)) ?? b?.amount ?? 0 } : null;
      }).filter((x): x is { title: string; amount: number } => x !== null),
    );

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
          projects: pillarProjects[i].map((x) => x.title),
        })),
      },
      gallery: {
        ...base.gallery,
        items: items.map((it) => ({ caption: it.caption, place: it.place })),
      },
      mission: { ...base.mission, noProjects: tx("mission.noProjects", base.mission.noProjects), eyebrow: tx("mission.eyebrow", base.mission.eyebrow), title: tx("mission.title", base.mission.title), accent: tx("mission.accent", base.mission.accent) },
      showcase: { ...base.showcase, hint: tx("showcase.hint", base.showcase.hint), eyebrow: tx("showcase.eyebrow", base.showcase.eyebrow), title: tx("showcase.title", base.showcase.title), accent: tx("showcase.accent", base.showcase.accent) },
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
        under: tx("contact.under", base.contact.under),
      },
      book: {
        ...base.book,
        hint: tx("book.hint", base.book.hint),
        openLabel: tx("book.openLabel", base.book.openLabel),
        close: tx("book.close", base.book.close),
        prev: tx("book.prev", base.book.prev),
        next: tx("book.next", base.book.next),
        swipe: tx("book.swipe", base.book.swipe),
        network: { ...base.book.network, eyebrow: tx("book.network.eyebrow", base.book.network.eyebrow) },
        cover: { ...base.book.cover, tag: tx("book.cover.tag", base.book.cover.tag), name: tx("book.cover.name", base.book.cover.name), year: tx("book.cover.year", base.book.cover.year) },
        start: { ...base.book.start, eyebrow: tx("book.start.eyebrow", base.book.start.eyebrow), yearLabel: tx("book.start.yearLabel", base.book.start.yearLabel), year: shared("book.start.year") ?? base.book.start.year, title: tx("book.start.title", base.book.start.title), body: tx("book.start.body", base.book.start.body) },
        journey: {
          ...base.book.journey,
          eyebrow: tx("book.journey.eyebrow", base.book.journey.eyebrow),
          title: tx("book.journey.title", base.book.journey.title),
          accent: tx("book.journey.accent", base.book.journey.accent),
          lead: tx("book.journey.lead", base.book.journey.lead),
          body: tx("book.journey.body", base.book.journey.body),
          milestones: base.book.journey.milestones.map((m, i) => ({ when: tx(`book.journey.milestone.${i + 1}.when`, m.when), what: tx(`book.journey.milestone.${i + 1}.what`, m.what) })),
        },
        intention: {
          ...base.book.intention,
          eyebrow: tx("book.intention.eyebrow", base.book.intention.eyebrow),
          quote: intention ?? base.book.intention.quote,
          by: tx("book.intention.by", base.book.intention.by),
          // The built-in text is a "waiting for the statement" note, shown greyed out
          pending: intention ? false : base.book.intention.pending,
        },
        transparency: {
          ...base.book.transparency,
          eyebrow: tx("book.transparency.eyebrow", base.book.transparency.eyebrow),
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
      projects: pillarProjects[i],
    }));
    // The photo board shows each project photo in three crops
    const shots = ACTIVITY_CROPS.flatMap((crop) => items.map((it, i) => ({ src: it.src, item: i, ...crop })));

    return { copy, stats, pillars, items, shots, logo: image(FOUNDATION_SLOT.logo) ?? foundationLogo, bookPhoto: image(FOUNDATION_SLOT.bookStart) ?? items[3]?.src };
  }, [base, site]);
}
