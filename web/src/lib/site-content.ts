"use client";

import { useMemo } from "react";
import { useLanguage } from "@/components/common/LanguageSwitcher";
import type { BusinessGroup, BusinessPageData, Company } from "@/data/businesses-data";
import { businessCategories } from "@/data/asset-map";
import { ventures, type Venture } from "@/data/ventures-data";
import { ASSET_BUCKET, assetUrl, createLiveStore, restGetAll, useLive } from "@/lib/live";

/* ==========================================================================
   Editable site content (browser → Supabase site_contents + site_media)
   --------------------------------------------------------------------------
   /admin/site-content saves texts as site_contents rows (page 'home' or
   'businesses', lang 'th' or 'en') and files as site_media rows pointing
   into the public "site-assets" bucket. Published rows are laid over the
   content that is built into the code; anything not edited keeps its
   built-in value, and so does everything when Supabase cannot be reached.

   Languages: a Thai edit shows to Thai visitors, an English edit to English
   visitors. Chinese and Japanese keep the translations built into the code.
   Numbers (shared values) and files apply to every language.

   Values are rendered as plain text by React; file paths are checked against
   the same pattern as the storage policy before a URL is built from them.
   ========================================================================== */

export type SitePage = "home" | "businesses" | "about" | "foundation" | "downloads" | "global" | "careers" | "track";

interface Snapshot {
  /** `${page}:${key}:${lang}` → value */
  texts: Record<string, string>;
  /** slot → file in the site-assets bucket */
  media: Record<string, { path: string; mime: string | null; at?: string | null }>;
}

const PATH_RE = /^(?:(news|home|businesses|ventures|about|foundation|global|library)\/[a-z0-9][a-z0-9-]{0,99}\.(jpg|png|webp|avif|mp4|webm)|docs\/[a-z0-9][a-z0-9-]{0,99}\.pdf)$/;

const isSnapshot = (v: unknown): v is Snapshot =>
  typeof v === "object" && v !== null && typeof (v as Snapshot).texts === "object" && (v as Snapshot).texts !== null && typeof (v as Snapshot).media === "object" && (v as Snapshot).media !== null;

async function loadSnapshot(): Promise<Snapshot | null> {
  const [texts, media] = await Promise.all([
    // Both tables can hold more rows than one request returns (about 1,700 texts can be edited), so they are read page by page
    restGetAll<{ page: string; key: string; lang: string; value: string }>(
      "site_contents?select=page,key,lang,value&published=eq.true&page=in.(home,businesses,about,foundation,downloads,global,track)&lang=in.(th,en)&order=page.asc,key.asc,lang.asc",
      "site_contents",
    ),
    restGetAll<{ slot: string; path: string; mime_type: string | null; updated_at: string | null }>(`site_media?select=slot,path,mime_type,updated_at&published=eq.true&bucket=eq.${ASSET_BUCKET}&order=slot.asc`, "site_media"),
  ]);
  if (!texts || !media) return null;
  const out: Snapshot = { texts: {}, media: {} };
  for (const r of texts) {
    if (typeof r.value === "string" && r.value.trim()) out.texts[`${r.page}:${r.key}:${r.lang}`] = r.value;
  }
  for (const r of media) {
    if (typeof r.path === "string" && PATH_RE.test(r.path)) out.media[r.slot] = { path: r.path, mime: r.mime_type, at: r.updated_at };
  }
  return out;
}

const siteStore = createLiveStore<Snapshot>("csg-live-site-v1", loadSnapshot, isSnapshot);

export interface SiteContent {
  /** The edit for the visitor's language (th / en), else undefined */
  text: (page: SitePage, key: string) => string | undefined;
  /** A value that is the same in every language (numbers) */
  shared: (page: SitePage, key: string) => string | undefined;
  /** One specific language's edit */
  raw: (page: SitePage, key: string, lang: "th" | "en") => string | undefined;
  /** An uploaded picture or clip for this slot */
  media: (slot: string) => { url: string; video: boolean; pdf: boolean; updatedAt?: string } | undefined;
  lang: string;
}

const own = <T,>(map: Record<string, T>, key: string): T | undefined => (Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined);

export function useSiteContent(): SiteContent {
  const snap = useLive(siteStore);
  const [lang] = useLanguage();
  return useMemo(() => {
    const raw = (page: SitePage, key: string, l: "th" | "en") => {
      const v = snap ? own(snap.texts, `${page}:${key}:${l}`) : undefined;
      return typeof v === "string" ? v : undefined;
    };
    return {
      lang,
      raw,
      text: (page, key) => (lang === "th" || lang === "en" ? raw(page, key, lang) : undefined),
      shared: (page, key) => raw(page, key, "th"),
      media: (slot) => {
        const m = snap ? own(snap.media, slot) : undefined;
        if (!m || typeof m.path !== "string" || !PATH_RE.test(m.path)) return undefined;
        return { url: assetUrl(m.path), video: /\.(mp4|webm)$/.test(m.path), pdf: m.path.endsWith(".pdf"), updatedAt: typeof m.at === "string" ? m.at : undefined };
      },
    };
  }, [snap, lang]);
}

/* ---------------- Slots and keys (shared with /admin/site-content) ---------------- */

export const SLOT = {
  homeHero: "home/hero",
  homeSlide: (i: number) => `home/slide/${i}`,
  groupCover: (id: string) => `businesses/group/${id}/cover`,
  companyLogo: (id: string) => `businesses/company/${id}/logo`,
  companyCover: (id: string) => `businesses/company/${id}/cover`,
  ventureVideo: (id: string) => `ventures/${id}/video`,
  companyGallery: (id: string, n: number) => `businesses/company/${id}/gallery/${n}`,
  businessTile: (n: number) => `businesses/hero/tile/${n}`,
  businessStat: (n: number) => `businesses/stat/${n}`,
};

/** A list typed one item per line in the back office (chips, strengths) */
export const LINES_MAX = 8;
export const linesOf = (value: string | undefined): string[] | undefined => {
  const out = (value ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, LINES_MAX);
  return out.length > 0 ? out : undefined;
};
/** Extra photos a company page can show */
export const GALLERY_SLOTS = 6;
/** Figures typed one per line as "value | label" (e.g. "25 | โครงการ") */
export const factsOf = (value: string | undefined): { value: string; label: string }[] | undefined => {
  const out = (linesOf(value) ?? [])
    .map((line) => {
      const [v, ...rest] = line.split("|");
      return { value: v.trim(), label: rest.join("|").trim() };
    })
    .filter((f) => f.value && f.label)
    .slice(0, 4);
  return out.length > 0 ? out : undefined;
};
const WEBSITE_RE = /^https:\/\/[^\s<>"']{4,500}$/;

/** Label of the "founded" figure in businesses-data.ts */
export const FOUNDED_LABEL = "ปีที่ก่อตั้ง";

/* ---------------- /businesses ---------------- */

function applyCompany(c: Company, site: SiteContent): Company {
  const k = (field: string) => `company.${c.id}.${field}`;
  const nameThEdit = site.raw("businesses", k("name"), "th");
  const nameEnEdit = site.raw("businesses", k("name"), "en");
  const founded = site.shared("businesses", k("founded"));
  const baseFacts = factsOf(site.text("businesses", k("facts"))) ?? c.facts;
  const status = site.shared("businesses", k("status"));
  const gallery = Array.from({ length: GALLERY_SLOTS }, (_, i) => {
    const built = c.gallery?.[i];
    const src = site.media(SLOT.companyGallery(c.id, i + 1))?.url ?? built?.src;
    return src ? { src, alt: site.text("businesses", k(`gallery.${i + 1}.alt`)) ?? built?.alt ?? c.nameTh } : null;
  }).filter((g): g is { src: string; alt: string } => g !== null);
  const facts = founded
    ? baseFacts?.some((f) => f.label === FOUNDED_LABEL)
      ? baseFacts.map((f) => (f.label === FOUNDED_LABEL ? { ...f, value: founded } : f))
      : [{ value: founded, label: FOUNDED_LABEL }, ...(baseFacts ?? [])]
    : baseFacts;
  return {
    ...c,
    // English visitors read nameEn through name(); when only the English name was edited the Thai key must not win
    nameTh: site.lang === "th" ? nameThEdit ?? c.nameTh : site.lang === "en" && nameEnEdit ? nameEnEdit : c.nameTh,
    nameEn: nameEnEdit ?? c.nameEn,
    logo: site.media(SLOT.companyLogo(c.id))?.url ?? c.logo,
    image: site.media(SLOT.companyCover(c.id))?.url ?? c.image,
    shortName: site.text("businesses", k("shortName")) ?? c.shortName,
    tagline: site.text("businesses", k("tagline")) ?? c.tagline,
    description: site.text("businesses", k("description")) ?? c.description,
    strengths: linesOf(site.text("businesses", k("strengths"))) ?? c.strengths,
    website: [site.shared("businesses", k("website"))].find((u) => u && WEBSITE_RE.test(u)) ?? c.website,
    facts,
    gallery: gallery.length > 0 ? gallery : c.gallery,
    status: status === "ready" || status === "pending" || status === "hidden" ? status : c.status,
  };
}

function applyGroup(g: BusinessGroup, site: SiteContent): BusinessGroup {
  const k = (field: string) => `group.${g.id}.${field}`;
  return {
    ...g,
    nameTh: site.text("businesses", k("name")) ?? g.nameTh,
    nameEn: site.raw("businesses", k("name"), "en") ?? g.nameEn,
    tagline: site.text("businesses", k("tagline")) ?? g.tagline,
    description: site.text("businesses", k("description")) ?? g.description,
    highlights: linesOf(site.text("businesses", k("highlights"))) ?? g.highlights,
    image: site.media(SLOT.groupCover(g.id))?.url ?? g.image,
    // A company hidden in the back office leaves every list; its own page shows a notice (CompanySummary)
    companies: g.companies.map((c) => applyCompany(c, site)).filter((c) => c.status !== "hidden"),
  };
}

/** Business groups with the back office's edits laid over the built-in data */
export function useBusinessGroups(groups: BusinessGroup[]): BusinessGroup[] {
  const site = useSiteContent();
  return useMemo(() => groups.map((g) => applyGroup(g, site)), [groups, site]);
}

/** Hero, stats band and manifesto of /businesses with the back office's edits */
export function useBusinessPage(data: BusinessPageData): Pick<BusinessPageData, "hero" | "stats" | "manifesto"> {
  const site = useSiteContent();
  return useMemo(() => {
    const tx = (key: string, fallback: string) => site.text("businesses", key) ?? fallback;
    return {
      hero: {
        ...data.hero,
        eyebrow: tx("hero.eyebrow", data.hero.eyebrow),
        title: tx("hero.title", data.hero.title),
        subtitle: tx("hero.subtitle", data.hero.subtitle),
        tiles: data.hero.tiles.map((t, i) => ({
          ...t,
          group: tx(`hero.tile.${i + 1}.group`, t.group),
          label: tx(`hero.tile.${i + 1}.label`, t.label),
          src: site.media(SLOT.businessTile(i + 1))?.url ?? t.src,
        })),
      },
      stats: data.stats.map((s, i) => {
        const n = Number(site.shared("businesses", `stat.${i + 1}.value`));
        const suffix = site.shared("businesses", `stat.${i + 1}.suffix`);
        return {
          ...s,
          title: tx(`stat.${i + 1}.title`, s.title),
          value: Number.isFinite(n) && n > 0 ? n : s.value,
          suffix: suffix ?? s.suffix,
          unit: tx(`stat.${i + 1}.unit`, s.unit),
          note: tx(`stat.${i + 1}.note`, s.note ?? "") || undefined,
          image: site.media(SLOT.businessStat(i + 1))?.url ?? s.image,
        };
      }),
      manifesto: {
        lead: tx("manifesto.lead", data.manifesto.lead),
        words: data.manifesto.words.map((w, i) => tx(`manifesto.word.${i + 1}`, w)),
        body: tx("manifesto.body", data.manifesto.body),
      },
    };
  }, [data, site]);
}

/** One company (and its group) with the edits applied — for /businesses/<slug>/ */
export function useCompany(company: Company, group: BusinessGroup): { company: Company; group: BusinessGroup } {
  const site = useSiteContent();
  return useMemo(() => {
    const g = applyGroup(group, site);
    return { group: g, company: g.companies.find((c) => c.id === company.id) ?? applyCompany(company, site) };
  }, [company, group, site]);
}

/* ---------------- Menus (Navbar mega menu, mobile drawer, full-screen menu, affiliates panel) ---------------- */

/** The menu's five groups and their companies, with the names and logos edited in the businesses tab */
export function useMenuCategories() {
  const site = useSiteContent();
  return useMemo(
    () =>
      businessCategories.map((cat) => ({
        ...cat,
        titleTh: site.text("businesses", `group.${cat.key}.name`) ?? cat.titleTh,
        titleEn: site.raw("businesses", `group.${cat.key}.name`, "en") ?? cat.titleEn,
        companies: cat.companies
          .filter((c) => site.shared("businesses", `company.${c.id}.status`) !== "hidden")
          .map((c) => {
          const nameEn = site.raw("businesses", `company.${c.id}.name`, "en");
          return {
            ...c,
            // English visitors read nameEn through the menu translator, so an English-only edit must win there
            nameTh: site.lang === "th" ? (site.raw("businesses", `company.${c.id}.name`, "th") ?? c.nameTh) : site.lang === "en" && nameEn ? nameEn : c.nameTh,
            nameEn: nameEn ?? c.nameEn,
            // The short name typed in the businesses tab also replaces the code shown in the menus
            shortName: site.text("businesses", `company.${c.id}.shortName`) ?? c.shortName,
            logo: site.media(SLOT.companyLogo(c.id))?.url ?? c.logo,
          };
        }),
      })),
    [site],
  );
}

/* ---------------- Presentation clips (home + /news) ---------------- */

/** Ventures with an uploaded presentation clip in place of the built-in one */
export function useVentures(): Venture[] {
  const site = useSiteContent();
  return useMemo(
    () =>
      ventures.map((v) => {
        const clip = site.media(SLOT.ventureVideo(v.id));
        return clip?.video ? { ...v, video: { title: v.video?.title ?? v.nameTh, type: "mp4" as const, url: clip.url } } : v;
      }),
    [site],
  );
}
