"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { useT } from "@/i18n";

/**
 * Accessibility zoom: scales the page by changing the root font-size (every
 * rem-based size follows; no CSS `zoom`, so layout, vh units and fixed
 * elements behave the same in every browser). The level is saved in
 * localStorage and applied before first paint by ZOOM_INIT_SCRIPT (layout).
 */
export const ZOOM_KEY = "csg-zoom";
const MIN = 80;
const MAX = 150;
const STEP = 10;

/** Inline script (runs in <head>) so the saved level shows without a flash */
export const ZOOM_INIT_SCRIPT = `try{var z=parseInt(localStorage.getItem("${ZOOM_KEY}"),10);if(z>=${MIN}&&z<=${MAX}&&z!==100)document.documentElement.style.fontSize=z+"%"}catch(e){}`;

function readLevel(): number {
  try {
    const z = parseInt(window.localStorage.getItem(ZOOM_KEY) ?? "", 10);
    return z >= MIN && z <= MAX ? z : 100;
  } catch {
    return 100;
  }
}

function apply(level: number) {
  document.documentElement.style.fontSize = level === 100 ? "" : `${level}%`;
  try {
    if (level === 100) window.localStorage.removeItem(ZOOM_KEY);
    else window.localStorage.setItem(ZOOM_KEY, String(level));
  } catch {
    /* storage unavailable (private mode) — the level just isn't remembered */
  }
}

export default function ZoomControl() {
  const { t } = useT();
  const pathname = usePathname();
  const [level, setLevel] = useState(100);
  /** Phones: collapsed to a small "Aa" button so it never sits on top of content */
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const armIdle = () => {
    if (idle.current) clearTimeout(idle.current);
    idle.current = setTimeout(() => setOpen(false), 5000);
  };
  useEffect(() => {
    if (!open) return;
    armIdle();
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      if (idle.current) clearTimeout(idle.current);
    };
  }, [open]);

  useEffect(() => {
    // Restore the saved level on mount (hydration-safe: state starts at 100)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLevel(readLevel());
  }, []);

  if (pathname.startsWith("/admin")) return null;

  const change = (next: number) => {
    const v = Math.min(MAX, Math.max(MIN, next));
    setLevel(v);
    apply(v);
    if (open) armIdle();
  };

  // Fixed px sizes on purpose: the control itself must not grow with the zoom
  const btn =
    "grid h-8 min-w-8 place-items-center rounded-full text-[#17295e] transition-colors hover:bg-[#17295e] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#17295e]";

  return (
    <div ref={wrapRef} className="fixed bottom-24 right-3 z-[45] sm:right-4 lg:bottom-6">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-label={t("ปรับขนาดการแสดงผล")}
        className={`${open ? "hidden" : "grid"} h-10 w-10 place-items-center rounded-full border border-[#C8A96A]/70 bg-[#FAF8F3]/95 font-inter text-[13px] font-semibold text-[#17295e] shadow-[0_8px_22px_-10px_rgba(23,41,94,0.5)] backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] sm:hidden`}
      >
        Aa
      </button>
    <div
      role="group"
      aria-label={t("ปรับขนาดการแสดงผล")}
      className={`${open ? "flex" : "hidden"} flex-col items-center gap-0.5 rounded-full border border-[#C8A96A]/70 bg-[#FAF8F3]/95 p-1 shadow-[0_8px_22px_-10px_rgba(23,41,94,0.5)] backdrop-blur-sm sm:flex`}
    >
      <button type="button" className={btn} onClick={() => change(level + STEP)} disabled={level >= MAX} aria-label={t("ขยายขนาดหน้าจอ")} title={t("ขยายขนาดหน้าจอ")}>
        <Plus className="h-4 w-4" aria-hidden />
      </button>
      <button
        type="button"
        className={`${btn} px-1 font-inter text-[12px] font-semibold tabular-nums`}
        onClick={() => change(100)}
        aria-label={t("คืนค่าขนาดปกติ (100%)")}
        title={t("คืนค่าขนาดปกติ (100%)")}
        aria-live="polite"
      >
        {level}%
      </button>
      <button type="button" className={btn} onClick={() => change(level - STEP)} disabled={level <= MIN} aria-label={t("ย่อขนาดหน้าจอ")} title={t("ย่อขนาดหน้าจอ")}>
        <Minus className="h-4 w-4" aria-hidden />
      </button>
    </div>
    </div>
  );
}
