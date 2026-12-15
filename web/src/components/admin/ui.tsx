"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Loader2, X } from "lucide-react";
import { errorText } from "@/lib/admin/supabase";
import type { Tone } from "@/lib/admin/types";

/* Shared pieces of the back office UI.
   Palette: warm cream #FAF8F5, white cards with a thin champagne-gold edge
   (#D4AF37 at 25%), deep navy #0F172A for primary buttons and the menu bar. */

export const inputCls =
  "w-full rounded-xl border border-[#D4AF37]/30 bg-white px-3 py-2 text-[15px] text-[#0F172A] outline-none transition placeholder:text-[#0F172A]/35 focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 disabled:bg-[#F4F1EA] disabled:text-[#0F172A]/55";

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 py-2 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#1E293B] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:cursor-not-allowed disabled:opacity-50";

export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/35 bg-white px-4 py-2 text-[15px] text-[#0F172A] transition hover:border-[#D4AF37] hover:bg-[#FBF6E6] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:cursor-not-allowed disabled:opacity-50";

export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#E7B9B2] bg-white px-4 py-2 text-[15px] text-[#A3271B] transition hover:bg-[#FCEFEC] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A3271B] disabled:cursor-not-allowed disabled:opacity-50";

export const btnDangerSolid =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#A3271B] px-4 py-2 text-[15px] font-semibold text-white transition hover:bg-[#8A1F15] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A3271B] disabled:cursor-not-allowed disabled:opacity-50";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-kanit text-2xl font-semibold text-[#0F172A] sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[15px] text-[#0F172A]/60">{description}</p>}
        <span className="mt-3 block h-[2px] w-14 rounded-full bg-[#D4AF37]" aria-hidden />
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <div id={id} className={`rounded-2xl border border-[#D4AF37]/25 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-24px_rgba(15,23,42,0.18)] ${className}`}>{children}</div>;
}

const TONES: Record<Tone, string> = {
  gold: "bg-[#FBF1CF] text-[#7A5C0E] border-[#EBD68C]",
  blue: "bg-[#E8EDFA] text-[#243B82] border-[#C3CFEF]",
  green: "bg-[#E6F3EA] text-[#1F6B3A] border-[#B9DCC5]",
  red: "bg-[#FBEAE7] text-[#A3271B] border-[#EFC3BC]",
  gray: "bg-[#F1EFEA] text-[#55524A] border-[#DDD8CC]",
};

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[13px] ${TONES[tone]}`}>{children}</span>;
}

export function Spinner({ label = "กำลังโหลด…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 px-4 py-12 text-[15px] text-[#0F172A]/60" role="status">
      <Loader2 className="h-5 w-5 animate-spin text-[#D4AF37]" aria-hidden />
      {label}
    </div>
  );
}

/* ---------------- Skeleton loading ---------------- */

export function Skeleton({ className = "" }: { className?: string }) {
  return <span className={`block animate-pulse rounded-md bg-[#EFE9DA] ${className}`} aria-hidden />;
}

/** Placeholder rows shown while a list loads */
export function TableSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div role="status" aria-label="กำลังโหลดข้อมูล" className="divide-y divide-[#F1E9D6]">
      <div className="flex gap-6 bg-[#FBF8F0] px-4 py-3.5">
        {Array.from({ length: columns }, (_, c) => (
          <Skeleton key={c} className="h-3.5 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-6 px-4 py-4">
          {Array.from({ length: columns }, (_, c) => (
            <div key={c} className="flex-1 space-y-2">
              <Skeleton className={`h-4 ${c % 2 ? "w-3/4" : "w-full"}`} />
              {c === 1 && <Skeleton className="h-3 w-1/2" />}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#EFC3BC] bg-[#FBEAE7] px-4 py-3 text-[15px] text-[#8A1F15]" role="alert">
      <AlertCircle className="h-5 w-5 shrink-0" aria-hidden />
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="rounded-md border border-[#D9A199] bg-white px-3 py-1 text-sm hover:bg-[#FCEFEC]">
          ลองใหม่
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="px-4 py-14 text-center">
      <p className="font-kanit text-lg text-[#0F172A]/75">{title}</p>
      {hint && <p className="mt-1 text-[15px] text-[#0F172A]/50">{hint}</p>}
    </div>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-[#0F172A]/80">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[13px] text-[#0F172A]/50">{hint}</span>}
      {error && (
        <span data-field-error className="mt-1 block text-[13px] text-[#A3271B]">
          {error}
        </span>
      )}
    </label>
  );
}

/** One "label : value" line in a detail panel */
export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-3 py-2 text-[15px] sm:grid-cols-[140px_1fr]">
      <dt className="text-[#0F172A]/55">{label}</dt>
      <dd className="min-w-0 break-words text-[#0F172A]">{children}</dd>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="mb-5 flex flex-wrap gap-1 border-b border-[#D4AF37]/25">
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 font-kanit text-[16px] transition ${
              active ? "border-[#D4AF37] text-[#0F172A]" : "border-transparent text-[#0F172A]/50 hover:text-[#0F172A]"
            }`}
          >
            {t.label}
            {typeof t.count === "number" && t.count > 0 && (
              <span className="rounded-full bg-[#0F172A] px-2 text-[12px] font-semibold leading-5 text-white">{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Slide-over panel for a record's detail or an edit form. Esc or the backdrop closes it. */
export function Drawer({ title, subtitle, onClose, children, footer }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="ปิด" className="admin-fade absolute inset-0 cursor-default bg-[#0F172A]/40 backdrop-blur-[2px]" onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-label={title} className="admin-slide relative flex h-full w-full max-w-[640px] flex-col bg-[#FDFCFA] shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-[#D4AF37]/25 px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <h2 className="font-kanit text-xl font-semibold text-[#0F172A]">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-sm text-[#0F172A]/55">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="ปิดหน้าต่าง" className="rounded-lg p-2 text-[#0F172A]/60 hover:bg-[#F6F1E4] hover:text-[#0F172A]">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">{children}</div>
        {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-[#D4AF37]/25 bg-white px-5 py-3 sm:px-7">{footer}</footer>}
      </section>
    </div>
  );
}

/** Confirmation modal — required before anything is deleted */
export function ConfirmDialog({
  title,
  children,
  confirmLabel = "ยืนยันลบ",
  busy = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    // capture: handle Esc here before the drawer underneath closes too
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      if (!busy) onCancel();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [busy, onCancel]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center px-4">
      <button type="button" aria-label="ยกเลิก" className="admin-fade absolute inset-0 cursor-default bg-[#0F172A]/55" onClick={() => !busy && onCancel()} />
      <section role="alertdialog" aria-modal="true" aria-label={title} className="admin-pop relative w-full max-w-[420px] rounded-2xl border border-[#D4AF37]/25 bg-white p-6 shadow-2xl">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FBEAE7] text-[#A3271B]">
          <AlertTriangle className="h-5 w-5" aria-hidden />
        </span>
        <h2 className="mt-4 font-kanit text-lg font-semibold text-[#0F172A]">{title}</h2>
        <div className="mt-1 text-[15px] leading-relaxed text-[#0F172A]/65">{children}</div>
        <div className="mt-6 flex justify-end gap-2">
          <button ref={cancelRef} type="button" className={btnGhost} onClick={onCancel} disabled={busy}>
            ยกเลิก
          </button>
          <button type="button" className={btnDangerSolid} onClick={onConfirm} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}

/* ---------------- Toast notifications ---------------- */

interface Toast {
  id: number;
  ok: boolean;
  text: string;
}

const ToastContext = createContext<(ok: boolean, text: string) => void>(() => {});

/** `const toast = useToast(); toast(true, "บันทึกแล้ว")` */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const push = useCallback(
    (ok: boolean, text: string) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-3), { id, ok, text }]);
      window.setTimeout(() => dismiss(id), ok ? 3500 : 6500);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-6 sm:items-end" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.ok ? "status" : "alert"}
            className={`admin-pop pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-white px-4 py-3 text-[15px] shadow-lg ${
              t.ok ? "border-[#B9DCC5] text-[#1F6B3A]" : "border-[#EFC3BC] text-[#8A1F15]"
            }`}
          >
            {t.ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> : <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />}
            <span className="flex-1">{t.text}</span>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="ปิดการแจ้งเตือน" className="rounded p-0.5 text-[#0F172A]/40 hover:text-[#0F172A]">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const tableCls = {
  wrap: "relative overflow-x-auto",
  table: "w-full min-w-[680px] border-collapse text-left text-[15px]",
  th: "border-b border-[#D4AF37]/25 bg-[#FBF8F0] px-4 py-3 font-kanit text-sm font-semibold text-[#0F172A]/65 whitespace-nowrap",
  td: "border-b border-[#F1E9D6] px-4 py-3 align-top text-[#0F172A]",
  row: "cursor-pointer transition hover:bg-[#FCF9F0] focus-visible:bg-[#FCF9F0] focus-visible:outline-none",
};

/**
 * Runs `loader` on mount and whenever it changes; `reload()` runs it again.
 * Pass a stable function (useCallback). `setData` patches the list after a save
 * without another round trip.
 */
export function useLoad<T>(loader: () => Promise<T>) {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    loader().then(
      (data) => alive && setState({ data, error: null, loading: false }),
      (e) => alive && setState({ data: null, error: errorText(e), loading: false }),
    );
    return () => {
      alive = false;
    };
  }, [loader, tick]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    setTick((t) => t + 1);
  }, []);
  const setData = useCallback((update: (data: T) => T) => {
    setState((s) => (s.data === null ? s : { ...s, data: update(s.data) }));
  }, []);

  return { ...state, reload, setData };
}

/* ---------------- Form errors ---------------- */

/**
 * Toast text for a form that failed its checks: names every field and repeats
 * the first message, so the cause is readable even when the field is far down
 * the form (or not on screen at all).
 */
export function errorSummary(errors: Record<string, string>, labels: Record<string, string> = {}): string {
  const keys = Object.keys(errors);
  if (keys.length === 0) return "ข้อมูลไม่ถูกต้อง";
  const name = (k: string) => labels[k] ?? k;
  return `กรุณาแก้ไขช่อง: ${keys.map(name).join(", ")} — ${name(keys[0])}: ${errors[keys[0]]}`;
}

/** Scroll to the first red message inside the form and put the cursor in its field */
export function revealFirstError(formId: string) {
  requestAnimationFrame(() => {
    const mark = document.querySelector(`#${formId} [data-field-error]`);
    if (!mark) return;
    const box = mark.closest("label") ?? mark.parentElement ?? mark;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    box.querySelector<HTMLElement>("input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])")?.focus({ preventScroll: true });
  });
}
