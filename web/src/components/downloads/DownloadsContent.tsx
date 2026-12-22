"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check, Clock, Copy, Download, ExternalLink, Eye, FileArchive, FileText, Globe, Loader2, Search, X } from "lucide-react";
import { csgEase } from "@/components/ui/MotionWrapper";
import {
  downloadCategories as BUILT_IN_CATEGORIES,
  downloadsContactHref,
  HIGHLIGHT_ON_HASH,
  type DownloadCategory,
  type DownloadCategoryId,
  type DownloadItem,
} from "@/data/downloads-data";
import { useT } from "@/i18n";
import { useDownloadCategories } from "@/lib/downloads-content";
import { useSiteContent } from "@/lib/site-content";
import { WRAP } from "@/components/about/layout";

/* ==========================================================================
   /downloads — Document Center (Option A: charcoal header)
   --------------------------------------------------------------------------
   Charcoal header card → sticky cream toolbar (4 filter tabs + real-time
   search) → category groups of document cards → contact card.
   Cards: icon, type badge, size / year when known, Preview + Download / Open.
   Preview = a wide document viewer: the PDF itself on the left (desktop
   only — phones get a "view document" button, their browsers do not show
   PDFs inside a page), details and actions on the right. Hover lifts the card (transform) and turns the edge gold.
   Hash deep links: #corporate / #governance / #reports select that tab;
   #governance also scrolls to and highlights the code of conduct.
   Palette: #FAF8F3 · #F3EDE0 · #17295e · #C8A96A (same as /about).
   ========================================================================== */

type Tab = "all" | DownloadCategoryId;
const TABS: Tab[] = ["all", ...BUILT_IN_CATEGORIES.map((c) => c.id)];
const isTab = (s: string): s is Tab => (TABS as string[]).includes(s);
const noopSubscribe = () => () => {};

const KIND_ICON = { pdf: FileText, zip: FileArchive, web: Globe } as const;

/** Files uploaded in the back office live on Supabase Storage (another origin) */
const STORAGE_RE = /\/storage\/v1\/object\/public\//;
/**
 * Address that downloads the file. The `download` attribute is ignored for
 * another origin, so storage files ask for it with ?download=<file name>.
 */
function downloadHref(href: string, name: string) {
  if (!STORAGE_RE.test(href)) return href;
  const safe = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "document";
  return `${href}?download=${encodeURIComponent(`${safe}.pdf`)}`;
}

/** Absolute address of a document, for the clipboard */
const absoluteHref = (href: string) => new URL(href, window.location.href).href;

/** md and up: the viewer sits beside the details and embeds the PDF */
const WIDE_QUERY = "(min-width: 768px)";
const subscribeWide = (onChange: () => void) => {
  const mq = window.matchMedia(WIDE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE_QUERY).matches, () => false);

function useItemText() {
  const { t, tf, lang } = useT();
  const title = useCallback(
    (item: DownloadItem) =>
      item.yearBE ? tf(item.title, { y: lang === "th" ? item.yearBE : item.yearBE - 543 }) : t(item.title),
    [t, tf, lang],
  );
  const year = useCallback(
    (item: DownloadItem) => (item.yearBE ? String(lang === "th" ? item.yearBE : item.yearBE - 543) : null),
    [lang],
  );
  const kindLabel = useCallback(
    (item: DownloadItem) => (item.kind === "web" ? t("ออนไลน์") : item.kind.toUpperCase()),
    [t],
  );
  return { t, title, year, kindLabel };
}

/* ---------------- Primary action (download / open / coming soon) ---------------- */
function PrimaryAction({ item, className = "" }: { item: DownloadItem; className?: string }) {
  const { t, title } = useItemText();
  const base = `inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 font-kanit text-sm font-medium transition-colors duration-200 ${className}`;
  if (!item.href) {
    return (
      <span className={`${base} cursor-not-allowed bg-[#F3EDE0] text-[#5C564E]`} aria-disabled="true">
        <Clock className="h-4 w-4" aria-hidden />
        {t("เร็วๆ นี้")}
      </span>
    );
  }
  const web = item.kind === "web";
  return (
    <a
      href={web ? item.href : downloadHref(item.href, title(item))}
      {...(web ? { target: "_blank", rel: "noopener noreferrer" } : { download: "" })}
      className={`${base} bg-[#17295e] text-white hover:bg-[#C8A96A] hover:text-[#17295e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2`}
    >
      {web ? <ArrowUpRight className="h-4 w-4" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
      {web ? t("เปิดเอกสาร") : t("ดาวน์โหลดไฟล์")}
      {web && <span className="sr-only">({t("เปิดในแท็บใหม่")})</span>}
    </a>
  );
}

/* ---------------- Card ---------------- */
function ItemCard({
  item,
  index,
  highlighted,
  onPreview,
}: {
  item: DownloadItem;
  index: number;
  highlighted: boolean;
  onPreview: (item: DownloadItem, el: HTMLButtonElement) => void;
}) {
  const reduce = useReducedMotion();
  const { t, title, year, kindLabel } = useItemText();
  const ready = !!item.href;
  const Icon = KIND_ICON[item.kind];
  const meta = [kindLabel(item), item.size, year(item)].filter(Boolean).join(" · ");

  return (
    <motion.li
      id={`doc-${item.id}`}
      layout={reduce ? false : "position"}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
      transition={{ duration: 0.45, delay: reduce ? 0 : Math.min(index, 6) * 0.04, ease: csgEase }}
      className="scroll-mt-48"
    >
      <article
        className={`group relative flex h-full flex-col rounded-3xl border bg-white p-6 shadow-[0_18px_40px_-30px_rgba(23,41,94,0.35)] transition-[transform,border-color] duration-300 ease-out will-change-transform hover:-translate-y-1.5 hover:border-[#C8A96A] motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
          highlighted ? "border-[#C8A96A] ring-2 ring-[#C8A96A] ring-offset-2 ring-offset-[#FAF8F3]" : ready ? "border-[#C8A96A]/35" : "border-dashed border-[#C8A96A]/50"
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-[#C8A96A]/40 bg-[#FAF8F3] text-[#7D6532] transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none">
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <span
            className={`rounded-full px-3 py-1 font-kanit text-sm font-medium tracking-wide ${
              ready ? "bg-[#17295e] text-white" : "bg-[#F3EDE0] text-[#5C564E]"
            }`}
          >
            {ready ? kindLabel(item) : t("เร็วๆ นี้")}
          </span>
        </div>
        <h3 className="mt-5 font-kanit text-lg font-semibold leading-snug text-[#17295e]">{title(item)}</h3>
        <p className="leading-relaxed mt-1 font-kanit text-[15px] font-medium tracking-wide text-[#6B5A36]">{meta}</p>
        <p className="mt-2 line-clamp-3 font-sarabun text-[15px] leading-relaxed text-[#5C564E]">{t(item.desc)}</p>
        <div className="mt-auto grid grid-cols-2 gap-2 pt-6">
          <button
            type="button"
            onClick={(e) => onPreview(item, e.currentTarget)}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[#C8A96A] px-4 py-2.5 font-kanit text-sm font-medium text-[#17295e] transition-colors duration-200 hover:bg-[#F3EDE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2"
          >
            <Eye className="h-4 w-4" aria-hidden />
            {t("ดูตัวอย่าง")}
          </button>
          <PrimaryAction item={item} />
        </div>
      </article>
    </motion.li>
  );
}

/* ---------------- Preview: document viewer ---------------- */
const sideBtn =
  "inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#C8A96A] px-4 py-3 font-kanit text-sm font-medium text-[#17295e] transition-colors duration-200 hover:bg-[#F3EDE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2 md:py-2.5";

/** Left side on desktop: the PDF itself, or a note when there is nothing to embed */
function ViewerPane({ item }: { item: DownloadItem }) {
  const { t, title } = useItemText();
  const [loaded, setLoaded] = useState(false);
  const Icon = KIND_ICON[item.kind];

  if (item.href && item.kind === "pdf") {
    return (
      <div className="relative h-full bg-[#525659]">
        {!loaded && (
          <p className="absolute inset-0 flex items-center justify-center gap-2 font-kanit text-sm text-white" role="status">
            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
            {t("กำลังโหลดเอกสาร…")}
          </p>
        )}
        <iframe
          src={`${item.href}#view=FitH`}
          title={`${t("ตัวอย่างเอกสาร")}: ${title(item)}`}
          onLoad={() => setLoaded(true)}
          className="relative h-full w-full border-0"
        />
      </div>
    );
  }
  const note = !item.href
    ? t("ไฟล์จะเผยแพร่เร็วๆ นี้")
    : item.kind === "web"
      ? t("เอกสารนี้เป็นหน้าเว็บภายนอก เปิดอ่านได้ในแท็บใหม่")
      : t("ไฟล์นี้ดูตัวอย่างในหน้านี้ไม่ได้ กรุณาดาวน์โหลดเพื่อเปิดอ่าน");
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-[#F3EDE0] px-8 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl border border-[#C8A96A]/50 bg-white text-[#7D6532]">
        <Icon className="h-7 w-7" aria-hidden />
      </span>
      <p className="max-w-sm font-sarabun text-base leading-relaxed text-[#17295e]">{note}</p>
    </div>
  );
}

function PreviewModal({
  item,
  category,
  onClose,
}: {
  item: DownloadItem | null;
  category: DownloadCategory | undefined;
  onClose: () => void;
}) {
  const reduce = useReducedMotion();
  const { t, title, year, kindLabel } = useItemText();
  const { lang } = useT();
  const closeRef = useRef<HTMLButtonElement>(null);
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const wide = useWide();
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const toastTimer = useRef(0);

  useEffect(() => {
    if (!item) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      window.clearTimeout(toastTimer.current);
      setToast(null);
    };
  }, [item, onClose]);

  if (!mounted) return null;
  const Icon = item ? KIND_ICON[item.kind] : FileText;
  const pdf = Boolean(item?.href && item.kind === "pdf");
  const updated = (() => {
    const d = item?.updatedAt ? new Date(item.updatedAt) : null;
    if (!d || Number.isNaN(d.getTime())) return null;
    const locale = lang === "th" ? "th-TH" : lang === "ja" ? "ja-JP" : lang === "en" ? "en-GB" : lang;
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(d);
  })();
  const rows: [string, string][] = item
    ? ([
        [t("ประเภท"), item.kind === "web" ? t("เอกสารออนไลน์") : kindLabel(item)],
        [t("หมวด"), category ? t(category.title) : ""],
        ...(year(item) ? [[t("ปีที่เผยแพร่"), year(item)!] as [string, string]] : []),
        ...(item.size ? [[t("ขนาดไฟล์"), item.size] as [string, string]] : []),
        ...(updated ? [[t("อัปเดตล่าสุด"), updated] as [string, string]] : []),
        [t("สถานะ"), item.href ? t("พร้อมใช้งาน") : t("ไฟล์จะเผยแพร่เร็วๆ นี้")],
      ] as [string, string][])
    : [];

  const copyLink = async () => {
    if (!item?.href) return;
    const link = absoluteHref(item.href);
    let ok = true;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Older browsers, or a page without clipboard permission: copy through a hidden field
      const field = document.createElement("textarea");
      field.value = link;
      field.setAttribute("readonly", "");
      field.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(field);
      field.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      field.remove();
    }
    setToast({ ok, text: ok ? t("คัดลอกลิงก์แล้ว") : t("คัดลอกลิงก์ไม่สำเร็จ") });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  };

  return createPortal(
    <AnimatePresence>
      {item && (
        <motion.div
          key="dl-modal"
          className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <button type="button" aria-label={t("ปิด")} tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-[#17295e]/60" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dl-modal-title"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.35, ease: csgEase }}
            className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-[1.75rem] border border-[#C8A96A]/50 bg-[#FAF8F3] shadow-2xl md:h-[85vh] md:max-w-5xl"
          >
            {/* Header bar */}
            <div className="relative flex shrink-0 items-center gap-4 bg-[#17295e] py-4 pl-5 pr-16 sm:pl-6">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-[#C8A96A]/40 bg-white/5 text-[#C8A96A]">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="leading-relaxed inline-flex items-center gap-2 font-playfair text-xs tracking-[0.15em] text-[#C8A96A] sm:text-sm sm:tracking-[0.25em]">
                  <span aria-hidden className="h-px w-6 shrink-0 bg-[#C8A96A]" />
                  {category?.eyebrow}
                </p>
                <h2 id="dl-modal-title" className="mt-0.5 font-kanit text-lg font-semibold leading-snug text-white sm:text-xl md:truncate">
                  {title(item)}
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label={t("ปิด")}
                className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] md:overflow-hidden">
              {/* Document — desktop only; phones open the file from the buttons below */}
              {wide && (
                <div className="min-h-0 md:border-r md:border-[#C8A96A]/40">
                  <ViewerPane key={item.id} item={item} />
                </div>
              )}

              {/* Details and actions */}
              <aside className="flex min-h-0 flex-col gap-5 px-5 py-5 md:overflow-y-auto">
                <div className="order-2 md:order-1">
                  <p className="leading-relaxed font-kanit text-sm tracking-wide text-[#6B5A36]">{t("รายละเอียดเอกสาร")}</p>
                  {item.desc && <p className="mt-1.5 font-sarabun text-[15px] leading-relaxed text-[#17295e] whitespace-pre-line">{t(item.desc)}</p>}
                  <dl className="mt-4 divide-y divide-[#C8A96A]/25 rounded-2xl border border-[#C8A96A]/30 bg-white">
                    {rows.map(([k, v]) => (
                      <div key={k} className="flex items-baseline justify-between gap-3 px-4 py-2.5 font-kanit text-sm">
                        <dt className="shrink-0 text-[#5C564E]">{k}</dt>
                        <dd className="text-right font-medium text-[#17295e]">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="order-1 flex flex-col gap-2 md:order-2 md:mt-auto">
                  {/* Phones: opening the file is the main action */}
                  {!wide && pdf && (
                    <a
                      href={item.href!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#17295e] px-4 py-3 font-kanit text-sm font-medium text-white transition-colors duration-200 hover:bg-[#C8A96A] hover:text-[#17295e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2"
                    >
                      <Eye className="h-4 w-4" aria-hidden />
                      {t("เปิดดูเอกสาร")}
                      <span className="sr-only">({t("เปิดในแท็บใหม่")})</span>
                    </a>
                  )}
                  <PrimaryAction item={item} className="w-full py-3 md:py-2.5" />
                  {wide && pdf && (
                    <a href={item.href!} target="_blank" rel="noopener noreferrer" className={sideBtn}>
                      <ExternalLink className="h-4 w-4" aria-hidden />
                      {t("เปิดในแท็บใหม่")}
                    </a>
                  )}
                  {item.href && (
                    <button type="button" onClick={copyLink} className={sideBtn}>
                      <Copy className="h-4 w-4" aria-hidden />
                      {t("คัดลอกลิงก์")}
                    </button>
                  )}
                  {wide && pdf && (
                    <p className="px-1 pt-1 font-sarabun text-sm leading-relaxed text-[#5C564E]">{t("หากเอกสารไม่แสดง ให้เปิดในแท็บใหม่")}</p>
                  )}
                </div>
              </aside>
            </div>

            {/* Toast */}
            <div aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
              <AnimatePresence>
                {toast && (
                  <motion.p
                    key={toast.text}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    transition={{ duration: 0.2 }}
                    className="inline-flex items-center gap-2 rounded-full bg-[#17295e] px-4 py-2.5 font-kanit text-sm text-white shadow-lg"
                  >
                    {toast.ok ? <Check className="h-4 w-4 text-[#C8A96A]" aria-hidden /> : <X className="h-4 w-4 text-[#C8A96A]" aria-hidden />}
                    {toast.text}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ---------------- Page ---------------- */
export default function DownloadsContent() {
  const reduce = useReducedMotion();
  const { t, tf, lang } = useT();
  // The three built-in categories, with the document list edited in /admin/site-content
  const downloadCategories = useDownloadCategories();
  // Page texts edited in /admin/site-content (page 'downloads'), else the built-in phrase in the visitor's language
  const site = useSiteContent();
  const tx = (key: string, phrase: string) => site.text("downloads", key) ?? t(phrase);
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState<string | null>(null);
  const [preview, setPreview] = useState<DownloadItem | null>(null);
  const previewFrom = useRef<HTMLElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  const tabLabel = (id: Tab) => (id === "all" ? t("ทั้งหมด") : t(downloadCategories.find((c) => c.id === id)!.title));

  // Real-time search over the shown (translated) title + description and the Thai source
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const yearOf = (it: DownloadItem) => (it.yearBE ? (lang === "th" ? it.yearBE : it.yearBE - 543) : "");
    return downloadCategories
      .filter((c) => tab === "all" || c.id === tab)
      .map((c) => ({
        ...c,
        items: c.items.filter((it) => {
          if (!q) return true;
          const shown = `${fill(t(it.title), yearOf(it))} ${t(it.desc)} ${fill(it.title, it.yearBE ?? "")} ${it.desc}`;
          return shown.toLowerCase().includes(q);
        }),
      }))
      .filter((c) => c.items.length > 0);
  }, [downloadCategories, tab, query, t, lang]);
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  // Hash deep links: select the tab, then scroll to / highlight the document
  useEffect(() => {
    let tm = 0;
    let off = 0;
    const apply = () => {
      const h = window.location.hash.slice(1);
      if (!isTab(h) || h === "all") return;
      setTab(h);
      setQuery("");
      const target = HIGHLIGHT_ON_HASH[h];
      window.clearTimeout(tm);
      window.clearTimeout(off);
      tm = window.setTimeout(() => {
        const behavior: ScrollBehavior = reduce ? "auto" : "smooth";
        const el = target ? document.getElementById(`doc-${target}`) : null;
        if (el) {
          // centre the card in the space below the sticky toolbar
          // offsetTop chain: layout position, unaffected by enter / layout transforms
          let abs = 0;
          for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) abs += n.offsetTop;
          const clear = (toolbarRef.current?.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
          const free = window.innerHeight - clear - 110;
          const top = abs - clear - 110 - Math.max(16, (free - el.offsetHeight) / 2);
          window.scrollTo({ top: Math.max(0, top), behavior });
        } else {
          toolbarRef.current?.scrollIntoView({ behavior, block: "start" });
        }
        if (target) {
          setHighlight(target);
          off = window.setTimeout(() => setHighlight(null), 3200);
        }
      }, 350);
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => {
      window.clearTimeout(tm);
      window.clearTimeout(off);
      window.removeEventListener("hashchange", apply);
    };
  }, [reduce]);

  const pickTab = (id: Tab) => {
    setTab(id);
    setHighlight(null);
    window.history.replaceState(window.history.state, "", id === "all" ? window.location.pathname : `#${id}`);
  };

  const openPreview = useCallback((item: DownloadItem, el: HTMLButtonElement) => {
    previewFrom.current = el;
    setPreview(item);
  }, []);
  const closePreview = useCallback(() => {
    setPreview(null);
    previewFrom.current?.focus();
  }, []);
  const previewCategory = preview ? downloadCategories.find((c) => c.items.some((i) => i.id === preview.id)) : undefined;

  return (
    <div className="flex flex-col gap-2 p-2 sm:gap-3 sm:p-3">
      {/* Header card — charcoal */}
      <section className="relative overflow-hidden rounded-[1.75rem] bg-[#17295e] text-white">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full border border-[#C8A96A]/20" />
        <div aria-hidden className="pointer-events-none absolute -right-8 -top-8 h-[260px] w-[260px] rounded-full border border-[#C8A96A]/15" />
        <div className={`${WRAP} py-14 sm:py-18 lg:py-20`}>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: csgEase }}
            className="max-w-3xl"
          >
            <p className="inline-flex items-center gap-3 font-playfair text-sm tracking-[0.25em] text-[#C8A96A]">
              <span aria-hidden className="h-px w-8 bg-[#C8A96A]" />
              {site.text("downloads", "page.eyebrow") ?? "DOCUMENT CENTER"}
            </p>
            <h1 className="mt-4 font-kanit text-4xl sm:text-5xl lg:text-6xl font-semibold leading-snug tracking-tight">{tx("page.title", "ดาวน์โหลดเอกสาร")}</h1>
            <p className="mt-2 font-kanit text-lg sm:text-xl text-[#C8A96A]">{tx("page.subtitle", "เอกสารเผยแพร่ของกลุ่มบริษัทเจริญสิน")}</p>
            <p className="mt-5 max-w-2xl font-sarabun text-base sm:text-lg leading-relaxed text-white/75 whitespace-pre-line">
              {tx("page.lead", "รวมเอกสารเผยแพร่ของกลุ่มบริษัทเจริญสิน ทั้งข้อมูลองค์กร รายงานประจำปี และนโยบายสำคัญ ในที่เดียว")}
            </p>
          </motion.div>
        </div>
      </section>

      {/* Documents */}
      <section className="rounded-[1.75rem] border border-[#C8A96A]/30 bg-[#FAF8F3]">
        {/* Sticky toolbar: tabs + search */}
        <div ref={toolbarRef} className="sticky top-[68px] z-30 scroll-mt-24 lg:top-20">
          <div className={`${WRAP} pt-4 sm:pt-5`}>
            <div className="flex flex-col gap-3 rounded-2xl border border-[#C8A96A]/40 bg-[#FAF8F3]/95 p-2.5 shadow-[0_12px_30px_-24px_rgba(23,41,94,0.5)] backdrop-blur-md lg:flex-row lg:items-center">
              <nav aria-label={t("หมวดเอกสาร")} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 lg:pb-0 [scrollbar-width:none]">
                {TABS.map((id) => {
                  const on = tab === id;
                  const count = id === "all"
                    ? downloadCategories.reduce((n, c) => n + c.items.length, 0)
                    : downloadCategories.find((c) => c.id === id)!.items.length;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => pickTab(id)}
                      className={`relative shrink-0 rounded-full px-4 py-2 font-kanit text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] ${
                        on ? "text-white" : "text-[#5C564E] hover:text-[#17295e]"
                      }`}
                    >
                      {on && (
                        <motion.span
                          layoutId="dl-tab"
                          className="absolute inset-0 rounded-full bg-[#17295e]"
                          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 34 }}
                        />
                      )}
                      <span className="relative whitespace-nowrap">
                        {tabLabel(id)}
                        <span className={`ml-1.5 text-sm ${on ? "text-white" : "text-[#7D6532]"}`}>{count}</span>
                      </span>
                    </button>
                  );
                })}
              </nav>
              <label className="relative flex min-w-0 flex-1 items-center lg:ml-auto lg:max-w-xs">
                <span className="sr-only">{t("ค้นหาชื่อเอกสาร")}</span>
                <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7D6532]" aria-hidden />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`${t("ค้นหาชื่อเอกสาร")}…`}
                  className="w-full rounded-full border border-[#C8A96A]/50 bg-white py-2 pl-10 pr-9 font-kanit text-sm text-[#17295e] placeholder:text-[#5C564E] focus:border-[#C8A96A] focus:outline-none focus:ring-2 focus:ring-[#C8A96A]/40 [&::-webkit-search-cancel-button]:hidden"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label={t("ล้างการค้นหา")}
                    className="absolute right-2 grid h-6 w-6 place-items-center rounded-full text-[#5C564E] hover:bg-[#F3EDE0]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </label>
            </div>
          </div>
        </div>

        <div className={`${WRAP} space-y-14 py-10 sm:py-14`} aria-live="polite">
          {total === 0 && (
            <div className="rounded-3xl border border-dashed border-[#C8A96A]/50 bg-white/60 px-6 py-14 text-center">
              <Search className="mx-auto h-6 w-6 text-[#C8A96A]" aria-hidden />
              <p className="mt-3 font-kanit text-lg text-[#17295e]">{t("ไม่พบเอกสารที่ค้นหา")}</p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-4 rounded-full border border-[#C8A96A] px-4 py-2 font-kanit text-sm text-[#17295e] hover:bg-[#F3EDE0]"
              >
                {t("ล้างการค้นหา")}
              </button>
            </div>
          )}

          {groups.map((c) => (
            <div key={c.id} id={`group-${c.id}`}>
              <div className="mb-6 flex items-end justify-between gap-4 border-b border-[#C8A96A]/30 pb-4">
                <div>
                  <p className="leading-relaxed inline-flex items-center gap-3 font-playfair text-sm tracking-[0.25em] text-[#7D6532]">
                    <span aria-hidden className="h-px w-8 bg-[#C8A96A]" />
                    {c.eyebrow}
                  </p>
                  <h2 className="mt-1.5 font-kanit text-2xl sm:text-3xl font-semibold leading-snug text-[#17295e]">{t(c.title)}</h2>
                </div>
                <span className="shrink-0 font-kanit text-sm text-[#5C564E]">{tf("{n} รายการ", { n: c.items.length })}</span>
              </div>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
                <AnimatePresence mode="popLayout" initial={false}>
                  {c.items.map((item, i) => (
                    <ItemCard key={item.id} item={item} index={i} highlighted={highlight === item.id} onPreview={openPreview} />
                  ))}
                </AnimatePresence>
              </ul>
            </div>
          ))}

          {/* Contact */}
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-[#C8A96A]/40 bg-[#F3EDE0] p-7 sm:flex-row sm:items-center sm:p-9">
            <div>
              <h2 className="font-kanit text-xl sm:text-2xl font-semibold text-[#17295e]">{tx("more.title", "ต้องการเอกสารเพิ่มเติม?")}</h2>
              <p className="leading-relaxed mt-1.5 font-sarabun text-[15px] sm:text-base text-[#5C564E] whitespace-pre-line">
                {tx("more.body", "ติดต่อฝ่ายสื่อสารองค์กรของกลุ่มบริษัทเจริญสิน เพื่อขอรับเอกสารที่ไม่มีในหน้านี้")}
              </p>
            </div>
            <a
              href={downloadsContactHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#17295e] px-6 py-3 font-kanit text-sm text-[#C8A96A] transition-colors hover:bg-[#C8A96A] hover:text-[#17295e]"
            >
              {t("ติดต่อเรา")}
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>

      <PreviewModal item={preview} category={previewCategory} onClose={closePreview} />
    </div>
  );
}

/** "{y}" placeholder fill for search */
function fill(s: string, y: string | number) {
  return s.replace("{y}", String(y));
}
