"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Minus, Plus, X, ZoomIn } from "lucide-react";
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
  const { t, tf } = useT();
  const pathname = usePathname();
  const [level, setLevel] = useState(100);
  /** Collapsed to one round button until asked for, so it never sits on top of content */
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const resetRef = useRef<HTMLButtonElement>(null);

  // Open: click outside or Esc folds it back
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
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
  };
  const expand = () => {
    setOpen(true);
    // After the panel stops being inert
    requestAnimationFrame(() => resetRef.current?.focus({ preventScroll: true }));
  };
  const collapse = () => {
    setOpen(false);
    toggleRef.current?.focus({ preventScroll: true });
  };

  // Fixed px sizes on purpose: the control itself must not grow with the zoom
  const shell = "border border-[#C8A96A] bg-[#FAF8F5] shadow-[0_6px_18px_-8px_rgba(23,41,94,0.45),0_0_0_4px_rgba(200,169,106,0.12)]";
  const swap = "transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none";
  const btn =
    "grid h-[36px] min-w-[36px] place-items-center rounded-full text-[#17295e] transition-colors hover:bg-[#F1E9D6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent";
  const zoomed = level !== 100;

  return (
    // Sits above the centred jump bars / the mobile apply bar; drops to the corner only once the
    // screen is wide enough (1340px) for the open panel to clear a jump bar at 150% zoom
    <div ref={wrapRef} className="fixed bottom-24 right-3 z-[45] h-[46px] w-[46px] sm:right-4 min-[1340px]:bottom-6">
      {/* Collapsed: one round button; a gold dot says a zoom level is in force */}
      <button
        ref={toggleRef}
        type="button"
        onClick={expand}
        inert={open}
        aria-expanded={open}
        aria-label={zoomed ? `${t("ปรับขนาดการแสดงผล")} — ${tf("กำลังขยายที่ {n}%", { n: level })}` : t("ปรับขนาดการแสดงผล")}
        title={t("ปรับขนาดการแสดงผล")}
        className={`absolute inset-0 grid place-items-center rounded-full text-[#17295e] hover:bg-[#F6F0E2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#17295e] focus-visible:ring-offset-2 ${shell} ${swap} ${
          open ? "pointer-events-none scale-75 opacity-0" : "scale-100 opacity-100"
        }`}
      >
        <ZoomIn className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden />
        {zoomed && <span aria-hidden className="absolute -right-[2px] -top-[2px] h-[12px] w-[12px] rounded-full border-2 border-[#FAF8F5] bg-[#C8A96A]" />}
      </button>

      {/* Expanded: − / level (click = 100%) / + / close, growing leftwards from the button */}
      <div
        role="group"
        aria-label={t("ปรับขนาดการแสดงผล")}
        inert={!open}
        className={`absolute bottom-0 right-0 flex h-[46px] origin-right items-center gap-[2px] rounded-full px-[4px] ${shell} ${swap} ${
          open ? "scale-100 opacity-100" : "pointer-events-none scale-x-50 opacity-0"
        }`}
      >
        <button type="button" className={btn} onClick={() => change(level - STEP)} disabled={level <= MIN} aria-label={t("ย่อขนาดหน้าจอ")} title={t("ย่อขนาดหน้าจอ")}>
          <Minus className="h-[16px] w-[16px]" aria-hidden />
        </button>
        <button
          ref={resetRef}
          type="button"
          className={`${btn} w-[52px] font-inter text-[13px] font-semibold tabular-nums`}
          onClick={() => change(100)}
          aria-label={t("คืนค่าขนาดปกติ (100%)")}
          title={t("คืนค่าขนาดปกติ (100%)")}
          aria-live="polite"
        >
          {level}%
        </button>
        <button type="button" className={btn} onClick={() => change(level + STEP)} disabled={level >= MAX} aria-label={t("ขยายขนาดหน้าจอ")} title={t("ขยายขนาดหน้าจอ")}>
          <Plus className="h-[16px] w-[16px]" aria-hidden />
        </button>
        <span aria-hidden className="mx-[2px] h-[20px] w-px bg-[#E5D9BD]" />
        <button type="button" className={btn} onClick={collapse} aria-label={t("พับเก็บ")} title={t("พับเก็บ")}>
          <X className="h-[16px] w-[16px]" aria-hidden />
        </button>
      </div>
    </div>
  );
}
