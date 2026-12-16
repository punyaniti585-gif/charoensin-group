"use client";

import { useSyncExternalStore } from "react";

/* ==========================================================================
   Live content for the public pages (browser → Supabase, PUBLIC anon key)
   --------------------------------------------------------------------------
   The site is a static export, so anything the back office changes is read
   in the visitor's browser. A LiveStore holds one answer for the whole page:

     • server render / first paint  → null  (the page shows what is built in)
     • then the last good answer kept in localStorage, if any — applied
       before the browser paints, so a returning visitor sees no swap
     • then the fresh answer from Supabase; asked again when the tab comes
       back into view, when another page of the site is opened, once a
       minute, and at once when /admin saves in another tab (onLiveWake)

   null always means "use the built-in content": Supabase not configured,
   the request failed, or the database refused it. Row level security decides
   what the anon key may read (published rows only).
   ========================================================================== */

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const liveConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Public bucket for pictures and clips uploaded from the back office (migration 006) */
export const ASSET_BUCKET = "site-assets";

/** Public URL of a file in the site-assets bucket */
export const assetUrl = (path: string) =>
  `${SUPABASE_URL}/storage/v1/object/public/${ASSET_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;

/** GET /rest/v1/<query> with the anon key. null = failed or refused. */
export async function restGet<T>(query: string, tag: string): Promise<T[] | null> {
  if (!liveConfigured) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${query}`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      cache: "no-store",
    });
    if (!res.ok) {
      // e.g. 401 "permission denied" = a grant / RLS problem, or the migration has not been run
      console.error(`[${tag}] HTTP ${res.status}`, await res.text().catch(() => ""));
      return null;
    }
    const rows = (await res.json()) as unknown;
    return Array.isArray(rows) ? (rows as T[]) : null;
  } catch {
    return null;
  }
}

/** Supabase answers with at most this many rows per request, whatever `limit` asks for */
const PAGE_ROWS = 1000;

/**
 * Every row of a query, fetched page by page. `query` must carry an `order`
 * over a unique set of columns (so pages do not overlap) and no limit / offset.
 * null = a page failed; nothing partial is ever returned.
 */
export async function restGetAll<T>(query: string, tag: string, maxPages = 20): Promise<T[] | null> {
  const out: T[] = [];
  for (let page = 0; page < maxPages; page += 1) {
    const rows = await restGet<T>(`${query}&limit=${PAGE_ROWS}&offset=${page * PAGE_ROWS}`, tag);
    if (!rows) return null;
    out.push(...rows);
    if (rows.length < PAGE_ROWS) break;
  }
  return out;
}

/* ---------------- When to ask again ---------------- */

/** Do not re-ask more often than this (tab back in view, another page opened, the timer) */
const REFRESH_MIN_MS = 10_000;
/** While the tab stays open and visible, ask again this often */
const POLL_MS = 60_000;
/** localStorage key the back office touches after a save; other tabs of this browser hear it at once */
const BUMP_KEY = "csg-live-bump";

/** Called by /admin after a successful save: public pages open in other tabs reload their content now */
export function bumpLive(): void {
  try {
    localStorage.setItem(BUMP_KEY, String(Date.now()));
  } catch {}
}

/**
 * Calls `wake` when the content may have changed: the tab comes back into
 * view or gets focus, a page is restored from the back/forward cache, once a
 * minute while visible, and — with `force` — right after the back office
 * saved something in another tab. Returns the function that stops it.
 */
export function onLiveWake(wake: (force: boolean) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const soft = () => {
    if (document.visibilityState === "visible") wake(false);
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === BUMP_KEY) wake(true);
  };
  document.addEventListener("visibilitychange", soft);
  window.addEventListener("focus", soft);
  window.addEventListener("pageshow", soft);
  window.addEventListener("storage", onStorage);
  const timer = window.setInterval(soft, POLL_MS);
  return () => {
    document.removeEventListener("visibilitychange", soft);
    window.removeEventListener("focus", soft);
    window.removeEventListener("pageshow", soft);
    window.removeEventListener("storage", onStorage);
    window.clearInterval(timer);
  };
}

export interface LiveStore<T> {
  subscribe: (onChange: () => void) => () => void;
  get: () => T | null;
}

/**
 * One shared, cached answer. `load` returns null to keep what is shown.
 * `valid` guards the cached copy (it is only ever a display cache of public
 * data — a tampered copy changes nothing but that visitor's own view).
 */
export function createLiveStore<T>(cacheKey: string, load: () => Promise<T | null>, valid: (v: unknown) => v is T): LiveStore<T> {
  let value: T | null = null;
  let started = false;
  let last = 0;
  let asked = 0;
  const listeners = new Set<() => void>();

  const readCache = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(cacheKey) ?? "null") as unknown;
      if (valid(parsed)) value = parsed;
    } catch {}
  };

  const refresh = () => {
    last = Date.now();
    const mine = (asked += 1);
    load().then((next) => {
      // A slower, older answer must not overwrite a newer one
      if (next === null || mine !== asked) return;
      const text = JSON.stringify(next);
      if (text === JSON.stringify(value)) return;
      value = next;
      try {
        localStorage.setItem(cacheKey, text);
      } catch {}
      listeners.forEach((fn) => fn());
    });
  };

  const stale = () => Date.now() - last >= REFRESH_MIN_MS;

  const start = () => {
    if (started || typeof window === "undefined" || !liveConfigured) return;
    started = true;
    readCache();
    refresh();
    onLiveWake((force) => {
      if (force || stale()) refresh();
    });
  };

  return {
    subscribe(onChange) {
      // A page opened by a link inside the site mounts new readers: ask again if the answer is old
      if (started && liveConfigured && stale()) refresh();
      start();
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    get() {
      start();
      return value;
    },
  };
}

const none = () => null;

/** The store's current answer; null while the built-in content should show */
export function useLive<T>(store: LiveStore<T>): T | null {
  return useSyncExternalStore(store.subscribe, store.get, none);
}
