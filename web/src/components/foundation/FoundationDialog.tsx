"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { luxEase } from "@/components/home/motion";

/**
 * Shared modal for the showcase and the activity lightbox.
 * Navy scrim (no blur), Esc / scrim click closes, focus moves to the close
 * button and returns to the opener, page scroll is locked while open.
 */
export default function FoundationDialog({
  open,
  onClose,
  label,
  closeLabel,
  onKey,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  closeLabel: string;
  onKey?: (key: string) => void;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const keyRef = useRef(onKey);
  useEffect(() => {
    keyRef.current = onKey;
  }, [onKey]);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    closeRef.current?.focus();
    const onDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else keyRef.current?.(e.key);
    };
    window.addEventListener("keydown", onDown);
    return () => {
      html.style.overflow = prev;
      window.removeEventListener("keydown", onDown);
      opener?.focus?.();
    };
  }, [open, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={label}
          className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.3 }}
        >
          <button type="button" aria-label={closeLabel} tabIndex={-1} onClick={onClose} className="absolute inset-0 cursor-default bg-[#0b1430]/85" />
          <motion.div
            className="relative z-10 max-h-full w-full max-w-5xl overflow-y-auto rounded-[1.5rem] bg-[#FAF8F3] text-[#111e46]"
            initial={reduce ? false : { opacity: 0, y: 30, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? undefined : { opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.45, ease: luxEase }}
          >
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-[#111e46] text-[#C8A96A] transition-colors hover:bg-[#1c2b5e]"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
