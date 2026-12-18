"use client";

import { useEffect, useMemo, useState } from "react";
import { onLiveWake } from "@/lib/live";
import { CALENDAR_SIMULATE_LIVE, SAMPLE_ANNOUNCEMENTS, type Announcement } from "@/data/calendarData";

/* ==========================================================================
   Calendar announcements feed (browser side)
   --------------------------------------------------------------------------
   When the site is built with the two public Supabase vars (the ones the
   forms use), the hook reads published rows of `calendar_announcements`
   over PostgREST with the anon key — see
   supabase/migrations/002_calendar_announcements.sql (RLS: anon may SELECT
   published rows only). It loads on page open, again every minute, and when
   the tab comes back into view, so a notice added or edited in
   /admin/calendar shows up without a rebuild.

   The sample list in calendarData.ts is what the static HTML shows first and
   what stays if Supabase is not configured or the request fails. Build with
   NEXT_PUBLIC_CALENDAR_SOURCE=sample to force the sample list (then
   CALENDAR_SIMULATE_LIVE can add a fake "arriving" notice for testing).
   ========================================================================== */

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const USE_SUPABASE = process.env.NEXT_PUBLIC_CALENDAR_SOURCE !== "sample" && Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const SIMULATE_AFTER_MS = 6_000;

interface Row {
  id: string;
  date: string;
  title: string;
  body: string | null;
  link: string | null;
  created_at: string;
}

/** A page of this site (/…, never //host) or an https address — the same rule as the back-office form.
    Anything else (javascript:, data:, http:) is dropped, so a row written past the form cannot become a link. */
const LINK_RE = /^(\/(?!\/)|https:\/\/)[^\s<>"'\\]*$/;
const safeLink = (v: string | null) => (typeof v === "string" && v.length <= 500 && LINK_RE.test(v) ? v : undefined);

/** PostgREST query for published announcements, newest first */
export async function fetchAnnouncements(signal?: AbortSignal): Promise<Announcement[]> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/calendar_announcements?select=id,date,title,body,link,created_at&published=eq.true&order=created_at.desc&limit=200`,
    { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }, cache: "no-store", signal }
  );
  if (!res.ok) throw new Error(`calendar_announcements: HTTP ${res.status}`);
  const rows = (await res.json()) as Row[];
  return rows.map((r) => ({ id: r.id, date: r.date, title: r.title, body: r.body ?? undefined, link: safeLink(r.link), createdAt: r.created_at }));
}

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Announcements for the desk calendar, newest first */
export function useCalendarFeed() {
  const [items, setItems] = useState<Announcement[]>(SAMPLE_ANNOUNCEMENTS);
  const [source, setSource] = useState<"sample" | "supabase">("sample");

  // Live source
  useEffect(() => {
    if (!USE_SUPABASE) return;
    let ctrl = new AbortController();
    const load = () =>
      fetchAnnouncements(ctrl.signal)
        .then((rows) => {
          setItems(rows);
          setSource("supabase");
        })
        .catch((e) => e?.name !== "AbortError" && console.error("[calendar] could not load announcements", e));
    const refresh = () => {
      ctrl.abort();
      ctrl = new AbortController();
      load();
    };
    load();
    // Back in view, once a minute, or right after the back office saved in another tab → refresh now
    const stop = onLiveWake(refresh);
    return () => {
      ctrl.abort();
      stop();
    };
  }, []);

  // Simulated arrival (testing only)
  useEffect(() => {
    if (USE_SUPABASE || !CALENDAR_SIMULATE_LIVE) return;
    const id = window.setTimeout(() => {
      const now = new Date();
      setItems((list) => [
        {
          id: `sim-${now.getTime()}`,
          date: todayIso(),
          title: "ตัวอย่างประกาศใหม่ (ระบบจำลองการแจ้งเตือน)",
          body: "ประกาศนี้ถูกเพิ่มอัตโนมัติเพื่อทดสอบป้ายแจ้งเตือน — ปิดได้ที่ CALENDAR_SIMULATE_LIVE",
          createdAt: now.toISOString(),
          sample: true,
        },
        ...list,
      ]);
    }, SIMULATE_AFTER_MS);
    return () => window.clearTimeout(id);
  }, []);

  const sorted = useMemo(() => [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [items]);
  return { announcements: sorted, source };
}
