"use client";

import { useEffect, useRef, type PointerEvent, type ReactNode, type RefObject } from "react";
import { Loader2, X } from "lucide-react";
import { CARD } from "./fields";

/* Pieces shared by the calendar pages of E-Service: the tilting card, the side
   panel, the centred dialog and the "are you sure" box. */

/** Focus moves into the dialog, Tab stays inside, Esc closes, and focus goes back afterwards */
function useDialog(box: RefObject<HTMLElement | null>, onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const focusable = () => [...(box.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea") ?? [])];
    focusable()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current();
      if (e.key !== "Tab") return;
      const list = focusable();
      const edge = e.shiftKey ? list[0] : list[list.length - 1];
      if (document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? list[list.length - 1] : list[0])?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [box]);
}

/** The calendar card leans a little towards the pointer, with a soft light under it (mouse only) */
export function TiltCard({ children }: { children: ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const move = (e: PointerEvent) => {
    const el = card.current;
    if (!el || e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(1400px) rotateX(${(-y * 2.4).toFixed(2)}deg) rotateY(${(x * 2.4).toFixed(2)}deg)`;
    if (light.current) {
      light.current.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
      light.current.style.opacity = "1";
    }
  };
  const leave = () => {
    if (card.current) card.current.style.transform = "";
    if (light.current) light.current.style.opacity = "0";
  };
  return (
    <div ref={card} onPointerMove={move} onPointerLeave={leave} className={`es-tilt relative overflow-hidden !p-3 sm:!p-5 ${CARD}`}>
      <div ref={light} aria-hidden className="pointer-events-none absolute left-0 top-0 z-10 -ml-40 -mt-40 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(120,150,255,0.10),transparent_65%)] opacity-0 transition-opacity duration-300" />
      <div className="relative">{children}</div>
    </div>
  );
}

function Head({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-start gap-3">
      <h2 className="min-w-0 flex-1 break-words font-kanit text-lg font-semibold">{title}</h2>
      <button type="button" onClick={onClose} aria-label="ปิด" className="rounded-lg p-1.5 hover:bg-[#EEF1F8]">
        <X className="h-5 w-5" aria-hidden />
      </button>
    </div>
  );
}

/** A panel from the right (from below on phones) */
export function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useDialog(box, onClose);
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-stretch sm:justify-end">
      <div className="admin-fade absolute inset-0 bg-[#0A1228]/45" onClick={onClose} />
      <section ref={box} role="dialog" aria-modal="true" aria-label={title} className="es-panel es-panel-side relative max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:max-h-none sm:w-[380px] sm:rounded-l-2xl sm:rounded-tr-none">
        <Head title={title} onClose={onClose} />
        <div className="mt-3">{children}</div>
      </section>
    </div>
  );
}

/** A centred dialog for forms */
export function Modal({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useDialog(box, onClose);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3">
      <div className="admin-fade absolute inset-0 bg-[#0A1228]/45" onClick={onClose} />
      <section ref={box} role="dialog" aria-modal="true" aria-label={title} className={`admin-pop relative max-h-full w-full ${wide ? "max-w-[680px]" : "max-w-[420px]"} overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6`}>
        <div className="border-b border-[#E8ECF4] pb-3">
          <Head title={title} onClose={onClose} />
        </div>
        <div className="mt-4">{children}</div>
      </section>
    </div>
  );
}

export function ConfirmDialog({ title, text, confirmLabel, busy, onConfirm, onCancel }: { title: string; text: string; confirmLabel: string; busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  const box = useRef<HTMLElement>(null);
  const cancel = () => {
    if (!busy) onCancel();
  };
  useDialog(box, cancel);
  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center px-4">
      <div className="admin-fade absolute inset-0 bg-[#0A1228]/50" onClick={cancel} />
      <section ref={box} role="alertdialog" aria-modal="true" aria-label={title} className="admin-pop relative w-full max-w-[380px] rounded-2xl bg-white p-6 text-center shadow-2xl">
        <h2 className="font-kanit text-xl font-semibold">{title}</h2>
        <p className="mt-2 text-[15px] text-[#172033]/70">{text}</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button type="button" onClick={cancel} disabled={busy} className="rounded-full border border-[#D5DBEA] px-4 py-2 font-kanit hover:bg-[#F1F3F8]">
            กลับ
          </button>
          <button type="button" onClick={onConfirm} disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-full bg-[#6258AE] px-4 py-2 font-kanit text-white hover:bg-[#514898] disabled:opacity-60">
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
