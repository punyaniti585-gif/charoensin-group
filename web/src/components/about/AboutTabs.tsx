"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useAboutCopy, useT } from "@/i18n";
import ViewSwitcher, { VIEW_ORDER, type ViewId } from "./ViewSwitcher";
import HistoryTimeline from "./HistoryTimeline";
import VisionAndMission from "./VisionAndMission";
import MissionCompass from "./MissionCompass";
import CoreValues from "./CoreValues";
import ChairmanMessage from "./ChairmanMessage";
import LeadershipTeam from "./LeadershipTeam";

/* ==========================================================================
   /about — one continuous page, five sections, anchor scroll-spy
   --------------------------------------------------------------------------
   Under the V.1 hero, in order:
     #history     ประวัติความเป็นมา — sticky scroll timeline (2488 → ปัจจุบัน)
     #vision      วิสัยทัศน์ — pop-out arch
     #mission     พันธกิจ — scroll-pinned compass
     #values      ปรัชญาการทำงาน — employee / partner toggle
     #leadership  ผู้นำของเรา — honorary chairman's message, board, advisors
   then the footer. Section cards alternate warm cream / champagne cream with
   a thin gold edge. The bar under the hero and the floating pill list the
   five sections: a button smooth-scrolls to its section; one rAF-throttled
   scroll handler marks the section being read as active and fills a thin
   gold reading-progress line under each pill button (scaleX, no re-render).
   ========================================================================== */

/** Rounded section card; tones alternate #FAF8F3 ↔ #F3EDE0 */
export function Frame({ children, tone = "cream" }: { children: React.ReactNode; tone?: "cream" | "champagne" }) {
  return (
    <div
      className={`w-full overflow-clip rounded-[1.75rem] border border-[#C8A96A]/30 ${
        tone === "champagne" ? "bg-[#F3EDE0]" : "bg-[#FAF8F3]"
      }`}
    >
      {children}
    </div>
  );
}

/** Where the section starts reading (fraction of the viewport from the top) */
const READ_LINE = 0.42;

export default function AboutTabs() {
  const { copy } = useAboutCopy();
  const { t } = useT();
  const reduce = useReducedMotion();
  const [active, setActive] = useState<ViewId>("history");
  const barRef = useRef<HTMLDivElement>(null);
  const [barGone, setBarGone] = useState(false);
  const [footerIn, setFooterIn] = useState(false);

  const labels: Record<ViewId, string> = {
    history: t("ประวัติความเป็นมา"),
    vision: t("วิสัยทัศน์"),
    mission: t("พันธกิจ"),
    values: t("ปรัชญาการทำงาน"),
    leadership: t("ผู้นำของเรา"),
  };
  const short: Record<ViewId, string> = {
    history: t("ประวัติ"),
    vision: t("วิสัยทัศน์"),
    mission: t("พันธกิจ"),
    values: t("ปรัชญา"),
    leadership: t("ผู้นำ"),
  };

  const go = useCallback(
    (id: ViewId) => {
      const el = document.getElementById(id);
      if (!el) return;
      setActive(id);
      el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      window.history.replaceState(window.history.state, "", `#${id}`);
    },
    [reduce],
  );

  // One scroll handler (once per frame): scroll-spy, pill progress lines, pill visibility.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      const line = vh * READ_LINE;
      let current: ViewId = "history";
      for (const id of VIEW_ORDER) {
        const el = document.getElementById(id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= line) current = id;
        const p = Math.min(1, Math.max(0, (line - r.top) / Math.max(1, r.height)));
        document.querySelectorAll<HTMLElement>(`[data-prog="${id}"]`).forEach((s) => {
          s.style.transform = `scaleX(${p.toFixed(3)})`;
        });
      }
      setActive((prev) => (prev === current ? prev : current));
      const bar = barRef.current;
      if (bar) setBarGone(bar.getBoundingClientRect().bottom < 0);
      const footer = document.querySelector("footer");
      if (footer) setFooterIn(footer.getBoundingClientRect().top < vh);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // the pill mounts later (AnimatePresence) — refresh its lines when it appears
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      mo.disconnect();
    };
  }, []);

  // Deep links (/about#mission, #values, #leadership …): the pinned compass and
  // timeline set their heights after mount, which moves everything below, so
  // land on the anchor again once the layout has settled.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    const tm = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "start" }), 400);
    return () => window.clearTimeout(tm);
  }, []);

  const pillShown = barGone && !footerIn;

  return (
    <>
      <div ref={barRef} className="mx-auto w-full max-w-5xl">
        <ViewSwitcher view={active} onChange={go} labels={labels} ariaLabel={copy.nav.label} variant="bar" />
      </div>

      {/* 1 — ประวัติความเป็นมา */}
      <Frame tone="cream">
        <HistoryTimeline />
      </Frame>

      {/* 2 — วิสัยทัศน์ */}
      <div id="vision-mission" className="flex flex-col gap-2 sm:gap-3">
        <Frame tone="champagne">
          <VisionAndMission />
        </Frame>
        {/* 3 — พันธกิจ (sticky stage: no clipping wrapper, the stage is its own rounded card) */}
        <MissionCompass />
        {/* 4 — ปรัชญาการทำงาน */}
        <Frame tone="cream">
          <CoreValues />
        </Frame>
      </div>

      {/* 5 — ผู้นำของเรา */}
      <div id="leadership" className="flex scroll-mt-24 flex-col gap-2 sm:gap-3">
        <Frame tone="champagne">
          <ChairmanMessage />
        </Frame>
        <Frame tone="cream">
          <LeadershipTeam />
        </Frame>
      </div>

      {/* Floating pill (outside every transformed wrapper, so `fixed` works) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 sm:bottom-6">
        <AnimatePresence>
          {pillShown && (
            <motion.div
              className="pointer-events-auto"
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.96 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            >
              <ViewSwitcher view={active} onChange={go} labels={short} ariaLabel={copy.nav.label} variant="pill" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
