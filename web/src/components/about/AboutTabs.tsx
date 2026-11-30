"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useAboutCopy } from "@/i18n";
import ViewSwitcher, { type ViewId } from "./ViewSwitcher";
import HistoryTimeline from "./HistoryTimeline";
import VisionAndMission from "./VisionAndMission";
import MissionCompass from "./MissionCompass";
import CoreValues from "./CoreValues";
import ChairmanMessage from "./ChairmanMessage";
import LeadershipTeam from "./LeadershipTeam";

/* ==========================================================================
   /about — three tabbed views (V.2 view switcher)
   --------------------------------------------------------------------------
   1. ประวัติความเป็นมา (default) — sticky era timeline พ.ศ. 2488 → present
   2. วิสัยทัศน์ พันธกิจ และค่านิยม — vision, mission compass, philosophy
   3. ผู้นำของเรา — honorary chairman's message, chairman, board
   The bar sits under the V.1 hero (whose 5 jump cards open the matching tab); once it scrolls away a compact pill
   floats at the bottom (hidden over the footer). Switching fades the old view
   out, jumps to the top of the content while nothing is on screen, and fades
   the new one in. The view lives in the URL hash, and the site menu's
   /about#… links open the matching view and section.
   ========================================================================== */

const NAV_OFFSET = 80;

const HASH_MAP: Record<string, { view: ViewId; target: string }> = {
  history: { view: "history", target: "top" },
  vision: { view: "vision", target: "top" },
  mission: { view: "vision", target: "mission" },
  values: { view: "vision", target: "values" },
  leadership: { view: "leadership", target: "top" },
  chairman: { view: "leadership", target: "top" },
  board: { view: "leadership", target: "leadership" },
};

const isAboutPath = (p: string) => p.replace(/\/+$/, "") === "/about";

/** Rounded section card, as on the home page */
export function Frame({ children, bare = false }: { children: React.ReactNode; bare?: boolean }) {
  return (
    <div className={`w-full overflow-clip rounded-[1.75rem] ${bare ? "" : "border border-[#a28757]/20 bg-[#FAF8F3]"}`}>
      {children}
    </div>
  );
}

export default function AboutTabs() {
  const { copy } = useAboutCopy();
  const reduce = useReducedMotion();
  const [view, setView] = useState<ViewId>("history");
  const viewRef = useRef<ViewId>("history");
  const pending = useRef<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [barGone, setBarGone] = useState(false);
  const [footerIn, setFooterIn] = useState(false);

  const flushScroll = useCallback(
    (smooth: boolean) => {
      const target = pending.current;
      pending.current = null;
      if (!target) return;
      const el = target === "top" ? barRef.current : document.getElementById(target);
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - NAV_OFFSET - (target === "top" ? 8 : 0);
      window.scrollTo({ top, behavior: smooth && !reduce ? "smooth" : "auto" });
    },
    [reduce],
  );

  const go = useCallback(
    (next: ViewId, target = "top") => {
      pending.current = target;
      const hash = target === "top" ? next : Object.keys(HASH_MAP).find((k) => HASH_MAP[k].target === target) ?? next;
      window.history.replaceState(window.history.state, "", `#${hash}`);
      if (next === viewRef.current) {
        flushScroll(true);
        return;
      }
      viewRef.current = next;
      setView(next);
    },
    [flushScroll],
  );

  // Initial view from the hash, and /about#… links clicked while on the page
  useEffect(() => {
    const fromHash = () => {
      const hit = HASH_MAP[window.location.hash.replace("#", "")];
      if (hit) go(hit.view, hit.target);
    };
    fromHash();
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, window.location.href);
      const hit = HASH_MAP[url.hash.replace("#", "")];
      if (url.origin !== window.location.origin || !isAboutPath(url.pathname) || !hit) return;
      e.preventDefault();
      go(hit.view, hit.target);
    };
    window.addEventListener("hashchange", fromHash);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      document.removeEventListener("click", onClick, true);
    };
  }, [go]);

  // Floating pill once the bar has scrolled above the viewport; hidden over the footer
  useEffect(() => {
    const bar = barRef.current;
    const footer = document.querySelector("footer");
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.target === bar) setBarGone(!en.isIntersecting && en.boundingClientRect.top < 0);
        else setFooterIn(en.isIntersecting);
      }
    });
    if (bar) io.observe(bar);
    if (footer) io.observe(footer);
    return () => io.disconnect();
  }, []);

  const pillShown = barGone && !footerIn;

  return (
    <>
      <div ref={barRef} className="mx-auto w-full max-w-4xl scroll-mt-24">
        <ViewSwitcher view={view} onChange={go} labels={copy.nav.views} ariaLabel={copy.nav.label} variant="bar" />
      </div>

      <div ref={contentRef} id="about-view-panel" role="tabpanel">
        <AnimatePresence mode="wait" initial={false} onExitComplete={() => flushScroll(false)}>
          <motion.div
            key={view}
            className="flex flex-col gap-2 sm:gap-3"
            initial={{ opacity: 0, y: reduce ? 0 : 18 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } }}
            exit={{ opacity: 0, transition: { duration: 0.22, ease: "easeIn" } }}
          >
            {view === "history" && (
              <Frame>
                <HistoryTimeline />
              </Frame>
            )}
            {view === "vision" && (
              <>
                <Frame>
                  <VisionAndMission />
                </Frame>
                {/* sticky stage: no clipping wrapper, the stage is its own rounded card */}
                <MissionCompass />
                <Frame>
                  <CoreValues />
                </Frame>
              </>
            )}
            {view === "leadership" && (
              <>
                <Frame>
                  <ChairmanMessage />
                </Frame>
                <Frame>
                  <LeadershipTeam />
                </Frame>
              </>
            )}
          </motion.div>
        </AnimatePresence>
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
              <ViewSwitcher view={view} onChange={go} labels={copy.nav.short} ariaLabel={copy.nav.label} variant="pill" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
