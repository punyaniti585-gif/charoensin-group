"use client";

import Link from "next/link";
import { ArrowRight, SearchCheck } from "lucide-react";
import { useT } from "@/i18n";
import { trackHref } from "@/lib/track";
import { primaryButton } from "@/components/contact/shared";

/** Entry box to /track for the careers, contact and whistleblowing pages */
export function TrackLinkBox({ className = "" }: { className?: string }) {
  const { t } = useT();
  return (
    <Link
      href={trackHref()}
      className={`group flex items-center gap-3 rounded-2xl border border-[#C8A96A]/60 bg-[#FDFBF6] px-4 py-3.5 text-left transition-colors hover:border-[#C8A96A] hover:bg-[#FAF3E3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2 ${className}`}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#17295e] text-[#E2CB9A]">
        <SearchCheck aria-hidden className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-kanit text-[15px] font-medium leading-snug text-[#17295e]">{t("ตรวจสอบสถานะคำร้อง / ใบสมัครของคุณ")}</span>
        <span className="mt-0.5 block font-sarabun text-sm leading-relaxed text-[#17295e]/70">{t("ใช้เลขอ้างอิงที่ได้รับหลังส่งเรื่อง")}</span>
      </span>
      <ArrowRight aria-hidden className="h-5 w-5 shrink-0 text-[#7D6532] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </Link>
  );
}

/** "Track now" button for the success screens — opens /track with the number filled in */
export function TrackNowButton({ reference, className = "" }: { reference: string; className?: string }) {
  const { t } = useT();
  return (
    <Link href={trackHref(reference)} className={`${primaryButton} ${className}`}>
      <SearchCheck aria-hidden className="h-4 w-4" />
      {t("ติดตามสถานะทันที")}
    </Link>
  );
}
