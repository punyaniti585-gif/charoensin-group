"use client";

import type { ReactNode } from "react";
import { CalendarDays } from "lucide-react";
import { formatDate } from "@/lib/eservice/types";

export const CARD = "rounded-[18px] bg-white p-5 shadow-[0_1px_2px_rgba(23,41,94,0.06),0_8px_24px_-16px_rgba(23,41,94,0.18)] sm:p-[22px]";

/** A date input that reads in the Buddhist year like the rest of E-Service.
    The native input lies on top, invisible, and still does the picking and typing. */
export function DateField({ id, label, value, onChange, min, max, disabled, invalid }: { id: string; label: string; value: string; onChange: (value: string) => void; min?: string; max?: string; disabled?: boolean; invalid?: boolean }) {
  return (
    <div className="relative">
      <input
        id={id}
        type="date"
        aria-label={label}
        aria-invalid={invalid || undefined}
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker();
          } catch {
            /* older browsers: typing still works */
          }
        }}
        className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      />
      <div
        aria-hidden
        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[15px] peer-focus:ring-2 peer-focus:ring-[#2B4AA8]/30 peer-disabled:bg-[#F1F3F8] peer-disabled:text-[#172033]/55 ${invalid ? "border-[#D64545]" : "border-[#D5DBEA]"} ${value ? "" : "text-[#172033]/45"}`}
      >
        <span className="whitespace-nowrap">{value ? formatDate(value) : label}</span>
        <CalendarDays className="h-4 w-4 shrink-0 text-[#17295E]/60" />
      </div>
    </div>
  );
}

/** The "บริการ" pages follow their design: purple pill buttons, pill inputs */
export const BTN_ACCENT = "inline-flex items-center justify-center gap-2 rounded-full bg-[#6258AE] px-5 py-2 font-kanit text-white shadow-[0_6px_14px_-8px_rgba(98,88,174,0.9)] hover:bg-[#514898] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A96A] disabled:cursor-not-allowed disabled:opacity-45";
export const BTN_OUTLINE = "inline-flex items-center justify-center gap-2 rounded-full border border-[#8D85C9] bg-white px-5 py-2 font-kanit text-[#4C4396] hover:bg-[#F1EFFB] focus-visible:outline-2 focus-visible:outline-[#C8A96A] disabled:opacity-45";
export const PILL = "w-full rounded-full border border-[#D5DBEA] bg-white px-4 py-2 text-[15px] outline-none focus:ring-2 focus:ring-[#6258AE]/35 disabled:bg-[#F1F3F8]";

/** A labelled control of the booking forms */
export function Field({ id, label, required, error, children }: { id: string; label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-[15px]">
        {label}
        {required && <span className="text-[#C73333]"> *</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-[13px] text-[#A3271B]" role="alert">{error}</p>}
    </div>
  );
}
