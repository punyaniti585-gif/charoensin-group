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
       back into view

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

/** Do not re-ask more often than this when the tab regains focus */
const REFRESH_MIN_MS = 30_000;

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
  const listeners = new Set<() => void>();

  const readCache = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(cacheKey) ?? "null") as unknown;
      if (valid(parsed)) value = parsed;
    } catch {}
  };

  const refresh = () => {
    last = Date.now();
    load().then((next) => {
      if (next === null) return;
      const text = JSON.stringify(next);
      if (text === JSON.stringify(value)) return;
      value = next;
      try {
        localStorage.setItem(cacheKey, text);
      } catch {}
      listeners.forEach((fn) => fn());
    });
  };

  const start = () => {
    if (started || typeof window === "undefined" || !liveConfigured) return;
    started = true;
    readCache();
    refresh();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && Date.now() - last >= REFRESH_MIN_MS) refresh();
    });
  };

  return {
    subscribe(onChange) {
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
