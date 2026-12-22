"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "framer-motion";
import { ArrowUpRight, BellRing, ChevronLeft, ChevronRight, Hourglass } from "lucide-react";
import {
  CALENDAR_DEFAULT,
  CALENDAR_END,
  CALENDAR_START,
  addMonths,
  getMonthEvents,
  inRange,
  isNew,
  iso,
  type Announcement,
  type CalendarEvent,
} from "@/data/calendarData";
import { useCalendarFeed } from "@/lib/calendar-feed";
import { useT } from "@/i18n";
import type { LanguageCode } from "@/data/languages";
import { SectionHeading } from "./Reveal";

const SHELL = "mx-auto w-full max-w-[1680px] px-3 sm:px-5 lg:px-6";
const LOCALE: Record<LanguageCode, string> = { th: "th-TH", en: "en-GB", "zh-CN": "zh-CN", "zh-TW": "zh-TW", ja: "ja-JP" };
const FLIP_S = 0.95;
const TILT_DEG = 2;
const GLOW = "bg-[#D4AF37]/15 shadow-[0_0_0_1.5px_#D4AF37,0_0_18px_rgba(212,175,55,0.45)]";

/** Next holiday / important day from today (วันพระ excluded) */
type Upcoming = { date: string; title: string; of?: string; days: number };

type YM = { y: number; m: number };
type Flip = { from: YM; to: YM; dir: 1 | -1 };

const KIND_DOT: Record<CalendarEvent["kind"], string> = {
  holiday: "bg-[#C0392B]",
  substitute: "bg-[#C0392B]",
  buddhist: "bg-[#17295e]",
  important: "bg-[#C8A96A]",
};

/**
 * ปฏิทินตั้งโต๊ะ — Section 2 of /news.
 * A desk calendar on a spiral binding. ‹ › (top right), the month chips under
 * it, or a ticker click change the month with a 3D page flip: the old sheet
 * lifts from the bottom, bends in the middle and swings up over the rings
 * (forward); going back, the previous sheet swings down onto the pad. Pure
 * transform (rotateX, two hinged halves) + opacity for the fold shadows.
 * Day marks: holidays / substitutes (red), วันพระ (navy), important days
 * (gold); a pulsing dot marks days with an announcement.
 * Interactions: every day is a button — picking one lights up its rows in the
 * two boxes on the right (champagne glow) and scrolls them into view; the
 * ticker jumps to its announcement's month and picks the day; "วันนี้" returns
 * to the current month; the pad tilts ≤ 2° toward the mouse on desktop.
 */
export default function DeskCalendar() {
  const { t, tf, lang } = useT();
  const reduce = useReducedMotion();
  const { announcements } = useCalendarFeed();

  // Client clock (null while prerendering): opens on the current month when it is inside the range
  const clock = useSyncExternalStore(noopSubscribe, readClock, () => null);
  const now = clock?.now ?? null;
  const todayIso = clock?.today ?? null;
  const [picked, setPicked] = useState<YM | null>(null);
  const cur = useMemo<YM>(
    () => picked ?? (clock && inRange(clock.y, clock.m) ? { y: clock.y, m: clock.m } : CALENDAR_DEFAULT),
    [picked, clock]
  );
  const [flip, setFlip] = useState<Flip | null>(null);
  // Picked day (YYYY-MM-DD): highlighted in the grid and in the boxes on the right
  const [selected, setSelected] = useState<string | null>(null);

  /** Flip to a month; `pick` selects a day there (ticker, "วันนี้", countdown) */
  const go = useCallback(
    (to: YM, pick?: string) => {
      if (flip || !inRange(to.y, to.m)) return;
      setSelected(pick ?? null);
      if (to.y === cur.y && to.m === cur.m) return;
      const dir = to.y * 12 + to.m > cur.y * 12 + cur.m ? 1 : -1;
      if (reduce) setPicked(to);
      else setFlip({ from: cur, to, dir });
    },
    [cur, flip, reduce]
  );
  const done = () => {
    if (flip) setPicked(flip.to);
    setFlip(null);
  };

  const freshList = useMemo(() => (now ? announcements.filter((a) => isNew(a, now)) : []), [announcements, now]);

  // Base page under the moving sheet: forward reveals the target, backward keeps the current until the sheet lands
  const base = flip ? (flip.dir === 1 ? flip.to : flip.from) : cur;
  const sheet = flip ? (flip.dir === 1 ? flip.from : flip.to) : null;
  const shown = flip ? flip.to : cur;
  const prevOk = inRange(...ymArgs(addMonths(shown.y, shown.m, -1)));
  const nextOk = inRange(...ymArgs(addMonths(shown.y, shown.m, 1)));

  const upcoming = useMemo<Upcoming | null>(() => {
    if (!clock) return null;
    for (let i = 0; i < 13; i++) {
      const { y, m } = addMonths(clock.y, clock.m, i);
      if (!inRange(y, m)) break;
      const e = getMonthEvents(y, m).find((x) => x.kind !== "buddhist" && x.date >= clock.today);
      if (e) return { date: e.date, title: e.title, of: e.of, days: Math.round((Date.parse(e.date) - Date.parse(clock.today)) / 86400000) };
    }
    return null;
  }, [clock]);

  const onToday = clock ? shown.y === clock.y && shown.m === clock.m : true;
  const todayOk = clock !== null && inRange(clock.y, clock.m);

  // Desk tilt: the pad leans ≤ 2° toward the mouse (desktop + fine pointer only)
  const tx = useSpring(0, { stiffness: 120, damping: 18 });
  const ty = useSpring(0, { stiffness: 120, damping: 18 });
  const onTilt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== "mouse" || window.innerWidth < 1024) return;
    const r = e.currentTarget.getBoundingClientRect();
    ty.set(((e.clientX - r.left) / r.width - 0.5) * 2 * TILT_DEG);
    tx.set(-((e.clientY - r.top) / r.height - 0.5) * 2 * TILT_DEG);
  };
  const offTilt = () => {
    tx.set(0);
    ty.set(0);
  };

  const page = (ym: YM, live: boolean) => (
    <CalendarPage
      ym={ym}
      announcements={announcements}
      now={now}
      todayIso={todayIso}
      selected={selected}
      onSelect={live ? setSelected : undefined}
      upcoming={upcoming}
      onUpcoming={live && upcoming ? () => go(ymOf(upcoming.date), upcoming.date) : undefined}
    />
  );

  return (
    <section aria-labelledby="calendar-title" className={SHELL}>
      <div className="rounded-3xl border border-[#D4AF37]/25 bg-white p-4 sm:p-6 lg:p-8">
        <SectionHeading
          id="calendar-title"
          eyebrow="Calendar"
          title={t("ปฏิทินกิจกรรมและวันสำคัญ")}
          lead={t("วันหยุด วันพระ วันสำคัญ และประกาศขององค์กรในแต่ละเดือน")}
          aside={<Ticker items={freshList} onPick={(a) => go(ymOf(a.date), a.date)} />}
        />

        {/* The desk calendar */}
        <div className="mx-auto mt-8 max-w-[1240px] [perspective:2200px]">
         <motion.div onPointerMove={onTilt} onPointerLeave={offTilt} style={{ rotateX: tx, rotateY: ty }} className="[transform-style:preserve-3d]">
          {/* Binding bar + rings + controls */}
          <div className="relative z-30 flex h-12 items-center justify-between rounded-t-[1.4rem] bg-[#17295e] px-4 sm:h-14 sm:px-6">
            <span className="font-inter text-sm uppercase tracking-[0.3em] text-[#E8D9B5]/80 sm:text-sm">{t("กลุ่มบริษัทเจริญสิน")}</span>
            <div aria-hidden className="pointer-events-none absolute inset-x-[18%] -bottom-3 hidden justify-between sm:flex">
              {Array.from({ length: 12 }, (_, i) => (
                <span key={i} className="block h-7 w-3 rounded-full border-[2.5px] border-[#C8A96A] bg-gradient-to-b from-[#E8D9B5]/40 to-transparent" />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <AnimatePresence initial={false}>
                {todayOk && !onToday && clock && (
                  <motion.button
                    key="today"
                    type="button"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.25 }}
                    onClick={() => go({ y: clock.y, m: clock.m }, clock.today)}
                    className="rounded-full bg-[#C8A96A] px-3.5 py-1.5 font-kanit text-sm text-[#17295e] transition-colors hover:bg-[#E8D9B5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:text-sm"
                  >
                    {t("วันนี้")}
                  </motion.button>
                )}
              </AnimatePresence>
              {[
                { d: -1, Icon: ChevronLeft, label: t("เดือนก่อนหน้า"), ok: prevOk },
                { d: 1, Icon: ChevronRight, label: t("เดือนถัดไป"), ok: nextOk },
              ].map(({ d, Icon, label, ok }) => (
                <button
                  key={d}
                  type="button"
                  disabled={!ok}
                  onClick={() => go(addMonths(shown.y, shown.m, d))}
                  aria-label={label}
                  className="grid h-8 w-8 place-items-center rounded-full border border-[#C8A96A]/50 text-[#F3E7C9] transition-colors hover:bg-[#C8A96A] hover:text-[#17295e] disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#F3E7C9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] sm:h-9 sm:w-9"
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          {/* Pad: two sheets of thickness behind, base page, flipping sheet */}
          <div className="relative [transform-style:preserve-3d]">
            <span aria-hidden className="absolute inset-x-3 -bottom-2 top-2 rounded-b-[1.4rem] border border-[#D4AF37]/25 bg-[#F6EFE0]" />
            <span aria-hidden className="absolute inset-x-1.5 -bottom-1 top-1 rounded-b-[1.4rem] border border-[#D4AF37]/25 bg-[#FBF6EA]" />
            <div className="relative" aria-live="polite">
              {page(base, !flip)}
            </div>
            {flip && sheet && (
              <FlipSheet key={`${flip.from.y}-${flip.from.m}-${flip.to.y}-${flip.to.m}`} dir={flip.dir} onDone={done}>
                {page(sheet, false)}
              </FlipSheet>
            )}
          </div>
         </motion.div>

          {/* Month chips */}
          <MonthChips shown={shown} onPick={go} lang={lang} t={t} tf={tf} />
        </div>
      </div>
    </section>
  );
}

const ymArgs = (v: YM) => [v.y, v.m] as const;

const noopSubscribe = () => () => {};
let clockCache: { now: number; today: string; y: number; m: number } | null = null;
/** One snapshot of the visitor clock per page load (stable for useSyncExternalStore) */
function readClock() {
  if (!clockCache) {
    const d = new Date();
    clockCache = { now: d.getTime(), today: iso(d.getFullYear(), d.getMonth() + 1, d.getDate()), y: d.getFullYear(), m: d.getMonth() + 1 };
  }
  return clockCache;
}
const ymOf = (date: string): YM => ({ y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)) });

/* ------------------------------------------------------------------ */
/* Flip sheet: two hinged halves, front = page, back = blank paper      */
/* ------------------------------------------------------------------ */

function FlipSheet({ dir, onDone, children }: { dir: 1 | -1; onDone: () => void; children: React.ReactNode }) {
  // p: 0 = lying on the pad, 1 = flipped up over the rings
  const p = useMotionValue(dir === 1 ? 0 : 1);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  useEffect(() => {
    const c = animate(p, dir === 1 ? 1 : 0, { duration: FLIP_S, ease: [0.45, 0.05, 0.25, 1], onComplete: () => doneRef.current() });
    return () => c.stop();
  }, [dir, p]);

  const upper = useTransform(p, (v) => `rotateX(${v * 172}deg)`);
  const curl = useTransform(p, (v) => `rotateX(${Math.sin(v * Math.PI) * 38}deg)`);
  const shade = useTransform(p, (v) => Math.min(0.55, v * 0.7));
  const cast = useTransform(p, (v) => Math.sin(v * Math.PI) * 0.6);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20 [transform-style:preserve-3d]">
      {/* Shadow the moving sheet casts on the page below */}
      <motion.span
        style={{ opacity: cast }}
        className="absolute inset-0 rounded-b-[1.4rem] bg-gradient-to-b from-[#17295e]/45 via-[#17295e]/15 to-transparent"
      />
      <motion.div style={{ transform: upper, transformOrigin: "50% 0%" }} className="absolute inset-x-0 top-0 h-1/2 [transform-style:preserve-3d]">
        <Face part="top" shade={shade}>
          {children}
        </Face>
        <Back part="top" />
        {/* Lower half hinged at the middle → the bend */}
        <motion.div style={{ transform: curl, transformOrigin: "50% 0%" }} className="absolute inset-x-0 top-full h-full [transform-style:preserve-3d]">
          <Face part="bottom" shade={shade}>
            {children}
          </Face>
          <Back part="bottom" />
        </motion.div>
      </motion.div>
    </div>
  );
}

/** One half of the page front: the full page, clipped to its half */
function Face({ part, shade, children }: { part: "top" | "bottom"; shade: MotionValue<number>; children: React.ReactNode }) {
  return (
    <div className={`absolute inset-0 overflow-hidden [backface-visibility:hidden] ${part === "bottom" ? "rounded-b-[1.4rem]" : ""}`}>
      <div className={`absolute inset-x-0 h-[200%] ${part === "top" ? "top-0" : "-top-full"}`}>{children}</div>
      <motion.span
        style={{ opacity: shade }}
        className={`absolute inset-0 ${part === "top" ? "bg-gradient-to-b from-transparent to-[#2a1d10]/40" : "bg-gradient-to-b from-[#2a1d10]/40 to-[#2a1d10]/10"}`}
      />
    </div>
  );
}

/** Back of the sheet: plain paper with a soft fold gradient */
function Back({ part }: { part: "top" | "bottom" }) {
  return (
    <div
      className={`absolute inset-0 [backface-visibility:hidden] [transform:rotateX(180deg)] ${
        part === "bottom" ? "rounded-b-[1.4rem] bg-gradient-to-t from-[#EFE5CF] to-[#F8F1E2]" : "bg-gradient-to-b from-[#E9DDC2] to-[#F8F1E2]"
      } border-x border-[#D4AF37]/25`}
    />
  );
}

/* ------------------------------------------------------------------ */
/* One month page                                                      */
/* ------------------------------------------------------------------ */

function CalendarPage({
  ym,
  announcements,
  now,
  todayIso,
  selected,
  onSelect,
  upcoming,
  onUpcoming,
}: {
  ym: YM;
  announcements: Announcement[];
  now: number | null;
  todayIso: string | null;
  selected: string | null;
  /** Set on the live page only — the copy riding the flipping sheet is inert */
  onSelect?: (date: string) => void;
  upcoming: Upcoming | null;
  onUpcoming?: () => void;
}) {
  const { t, tf, lang } = useT();
  const { y, m } = ym;
  const root = useRef<HTMLDivElement>(null);
  const live = Boolean(onSelect);

  // Bring the picked day's row into view (inside its box, and on mobile on the page)
  useEffect(() => {
    if (!live || !selected) return;
    const row = root.current?.querySelector<HTMLElement>(`[data-row="${selected}"]`);
    row?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [live, selected, y, m]);
  const events = useMemo(() => getMonthEvents(y, m), [y, m]);
  const notes = useMemo(
    () => announcements.filter((a) => a.date.startsWith(`${y}-${String(m).padStart(2, "0")}`)).sort((a, b) => a.date.localeCompare(b.date)),
    [announcements, y, m]
  );

  const locale = LOCALE[lang];
  const monthLocal = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(Date.UTC(y, m - 1, 1));
  const monthEn = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(Date.UTC(y, m - 1, 1)).toUpperCase();
  const year = lang === "th" ? y + 543 : y;
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(Date.UTC(2026, 0, 4 + i))
  );

  const firstWd = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = i - firstWd + 1;
    return d >= 1 && d <= days ? d : null;
  });

  const byDate = new Map<string, CalendarEvent[]>();
  for (const e of events) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  const noteDates = new Set(notes.map((a) => a.date));

  const evTitle = (e: CalendarEvent) => (e.of ? `${t(e.title)} (${t(e.of)})` : t(e.title));
  const listed = events.filter((e) => e.kind !== "buddhist");
  const holyDays = events.filter((e) => e.kind === "buddhist").map((e) => Number(e.date.slice(8)));
  const dayLabel = (d: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

  return (
    <div ref={root} className="grid h-full grid-cols-1 gap-4 rounded-b-[1.4rem] border border-t-0 border-[#D4AF37]/30 bg-[#FFFDF8] p-4 sm:p-6 lg:h-[600px] lg:grid-cols-[1.5fr_1fr] lg:gap-6 lg:p-8">
      {/* Left: month + grid */}
      <div className="flex min-w-0 flex-col">
        <div className="flex items-end gap-4 border-b border-[#D4AF37]/25 pb-4">
          <span className="font-inter text-5xl font-light leading-none tabular-nums text-[#8A6F3A] sm:text-6xl">{String(m).padStart(2, "0")}</span>
          <div className="min-w-0">
            <p className="font-kanit text-xl leading-snug text-[#17295e] sm:text-2xl">
              {monthLocal}
              {lang !== "en" && <span className="text-[#17295e]/70"> / </span>}
              {lang !== "en" && <span className="font-inter text-sm tracking-[0.2em] text-[#7D6532] sm:text-base">{monthEn}</span>}
            </p>
            <p className="font-inter text-sm tracking-[0.25em] text-[#14171F]/70">{year}</p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-7 text-center font-kanit text-sm text-[#14171F]/70">
          {weekdays.map((w, i) => (
            <span key={w} className={`py-1.5 ${i === 0 ? "text-[#C0392B]/80" : ""}`}>
              {w}
            </span>
          ))}
        </div>
        <div className="grid flex-1 grid-cols-7 grid-rows-6 gap-1">
          {cells.map((d, i) => {
            if (!d) return <span key={i} />;
            const date = iso(y, m, d);
            const evs = byDate.get(date) ?? [];
            const off = evs.some((e) => e.kind === "holiday" || e.kind === "substitute") || i % 7 === 0;
            const today = date === todayIso;
            const hasNote = noteDates.has(date);
            const fresh = hasNote && now !== null && notes.some((a) => a.date === date && isNew(a, now));
            const kinds = [...new Set(evs.map((e) => e.kind === "substitute" ? "holiday" : e.kind))];
            const label = [String(d), ...evs.map(evTitle), ...(hasNote ? [t("มีประกาศ")] : [])].join(" · ");
            const on = selected === date;
            return (
              <button
                key={i}
                type="button"
                tabIndex={live ? 0 : -1}
                onClick={() => onSelect?.(date)}
                aria-pressed={on}
                title={label}
                aria-label={label}
                className={`relative flex min-h-[2.6rem] flex-col items-center justify-center rounded-xl transition-[background-color,box-shadow,transform] duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757] sm:min-h-[3rem] ${
                  today ? "bg-[#17295e] text-white" : evs.length || hasNote ? "bg-[#FAF3E3] hover:bg-[#F3E7C9]" : "hover:bg-[#FAF3E3]"
                } ${on ? "shadow-[0_0_0_2px_#C8A96A,0_0_14px_rgba(212,175,55,0.5)]" : ""}`}
              >
                <span className={`font-inter text-sm tabular-nums sm:text-base ${today ? "" : off ? "text-[#C0392B]" : "text-[#17295e]"}`}>{d}</span>
                {kinds.length > 0 && (
                  <span className="mt-1 flex gap-1">
                    {kinds.map((k) => (
                      <span key={k} className={`h-1.5 w-1.5 rounded-full ${today && k === "buddhist" ? "bg-[#E8D9B5]" : KIND_DOT[k]}`} />
                    ))}
                  </span>
                )}
                {hasNote && (
                  <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
                    {fresh && <span className="absolute inline-flex h-full w-full rounded-full bg-[#E24B4A] opacity-75 motion-safe:animate-ping" />}
                    <span className={`relative inline-flex h-2 w-2 rounded-full ${fresh ? "bg-[#E24B4A]" : "bg-[#C8A96A]"}`} />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 font-sarabun text-sm text-[#14171F]/70">
          {[
            { c: "bg-[#C0392B]", l: "วันหยุดราชการ / ชดเชย" },
            { c: "bg-[#17295e]", l: "วันพระ" },
            { c: "bg-[#C8A96A]", l: "วันสำคัญ" },
            { c: "bg-[#E24B4A]", l: "ประกาศใหม่", pulse: true },
          ].map(({ c, l, pulse }) => (
            <li key={l} className="inline-flex items-center gap-1.5">
              <span className={`relative h-2 w-2 rounded-full ${c}`}>
                {pulse && <span className={`absolute inset-0 rounded-full ${c} opacity-70 motion-safe:animate-ping`} />}
              </span>
              {t(l)}
            </li>
          ))}
        </ul>
      </div>

      {/* Right: important days + notes */}
      <div className="grid min-h-0 grid-rows-[auto_auto] gap-4 lg:grid-rows-2">
        <div className="flex min-h-0 flex-col rounded-2xl border border-[#D4AF37]/25 bg-white p-4">
          <h3 className="font-kanit text-base text-[#17295e]">{t("วันสำคัญ")}</h3>
          {upcoming && (
            <button
              type="button"
              tabIndex={live ? 0 : -1}
              onClick={onUpcoming}
              title={t("วันสำคัญถัดไป")}
              className="mt-2 flex w-full items-center gap-2 rounded-xl bg-[#FAF3E3] px-3 py-1.5 text-left font-sarabun text-sm text-[#6B5A3A] transition-colors hover:bg-[#F3E7C9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757]"
            >
              <Hourglass aria-hidden className="h-3.5 w-3.5 shrink-0 text-[#7D6532]" />
              <span className="min-w-0 leading-snug">
                <span className="font-kanit text-[#17295e]">
                  {upcoming.days === 0 ? t("วันนี้") : upcoming.days === 1 ? t("พรุ่งนี้") : tf("อีก {n} วัน", { n: upcoming.days })}
                </span>
                {": "}
                {upcoming.of ? `${t(upcoming.title)} (${t(upcoming.of)})` : t(upcoming.title)}
              </span>
            </button>
          )}
          <ul className="-mx-1.5 mt-1.5 min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain px-1.5 py-0.5">
            {listed.length === 0 && <li className="font-sarabun text-sm text-[#14171F]/70">{t("ไม่มีวันหยุดหรือวันสำคัญในเดือนนี้")}</li>}
            {listed.slice(0, 6).map((e) => (
              <li key={e.date + e.title} data-row={e.date} className={`flex items-start gap-3 rounded-lg px-2 py-1 font-sarabun text-sm transition-[background-color,box-shadow] duration-300 ${selected === e.date ? GLOW : ""}`}>
                <span className="w-14 shrink-0 font-inter text-sm tabular-nums text-[#7D6532]">{dayLabel(e.date)}</span>
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${KIND_DOT[e.kind]}`} />
                <span className="min-w-0 text-[#14171F]/80">{evTitle(e)}</span>
              </li>
            ))}
            {listed.length > 6 && <li className="font-sarabun text-sm text-[#14171F]/70">{tf("และอีก {n} วัน", { n: listed.length - 6 })}</li>}
          </ul>
          {holyDays.length > 0 && (
            <p className="mt-2 border-t border-[#D4AF37]/20 pt-2 font-sarabun text-sm text-[#14171F]/70">
              <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#17295e] align-middle" />
              {t("วันพระ")}:{" "}
              {holyDays.map((d, i) => {
                const date = iso(y, m, d);
                return (
                  <React.Fragment key={d}>
                    {i > 0 && ", "}
                    {/* A listed holiday on the same day already owns the scroll target */}
                    <span
                      data-row={listed.some((e) => e.date === date) ? undefined : date}
                      className={`rounded px-0.5 transition-[background-color,box-shadow] duration-300 ${selected === date ? `${GLOW} text-[#17295e]` : ""}`}
                    >
                      {d}
                    </span>
                  </React.Fragment>
                );
              })}
            </p>
          )}
        </div>

        <div className="flex min-h-0 flex-col rounded-2xl border border-[#D4AF37]/25 bg-[#17295e] p-4 text-white">
          <h3 className="flex items-center gap-2 font-kanit text-base text-[#F3E7C9]">
            <BellRing aria-hidden className="h-4 w-4" />
            {t("บันทึกของเดือนนี้ / ประกาศอัปเดต")}
          </h3>
          <ul className="-mx-1.5 mt-1.5 min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-1.5 py-0.5">
            {notes.length === 0 && <li className="font-sarabun text-sm text-white/50">{t("ยังไม่มีประกาศในเดือนนี้")}</li>}
            {notes.slice(0, 4).map((a) => (
              <li key={a.id} data-row={noteRow(a, listed)} className={`rounded-lg px-2 py-1 font-sarabun text-sm transition-[background-color,box-shadow] duration-300 ${selected === a.date ? GLOW : ""}`}>
                <span className="flex items-center gap-2 font-inter text-sm text-[#C8A96A]">
                  {dayLabel(a.date)}
                  {now !== null && isNew(a, now) && (
                    <span className="rounded-full bg-[#E24B4A] px-1.5 py-px font-kanit text-[12px] text-white">{t("ใหม่")}</span>
                  )}
                </span>
                <span className="mt-0.5 block text-white/90 line-clamp-2">{t(a.title)}</span>
                {a.link && <NoteLink href={a.link} label={t("อ่านรายละเอียด")} live={live} />}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** Scroll target for a note — only when no row in "วันสำคัญ" already takes that day */
const noteRow = (a: Announcement, listed: CalendarEvent[]) => (listed.some((e) => e.date === a.date) ? undefined : a.date);

/** "อ่านรายละเอียด" under an announcement that carries a link (site path or full URL) */
function NoteLink({ href, label, live }: { href: string; label: string; live: boolean }) {
  const cls =
    "mt-1 inline-flex items-center gap-1 font-kanit text-sm text-[#E8D9B5] underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]";
  const inner = (
    <>
      {label}
      <ArrowUpRight aria-hidden className="h-3.5 w-3.5" />
    </>
  );
  return /^https?:\/\//.test(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer" tabIndex={live ? 0 : -1} className={cls}>
      {inner}
    </a>
  ) : (
    <Link href={href} tabIndex={live ? 0 : -1} className={cls}>
      {inner}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Live announcement ticker                                            */
/* ------------------------------------------------------------------ */

function Ticker({ items, onPick }: { items: Announcement[]; onPick: (a: Announcement) => void }) {
  const { t, tf } = useT();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (items.length < 2) return;
    const id = window.setInterval(() => setI((v) => (v + 1) % items.length), 4000);
    return () => window.clearInterval(id);
  }, [items.length]);
  if (items.length === 0) return null;
  const a = items[i % items.length];
  return (
    <button
      type="button"
      onClick={() => onPick(a)}
      className="group flex max-w-[min(30rem,100%)] items-center gap-3 rounded-full border border-[#D4AF37]/30 bg-[#17295e] py-1.5 pl-2 pr-4 text-left text-white transition-colors hover:bg-[#1b2a5c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757]"
    >
      <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#E24B4A] px-2.5 py-1 font-kanit text-sm">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inset-0 rounded-full bg-white opacity-80 motion-safe:animate-ping" />
          <span className="relative h-1.5 w-1.5 rounded-full bg-white" />
        </span>
        {tf("ประกาศใหม่ {n}", { n: items.length })}
      </span>
      <span className="relative h-5 min-w-0 flex-1 overflow-hidden" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={a.id}
            initial={{ y: "100%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            exit={{ y: "-100%", opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="block truncate font-sarabun text-sm text-white/90"
          >
            {t(a.title)}
          </motion.span>
        </AnimatePresence>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Month chips                                                         */
/* ------------------------------------------------------------------ */

function MonthChips({
  shown,
  onPick,
  lang,
  t,
}: {
  shown: YM;
  onPick: (ym: YM) => void;
  lang: LanguageCode;
  t: (s: string) => string;
  tf: (s: string, v: Record<string, string | number>) => string;
}) {
  const years = Array.from({ length: CALENDAR_END.y - CALENDAR_START.y + 1 }, (_, i) => CALENDAR_START.y + i);
  const fmt = new Intl.DateTimeFormat(LOCALE[lang], { month: "short", timeZone: "UTC" });
  return (
    <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
      <div role="group" aria-label={t("เลือกปี")} className="flex shrink-0 gap-1 rounded-full border border-[#D4AF37]/30 bg-white p-1">
        {years.map((y) => (
          <button
            key={y}
            type="button"
            aria-pressed={shown.y === y}
            onClick={() => onPick({ y, m: shown.m })}
            className={`rounded-full px-3 py-1 font-inter text-sm tabular-nums transition-colors ${
              shown.y === y ? "bg-[#17295e] text-white" : "text-[#17295e]/70 hover:bg-[#FAF3E3]"
            }`}
          >
            {lang === "th" ? y + 543 : y}
          </button>
        ))}
      </div>
      <div role="group" aria-label={t("เลือกเดือน")} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
          const on = shown.m === m;
          return (
            <button
              key={m}
              type="button"
              aria-pressed={on}
              onClick={() => onPick({ y: shown.y, m })}
              className={`shrink-0 rounded-full border px-3 py-1 font-kanit text-sm transition-colors ${
                on ? "border-[#C8A96A] bg-[#FAF3E3] text-[#6B5A3A]" : "border-transparent text-[#14171F]/70 hover:border-[#D4AF37]/40"
              }`}
            >
              {fmt.format(Date.UTC(shown.y, m - 1, 1))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
