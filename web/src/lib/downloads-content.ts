"use client";

import { useMemo } from "react";
import { downloadCategories, type DownloadCategory, type DownloadCategoryId, type DownloadItem } from "@/data/downloads-data";
import { LIST_ID_RE, parseIdList, validYear } from "@/lib/about-content";
import { useSiteContent } from "@/lib/site-content";

/* ==========================================================================
   /downloads — the document list edited in /admin/site-content (tab
   "ดาวน์โหลดเอกสาร") over the built-in list
   --------------------------------------------------------------------------
   Each of the three categories is a list: one site_contents row (page
   'downloads', lang 'th') with a JSON array of document ids, in display
   order. A document's fields are ordinary rows keyed by its id
   (doc.<id>.title / desc / year / link / size) and its PDF is a site_media
   row (slot downloads/<id>/file) in the public "site-assets" bucket.

   Built-in documents keep their ids, so their translations still apply.
   A document added in the back office has only the Thai / English text typed
   there. A document shows a download button once it has a PDF, an "open"
   button when it only has a link, and "เร็วๆ นี้" when it has neither.
   ========================================================================== */

export const DOWNLOADS_LIST = (category: DownloadCategoryId) => `list.${category}`;
export const DOC_SLOT = (id: string) => `downloads/${id}/file`;
export const docKey = (id: string, field: "title" | "desc" | "year" | "link" | "size") => `doc.${id}.${field}`;

const HTTPS_RE = /^https:\/\/[^\s<>"']{4,500}$/;
const SIZE_RE = /^[0-9]{1,4}(\.[0-9])? (KB|MB)$/;

export function useDownloadCategories(): DownloadCategory[] {
  const site = useSiteContent();

  return useMemo(() => {
    const builtIn = new Map<string, DownloadItem>(downloadCategories.flatMap((c) => c.items.map((it) => [it.id, it] as const)));
    const shared = (key: string) => site.shared("downloads", key);
    /** Text of a document added in the back office: own language, else English, else Thai */
    const fresh = (key: string) => site.text("downloads", key) ?? site.raw("downloads", key, "en") ?? site.raw("downloads", key, "th") ?? "";

    const doc = (id: string): DownloadItem | null => {
      if (!LIST_ID_RE.test(id)) return null;
      const b = builtIn.get(id);
      // A built-in text stays the Thai phrase key (the page translates it) unless this language has an edit
      const title = b ? (site.text("downloads", docKey(id, "title")) ?? b.title) : fresh(docKey(id, "title"));
      if (!title) return null;
      const year = Number(shared(docKey(id, "year")));
      const file = site.media(DOC_SLOT(id));
      const link = shared(docKey(id, "link"));
      const size = shared(docKey(id, "size"));
      const source: Pick<DownloadItem, "href" | "kind" | "size" | "updatedAt"> = file?.pdf
        ? { href: file.url, kind: "pdf", size: size && SIZE_RE.test(size) ? size : undefined, updatedAt: file.updatedAt }
        : link && HTTPS_RE.test(link)
          ? { href: link, kind: "web", size: undefined }
          : { href: b?.href ?? null, kind: b?.kind ?? "pdf", size: b?.size };
      return {
        id,
        title,
        desc: b ? (site.text("downloads", docKey(id, "desc")) ?? b.desc) : fresh(docKey(id, "desc")),
        yearBE: validYear(year) ? year : b?.yearBE,
        ...source,
      };
    };

    return downloadCategories.map((c) => {
      const ids = parseIdList(shared(DOWNLOADS_LIST(c.id))) ?? c.items.map((it) => it.id);
      return { ...c, title: site.text("downloads", `category.${c.id}.title`) ?? c.title, items: ids.map(doc).filter((d): d is DownloadItem => d !== null) };
    });
  }, [site]);
}
