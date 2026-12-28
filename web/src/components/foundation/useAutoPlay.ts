"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAnimationFrame, useInView, useMotionValue, useReducedMotion } from "framer-motion";
import { useHydratedReducedMotion } from "@/lib/use-hydrated-reduced-motion";

export const AUTOPLAY_MS = 4500;

/**
 * Auto-advance timer for the /foundation carousels.
 *
 * - `progress` (0 → 1) is a MotionValue: bind it to a bar's `scaleX`, so the
 *   bar fills on transforms only, without re-rendering React.
 * - Hover (`hoverProps` on each area) holds the timer where it is; leaving
 *   resumes from the same point. `reset()` restarts from 0 (call it on every
 *   manual step so a slide never jumps right after a click).
 * - Also holds while `paused` (e.g. a modal is open), while keyboard focus
 *   (:focus-visible) is inside `ref`, while `ref` is off screen, while the
 *   tab is hidden, and after the user presses the pause button (`stopped`).
 * - Off entirely under prefers-reduced-motion (`enabled` is false).
 */
export function useAutoPlay<T extends HTMLElement>({
  onAdvance,
  paused = false,
  delay = AUTOPLAY_MS,
}: {
  onAdvance: () => void;
  paused?: boolean;
  delay?: number;
}) {
  const reduce = !!useReducedMotion();
  const stillView = useHydratedReducedMotion(); // decides what is rendered
  const ref = useRef<T>(null);
  const inView = useInView(ref, { amount: 0.2 });
  const progress = useMotionValue(0);
  const elapsed = useRef(0);
  const [hover, setHover] = useState(0); // count of hovered areas
  const [focused, setFocused] = useState(false);
  const [stopped, setStopped] = useState(false);

  const advance = useRef(onAdvance);
  useEffect(() => {
    advance.current = onAdvance;
  }, [onAdvance]);

  const enabled = !reduce;
  const running = enabled && !stopped && !paused && hover === 0 && !focused && inView;

  /* Real wall-clock time (Framer caps its frame delta at 40 ms, which would
     slow the timer on low-frame-rate devices) */
  const last = useRef<number | null>(null);
  useAnimationFrame(() => {
    const now = performance.now();
    const delta = last.current === null ? 0 : now - last.current;
    last.current = now;
    if (!running || document.hidden) return;
    elapsed.current += Math.min(delta, 1000); // no jump after a long stall (tab switch, debugger)
    if (elapsed.current >= delay) {
      elapsed.current = 0;
      progress.set(0);
      advance.current();
    } else {
      progress.set(elapsed.current / delay);
    }
  });

  const reset = useCallback(() => {
    elapsed.current = 0;
    progress.set(0);
  }, [progress]);

  /* Keyboard focus inside the section holds the timer (mouse clicks don't) */
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onIn = (e: FocusEvent) => setFocused((e.target as HTMLElement).matches?.(":focus-visible") ?? false);
    const onOut = (e: FocusEvent) => {
      if (!el.contains(e.relatedTarget as Node | null)) setFocused(false);
    };
    el.addEventListener("focusin", onIn);
    el.addEventListener("focusout", onOut);
    return () => {
      el.removeEventListener("focusin", onIn);
      el.removeEventListener("focusout", onOut);
    };
  }, []);

  const hoverProps = {
    onMouseEnter: () => setHover((h) => h + 1),
    onMouseLeave: () => setHover((h) => Math.max(0, h - 1)),
  };

  return {
    ref,
    progress,
    reset,
    enabled: !stillView,
    stopped,
    toggle: () => setStopped((s) => !s),
    hoverProps,
  };
}
