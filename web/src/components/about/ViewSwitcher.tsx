"use client";

import React from "react";
import { motion } from "framer-motion";
import { History, Eye, Compass, Gem, Crown } from "lucide-react";

/** The five sections of /about, in page order */
export type ViewId = "history" | "vision" | "mission" | "values" | "leadership";
export const VIEW_ORDER: ViewId[] = ["history", "vision", "mission", "values", "leadership"];

const ICONS: Record<ViewId, React.ComponentType<{ className?: string }>> = {
  history: History,
  vision: Eye,
  mission: Compass,
  values: Gem,
  leadership: Crown,
};

/** Section switcher for /about: the bar under the hero (`bar`) and the floating
    pill (`pill`). Each button scrolls to its section and the active one follows
    the scroll-spy. In the pill every button carries a thin gold reading-progress
    line (`data-prog`), driven straight from the scroll handler in AboutTabs
    (scaleX, no re-render). */
export default function ViewSwitcher({
  view,
  onChange,
  labels,
  ariaLabel,
  variant,
}: {
  view: ViewId;
  onChange: (v: ViewId) => void;
  labels: Record<ViewId, string>;
  ariaLabel: string;
  variant: "bar" | "pill";
}) {
  const pill = variant === "pill";
  return (
    <nav
      aria-label={ariaLabel}
      className={
        pill
          ? "no-scrollbar flex max-w-[calc(100vw-1.5rem)] items-center gap-1 overflow-x-auto rounded-full border border-[#C8A96A]/40 bg-[#1E3A8A] p-1.5 shadow-[0_18px_40px_-18px_rgba(30,58,138,0.7)]"
          : "no-scrollbar flex w-full gap-1 overflow-x-auto rounded-[1.5rem] border border-[#C8A96A]/30 bg-white p-1.5"
      }
    >
      {VIEW_ORDER.map((id) => {
        const active = id === view;
        const Icon = ICONS[id];
        return (
          <button
            key={id}
            type="button"
            aria-current={active ? "true" : undefined}
            onClick={() => onChange(id)}
            className={`relative flex shrink-0 items-center justify-center gap-2 overflow-hidden rounded-full font-kanit transition-colors duration-300 ${
              pill
                ? `px-3 py-2.5 text-[13px] sm:px-4 sm:text-sm ${active ? "text-[#1E3A8A]" : "text-white/80 hover:text-white"}`
                : `flex-1 px-4 py-3 text-sm lg:text-[15px] ${active ? "text-white" : "text-[#5C564E] hover:text-[#1E3A8A]"}`
            }`}
          >
            {active && (
              <motion.span
                layoutId={`about-switch-${variant}`}
                className={`absolute inset-0 rounded-full ${pill ? "bg-[#B5924C]" : "bg-[#1E3A8A]"}`}
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
                aria-hidden
              />
            )}
            <Icon className={`relative h-4 w-4 shrink-0 ${pill ? "hidden sm:block" : ""} ${!pill && active ? "text-[#C8A96A]" : ""}`} />
            <span className="relative whitespace-nowrap">{labels[id]}</span>
            {pill && (
              <span
                aria-hidden
                data-prog={id}
                className={`absolute inset-x-3 bottom-1 h-[2px] origin-left rounded-full ${active ? "bg-[#1E3A8A]/70" : "bg-[#C8A96A]"}`}
                style={{ transform: "scaleX(0)" }}
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
