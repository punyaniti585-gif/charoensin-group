"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { errorText } from "@/lib/admin/supabase";
import type { Tone } from "@/lib/admin/types";

/* Shared pieces of the back office UI — warm cream, champagne gold (#D4AF37), navy text. */

export const inputCls =
  "w-full rounded-lg border border-[#E3D6B8] bg-white px-3 py-2 text-[15px] text-[#111e46] outline-none transition placeholder:text-[#111e46]/35 focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 disabled:bg-[#F6F1E4] disabled:text-[#111e46]/55";

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2 text-[15px] font-semibold text-[#111e46] shadow-sm transition hover:bg-[#C9A22C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111e46] disabled:cursor-not-allowed disabled:opacity-55";

export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-[#E3D6B8] bg-white px-4 py-2 text-[15px] text-[#111e46] transition hover:border-[#D4AF37] hover:bg-[#FBF5E3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:cursor-not-allowed disabled:opacity-55";

export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-[#E7B9B2] bg-white px-4 py-2 text-[15px] text-[#A3271B] transition hover:bg-[#FCEFEC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A3271B] disabled:cursor-not-allowed disabled:opacity-55";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-kanit text-2xl font-semibold text-[#111e46] sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[15px] text-[#111e46]/65">{description}</p>}
        <span className="mt-3 block h-[3px] w-14 rounded-full bg-[#D4AF37]" aria-hidden />
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-[#EADFC6] bg-white shadow-[0_1px_2px_rgba(17,30,70,0.04)] ${className}`}>{children}</div>;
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
    <div className="flex items-center justify-center gap-2 px-4 py-12 text-[15px] text-[#111e46]/60" role="status">
      <Loader2 className="h-5 w-5 animate-spin text-[#D4AF37]" aria-hidden />
      {label}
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
      <p className="font-kanit text-lg text-[#111e46]/75">{title}</p>
      {hint && <p className="mt-1 text-[15px] text-[#111e46]/50">{hint}</p>}
    </div>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-[#111e46]/80">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[13px] text-[#111e46]/50">{hint}</span>}
      {error && <span className="mt-1 block text-[13px] text-[#A3271B]">{error}</span>}
    </label>
  );
}

/** One "label : value" line in a detail panel */
export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-3 py-2 text-[15px] sm:grid-cols-[140px_1fr]">
      <dt className="text-[#111e46]/55">{label}</dt>
      <dd className="min-w-0 break-words text-[#111e46]">{children}</dd>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="mb-5 flex gap-1 border-b border-[#EADFC6]">
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(t.value)}
            className={`-mb-px flex items-center gap-2 border-b-[3px] px-4 py-2.5 font-kanit text-[16px] transition ${
              active ? "border-[#D4AF37] text-[#111e46]" : "border-transparent text-[#111e46]/55 hover:text-[#111e46]"
            }`}
          >
            {t.label}
            {typeof t.count === "number" && t.count > 0 && (
              <span className="rounded-full bg-[#D4AF37] px-2 text-[12px] font-semibold leading-5 text-[#111e46]">{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Right-hand panel for a record's detail or an edit form. Esc or the backdrop closes it. */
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
      <button type="button" aria-label="ปิด" className="absolute inset-0 cursor-default bg-[#111e46]/35 backdrop-blur-[1px]" onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-label={title} className="relative flex h-full w-full max-w-[640px] flex-col bg-[#FFFDF8] shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-[#EADFC6] px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <h2 className="font-kanit text-xl font-semibold text-[#111e46]">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-sm text-[#111e46]/55">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="ปิดหน้าต่าง" className="rounded-lg p-2 text-[#111e46]/60 hover:bg-[#F6EFDC] hover:text-[#111e46]">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">{children}</div>
        {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EADFC6] bg-white px-5 py-3 sm:px-7">{footer}</footer>}
      </section>
    </div>
  );
}

export const tableCls = {
  wrap: "relative overflow-x-auto",
  table: "w-full min-w-[680px] border-collapse text-left text-[15px]",
  th: "border-b border-[#EADFC6] bg-[#FBF6E9] px-4 py-3 font-kanit text-sm font-semibold text-[#111e46]/70 whitespace-nowrap",
  td: "border-b border-[#F1E9D6] px-4 py-3 align-top text-[#111e46]",
  row: "cursor-pointer transition hover:bg-[#FDF8EA] focus-visible:bg-[#FDF8EA] focus-visible:outline-none",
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
