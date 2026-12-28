"use client";

import { useMemo } from "react";
import { aboutV2Data, historyTimelineData, leadershipData } from "@/data/about-data";
import { useAboutCopy } from "@/i18n";
import type { AboutDict } from "@/i18n/about";
import { useSiteContent } from "@/lib/site-content";

/* ==========================================================================
   /about — edits from /admin/site-content (tab "เกี่ยวกับเรา") over the
   built-in page
   --------------------------------------------------------------------------
   Texts are site_contents rows of page 'about', pictures are site_media rows
   (slots below) in the public "site-assets" bucket. Anything not edited keeps
   the value built into the code, and so does everything when Supabase cannot
   be reached.

   Three parts of the page are lists the back office can add to, remove from
   and reorder: the timeline, the directors and the advisors. Each list is one
   site_contents row (lang 'th') holding a JSON array of item ids; the fields
   of an item are ordinary rows keyed by its id. Built-in items keep their
   ids, so their translations still apply; an item added in the back office
   has only the Thai / English text typed there (Chinese and Japanese visitors
   read the English, else the Thai).

   Everything is rendered as plain text by React; list ids and years are
   validated here again before use.
   ========================================================================== */

export const ABOUT_SLOT = {
  // New slot: the old "about/hero" may still hold an opaque photo
  hero: "about/hero-3d",
  vision: "about/vision",
  valuesPhoto: "about/values/photo",
  conduct: "about/conduct",
  chairmanPhoto: "about/chairman/photo",
  chairmanSignature: "about/chairman/signature",
  timeline: (id: string) => `about/timeline/${id}`,
  person: (id: string) => `about/person/${id}`,
};

/** site_contents keys (page 'about', lang 'th') holding a JSON array of item ids */
export const ABOUT_LIST = {
  timeline: "timeline.list",
  directors: "board.directors",
  advisors: "board.advisors",
  values: "values.list",
  principles: "conduct.list",
} as const;
export type AboutListName = keyof typeof ABOUT_LIST;

export const LIST_ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
export const LIST_MAX = 40;
/** The closing "today" step of the timeline (always last, not part of the list) */
export const PRESENT_ID = "present";

/** A saved list of ids, or null when it is missing or not a clean list */
export function parseIdList(value: string | undefined): string[] | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > LIST_MAX) return null;
    const ids = parsed.filter((v): v is string => typeof v === "string" && LIST_ID_RE.test(v) && v !== PRESENT_ID);
    return ids.length === parsed.length && new Set(ids).size === ids.length ? ids : null;
  } catch {
    return null;
  }
}

/** A Buddhist-era year the timeline accepts */
export const validYear = (n: number) => Number.isInteger(n) && n >= 2400 && n <= 2700;

/* ---------------- Built-in items and their ids ---------------- */

/** Same rows, same order as the dictionary's timeline.steps */
const TIMELINE_ROWS = historyTimelineData.rows.filter(
  (r) => r.type === "content" && /^\d+$/.test(r.yearNumber ?? "") && Number(r.yearNumber) >= aboutV2Data.timelineFrom,
);

export const TIMELINE_BUILTIN = TIMELINE_ROWS.map((r) => ({
  id: r.id,
  be: Number(r.yearNumber),
  src: r.images[0] ?? r.logo ?? "",
  isLogo: Boolean(r.isLogo),
}));

export const PRESENT_IMAGE = "/img/charoensin-group-entrance.webp";
export const ABOUT_HERO_IMAGE = "/img/about/hq-iso.webp";
export const ABOUT_HERO_IMAGE_SMALL = "/img/about/hq-iso-m.webp";
export const VISION_IMAGE = "/img/about/vision-cutout.webp";

const L = leadershipData;
export const PEOPLE_BUILTIN = {
  chairman: [{ id: "chairman", image: L.groupChairman.image }],
  vice: L.viceChairmen.map((p, i) => ({ id: `vice-${i + 1}`, image: p.image })),
  directors: L.executiveDirectors.map((p, i) => ({ id: `director-${i + 1}`, image: p.image })),
  advisors: L.advisors.map((p, i) => ({ id: `advisor-${i + 1}`, image: p.image })),
};

/* ---------------- Reader ---------------- */

export interface AboutEra {
  id: string;
  be: number;
  src: string;
  isLogo: boolean;
  title: string;
  description: string;
}

export interface AboutPerson {
  id: string;
  name: string;
  role: string;
  image: string;
  /** Short biography ("" when there is none) */
  about: string;
}

interface PersonBase {
  name: string;
  role: string;
  image: string;
  about: string;
}

/** Eyebrow of the mission compass (the same word in every language unless edited) */
export const MISSION_KICKER = "Mission";

export function useAboutContent() {
  const { lang, copy: base } = useAboutCopy();
  const site = useSiteContent();

  return useMemo(() => {
    /** The edit for this visitor's language (Thai / English only) */
    const edit = (key: string) => site.text("about", key);
    const tx = (key: string, fallback: string) => edit(key) ?? fallback;
    /** Text of an item added in the back office: own language, else English, else Thai */
    const fresh = (key: string) => edit(key) ?? site.raw("about", key, "en") ?? site.raw("about", key, "th") ?? "";
    const image = (slot: string) => {
      const m = site.media(slot);
      return m && !m.video ? m.url : undefined;
    };

    /** Ids of a list whose built-in items are numbered "1"…"n" (saved order, else the built-in one) */
    const numbered = (listKey: string, count: number) => {
      const builtIn = Array.from({ length: count }, (_, i) => String(i + 1));
      const saved = (parseIdList(site.shared("about", listKey)) ?? builtIn).filter((id) => LIST_ID_RE.test(id)).slice(0, LIST_MAX);
      return saved.length > 0 ? saved : builtIn;
    };

    const copy: AboutDict = {
      ...base,
      timeline: { ...base.timeline, kicker: tx("timeline.kicker", base.timeline.kicker), title: tx("timeline.title", base.timeline.title) },
      vision: { ...base.vision, kicker: tx("vision.kicker", base.vision.kicker), title: tx("vision.title", base.vision.title), lead: tx("vision.lead", base.vision.lead) },
      mission: { ...base.mission, kicker: tx("mission.kicker", MISSION_KICKER), title: tx("mission.title", base.mission.title), items: base.mission.items.map((m, i) => tx(`mission.item.${i + 1}`, m)) },
      values: {
        ...base.values,
        kicker: tx("values.kicker", base.values.kicker),
        title: tx("values.title", base.values.title),
        subtitle: tx("values.subtitle", base.values.subtitle),
        intro: tx("values.intro", base.values.intro),
        photoCaption: tx("values.photoCaption", base.values.photoCaption),
        // A list: the built-in values keep the ids "1"–"4", items added in the back office get their own
        items: numbered(ABOUT_LIST.values, base.values.items.length)
          .map((id) => {
            const v = base.values.items[Number(id) - 1];
            const k = (f: string) => `values.item.${id}.${f}`;
            return {
              title: v ? tx(k("title"), v.title) : fresh(k("title")),
              titleEn: site.shared("about", k("titleEn")) ?? v?.titleEn ?? "",
              description: v ? tx(k("description"), v.description) : fresh(k("description")),
            };
          })
          .filter((v) => v.title),
      },
      conduct: {
        ...base.conduct,
        eyebrow: tx("conduct.eyebrow", base.conduct.eyebrow),
        title: tx("conduct.title", base.conduct.title),
        description: tx("conduct.description", base.conduct.description),
        linkText: tx("conduct.linkText", base.conduct.linkText),
        principles: numbered(ABOUT_LIST.principles, base.conduct.principles.length)
          .map((id) => {
            const p = base.conduct.principles[Number(id) - 1];
            const k = (f: string) => `conduct.principle.${id}.${f}`;
            return { title: p ? tx(k("title"), p.title) : fresh(k("title")), text: p ? tx(k("text"), p.text) : fresh(k("text")) };
          })
          .filter((p) => p.title),
      },
      chairman: {
        ...base.chairman,
        title: tx("chairman.title", base.chairman.title),
        name: tx("chairman.name", base.chairman.name),
        role: tx("chairman.role", base.chairman.role),
        paragraphs: base.chairman.paragraphs.map((p, i) => tx(`chairman.paragraph.${i + 1}`, p)),
      },
      board: {
        ...base.board,
        kicker: tx("board.kicker", base.board.kicker),
        boardLabel: tx("board.boardLabel", base.board.boardLabel),
        advisorsLabel: tx("board.advisorsLabel", base.board.advisorsLabel),
        title: tx("board.title", base.board.title),
        subtitle: tx("board.subtitle", base.board.subtitle),
        advisorsDescription: tx("board.advisorsDescription", base.board.advisorsDescription),
      },
    };

    /* ----- Timeline ----- */
    const builtInEra = new Map(TIMELINE_BUILTIN.map((r, i) => [r.id, { ...r, step: base.timeline.steps[i] }]));
    const era = (id: string): AboutEra | null => {
      const b = builtInEra.get(id);
      const k = (field: string) => `timeline.item.${id}.${field}`;
      const year = Number(site.shared("about", k("year")));
      const be = validYear(year) ? year : b?.be;
      const title = b ? tx(k("title"), b.step?.title ?? "") : fresh(k("title"));
      if (!be || !title) return null;
      const style = site.shared("about", k("style"));
      return {
        id,
        be,
        title,
        description: b ? tx(k("description"), b.step?.description ?? "") : fresh(k("description")),
        src: image(ABOUT_SLOT.timeline(id)) ?? (b?.src || PRESENT_IMAGE),
        isLogo: style === "logo" ? true : style === "photo" ? false : (b?.isLogo ?? false),
      };
    };
    const builtInIds = TIMELINE_BUILTIN.map((r) => r.id);
    const listed = (parseIdList(site.shared("about", ABOUT_LIST.timeline)) ?? builtInIds).map(era).filter((e): e is AboutEra => e !== null);
    const eras = listed.length > 0 ? listed : builtInIds.map(era).filter((e): e is AboutEra => e !== null);

    /* ----- People ----- */
    const B = base.board;
    const builtInPerson = new Map<string, PersonBase>();
    builtInPerson.set("chairman", { ...L.groupChairman, ...B.chairman, about: B.chairman.bio || L.groupChairman.bio || "" });
    L.viceChairmen.forEach((p, i) => builtInPerson.set(`vice-${i + 1}`, { ...p, ...B.vice[i], about: B.vice[i]?.bio || p.bio || "" }));
    L.executiveDirectors.forEach((p, i) => builtInPerson.set(`director-${i + 1}`, { ...p, ...B.directors[i], about: p.bio ?? "" }));
    L.advisors.forEach((p, i) => builtInPerson.set(`advisor-${i + 1}`, { ...p, ...B.advisors[i], about: B.advisors[i]?.desc || p.desc || "" }));

    const person = (id: string): AboutPerson | null => {
      const b = builtInPerson.get(id);
      const k = (field: string) => `person.${id}.${field}`;
      const name = b ? tx(k("name"), b.name) : fresh(k("name"));
      const photo = image(ABOUT_SLOT.person(id)) ?? b?.image;
      if (!name || !photo) return null;
      return { id, name, image: photo, role: b ? tx(k("role"), b.role) : fresh(k("role")), about: b ? tx(k("bio"), b.about) : fresh(k("bio")) };
    };
    const people = (list: AboutListName | null, builtIn: { id: string }[]) => {
      const ids = builtIn.map((p) => p.id);
      const saved = list ? parseIdList(site.shared("about", ABOUT_LIST[list])) : null;
      const out = (saved ?? ids).map(person).filter((p): p is AboutPerson => p !== null);
      return out.length > 0 ? out : ids.map(person).filter((p): p is AboutPerson => p !== null);
    };

    return {
      lang,
      copy,
      /** A plain edit for this visitor's language, or undefined */
      edit,
      images: {
        hero: image(ABOUT_SLOT.hero),
        vision: image(ABOUT_SLOT.vision),
        valuesPhoto: image(ABOUT_SLOT.valuesPhoto),
        conduct: image(ABOUT_SLOT.conduct),
        chairmanPhoto: image(ABOUT_SLOT.chairmanPhoto),
        chairmanSignature: image(ABOUT_SLOT.chairmanSignature),
        present: image(ABOUT_SLOT.timeline(PRESENT_ID)),
      },
      eras,
      board: {
        chairman: people(null, PEOPLE_BUILTIN.chairman)[0],
        vice: people(null, PEOPLE_BUILTIN.vice),
        directors: people("directors", PEOPLE_BUILTIN.directors),
        advisors: people("advisors", PEOPLE_BUILTIN.advisors),
      },
    };
  }, [lang, base, site]);
}
