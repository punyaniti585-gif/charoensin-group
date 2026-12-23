"use client";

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
