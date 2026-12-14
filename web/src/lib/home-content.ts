"use client";

import { useMemo } from "react";
import { heroPillars, type HeroPillar } from "@/components/home/hero-data";
import { growthMilestones, philosophies } from "@/data/home-data";
import { useHomeCopy } from "@/i18n";
import type { HomeDict } from "@/i18n/home";
import { LIST_ID_RE, LIST_MAX, parseIdList } from "@/lib/about-content";
import { SLOT, useSiteContent } from "@/lib/site-content";

/* ==========================================================================
   Home page — the copy edited in /admin/site-content (tab "หน้าแรก", page
   'home') laid over the built-in dictionary (src/i18n/home.ts).
   --------------------------------------------------------------------------
   Same shape as useHomeCopy(), so the sections read it the same way.
   Thai / English edits show to Thai / English visitors; Chinese and Japanese
   keep the built-in translations (items added in the back office fall back
   English → Thai). The "about" block (title, paragraphs, stats, slides) is
   overlaid in ManifestoSection.

   Philosophy is a list: one row 'philosophy.list' (lang 'th') holds the JSON
   array of ids in display order; the number shown (01, 02 …) is the position.
   ========================================================================== */

export const HOME_LIST = { philosophy: "philosophy.list" } as const;
export const HOME_SLOT = { philosophy: (id: string) => `home/philosophy/${id}` };

/** Built-in philosophies keep these ids, so their translations still apply */
export const PHILOSOPHY_BUILTIN = philosophies.map((p, i) => ({ ...p, id: `p${i + 1}`, index: i }));

export interface PhilosophyItem {
  id: string;
  number: string;
  image: string | null;
  imageAlt: string;
  imagePosition: string;
  title: string;
  enTitle: string;
  desc: string;
}

export type HomeContent = Omit<HomeDict, "philosophy"> & {
  philosophy: Omit<HomeDict["philosophy"], "items"> & { items: PhilosophyItem[] };
  /** The five hero cards with the group covers uploaded in the back office */
  pillars: HeroPillar[];
  /** Growth milestones: figure (%) from the back office over the built-in one */
  growth: { year: string; value: number; desc: string }[];
};

const pad2 = (n: number) => String(n).padStart(2, "0");

export function useHomeContent(): HomeContent {
  const base = useHomeCopy();
  const site = useSiteContent();
  return useMemo(() => {
    const tx = (key: string, fallback: string) => site.text("home", key) ?? fallback;
    /** Text of an item added in the back office: visitor's language → English → Thai */
    const fresh = (key: string) => site.text("home", key) ?? site.raw("home", key, "en") ?? site.raw("home", key, "th") ?? "";

    const ids = (parseIdList(site.shared("home", HOME_LIST.philosophy)) ?? PHILOSOPHY_BUILTIN.map((p) => p.id)).slice(0, LIST_MAX);
    const items = ids
      .map((id): Omit<PhilosophyItem, "number"> | null => {
        if (!LIST_ID_RE.test(id)) return null;
        const b = PHILOSOPHY_BUILTIN.find((p) => p.id === id);
        const k = (f: string) => `philosophy.${id}.${f}`;
        const title = b ? tx(k("title"), base.philosophy.items[b.index]?.title ?? b.title) : fresh(k("title"));
        if (!title) return null;
        return {
          id,
          image: site.media(HOME_SLOT.philosophy(id))?.url ?? b?.image ?? null,
          imageAlt: b?.imageAlt ?? "",
          imagePosition: b?.imagePosition ?? "center",
          title,
          enTitle: site.shared("home", k("enTitle")) ?? b?.enTitle ?? "",
          desc: b ? tx(k("desc"), base.philosophy.items[b.index]?.desc ?? b.desc) : fresh(k("desc")),
        };
      })
      .filter((p): p is Omit<PhilosophyItem, "number"> => p !== null)
      .map((p, i) => ({ ...p, number: pad2(i + 1) }));

    const percent = (key: string, fallback: number) => {
      const n = Number(site.shared("home", key));
      return Number.isFinite(n) && n > 0 && n <= 9999 ? n : fallback;
    };
    const milestones = base.global.milestones.map((m, i) => ({
      year: site.shared("home", `global.milestone.${i + 1}.year`) ?? m.year,
      desc: tx(`global.milestone.${i + 1}.desc`, m.desc),
    }));

    return {
      ...base,
      hero: {
        ...base.hero,
        script: site.shared("home", "hero.script") ?? base.hero.script,
        display: tx("hero.display", base.hero.display),
        eyebrow: tx("hero.eyebrow", base.hero.eyebrow),
        title: tx("hero.title", base.hero.title),
        tagline: tx("hero.tagline", base.hero.tagline),
        contact: tx("hero.contact", base.hero.contact),
        pillars: Object.fromEntries(
          heroPillars.map((p) => [
            p.id,
            {
              name: tx(`hero.pillar.${p.id}.name`, base.hero.pillars[p.id]?.name ?? p.nameTh),
              tagline: tx(`hero.pillar.${p.id}.tagline`, base.hero.pillars[p.id]?.tagline ?? p.tagline),
            },
          ]),
        ),
      },
      manifesto: { ...base.manifesto, tag: site.shared("home", "about.tag") ?? base.manifesto.tag, cta: tx("about.cta", base.manifesto.cta) },
      global: {
        ...base.global,
        eyebrow: tx("global.eyebrow", base.global.eyebrow),
        title: tx("global.title", base.global.title),
        lead: tx("global.lead", base.global.lead),
        sub: tx("global.sub", base.global.sub),
        growthTitle: tx("global.growthTitle", base.global.growthTitle),
        growthSub: tx("global.growthSub", base.global.growthSub),
        milestones,
        map: {
          ...base.global.map,
          countries: Object.fromEntries(
            Object.entries(base.global.map.countries).map(([code, c]) => [code, { name: tx(`global.country.${code}.name`, c.name), desc: tx(`global.country.${code}.desc`, c.desc) }]),
          ),
        },
      },
      philosophy: {
        eyebrow: tx("philosophy.eyebrow", base.philosophy.eyebrow),
        title: tx("philosophy.title", base.philosophy.title),
        lead: tx("philosophy.lead", base.philosophy.lead),
        items,
      },
      ventures: {
        ...base.ventures,
        eyebrow: tx("ventures.eyebrow", base.ventures.eyebrow),
        title: tx("ventures.title", base.ventures.title),
        lead: tx("ventures.lead", base.ventures.lead),
      },
      news: {
        ...base.news,
        eyebrow: tx("news.eyebrow", base.news.eyebrow),
        title: tx("news.title", base.news.title),
        sub: tx("news.sub", base.news.sub),
        cta: tx("news.cta", base.news.cta),
      },
      pillars: heroPillars.map((p) => ({ ...p, image: site.media(SLOT.groupCover(p.id))?.url ?? p.image })),
      growth: growthMilestones.map((m, i) => ({ year: milestones[i]?.year ?? m.year, value: percent(`global.milestone.${i + 1}.value`, m.value), desc: milestones[i]?.desc ?? m.desc })),
    };
  }, [base, site]);
}
