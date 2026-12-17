"use client";

import { useMemo } from "react";
import { useT } from "@/i18n";
import { useSiteContent } from "@/lib/site-content";

/* ==========================================================================
   /track — texts the back office can edit (site_contents, page 'track')
   --------------------------------------------------------------------------
   Hero, the reference-format hint and placeholder of the search form, and the
   front of the status pass. A Thai edit shows to Thai visitors, an English
   edit to English visitors; other languages keep the built-in translation.
   Keys in TRACK_SHARED are one value for every language (stored under 'th').
   Status wording, error messages and the privacy rules are not editable.
   ========================================================================== */

export const TRACK_DEFAULTS = {
  "hero.title": "ติดตามสถานะ",
  "hero.subtitle": "กรอกเลขอ้างอิงที่ได้รับหลังส่งใบสมัครงาน ข้อความติดต่อ หรือเรื่องร้องเรียน เพื่อดูความคืบหน้าล่าสุด",
  "form.formatLabel": "รูปแบบ",
  "form.formatPattern": "XXX-000000-XXXXXX",
  "form.placeholder": "JOB-261211-SVWK85",
  "pass.badge": "Status pass",
  "pass.title": "บัตรตรวจสอบสถานะ",
  "pass.intro": "กรอกเลขที่อ้างอิงหรือชื่อ-นามสกุล แล้วกดตรวจสอบสถานะ ผลจะแสดงบนบัตรนี้",
  "pass.org": "CHAROENSIN GROUP",
} as const;

export type TrackKey = keyof typeof TRACK_DEFAULTS;

export const TRACK_SHARED: ReadonlySet<TrackKey> = new Set<TrackKey>(["form.formatPattern", "form.placeholder", "pass.badge", "pass.org"]);

/** c(key) → the published edit for the visitor's language, else the built-in text (translated) */
export function useTrackContent(): (key: TrackKey) => string {
  const site = useSiteContent();
  const { t } = useT();
  return useMemo(
    () => (key: TrackKey) => (TRACK_SHARED.has(key) ? (site.shared("track", key) ?? TRACK_DEFAULTS[key]) : (site.text("track", key) ?? t(TRACK_DEFAULTS[key]))),
    [site, t],
  );
}
