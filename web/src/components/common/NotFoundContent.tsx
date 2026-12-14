"use client";

import Link from "next/link";
import { ArrowRight, Building2, Home, Mail } from "lucide-react";
import { SITE_LINKS } from "@/data/site-links";
import { useT } from "@/i18n";

/* ==========================================================================
   404 — warm cream card with a champagne-gold edge, under the site Navbar and
   Footer (see app/not-found.tsx). Copy follows the chosen language.
   ========================================================================== */

const SHORTCUTS = [
  { label: "กลับหน้าแรก", href: "/", icon: Home, primary: true },
  { label: "ธุรกิจของเรา", href: SITE_LINKS.businesses, icon: Building2, primary: false },
  { label: "ติดต่อเรา", href: SITE_LINKS.contact, icon: Mail, primary: false },
];

export default function NotFoundContent() {
  const { t } = useT();

  return (
    <div className="flex flex-1 items-center justify-center px-3 py-10 sm:px-6 sm:py-16 lg:py-20">
      <section
        aria-labelledby="not-found-title"
        className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-[#D4AF37]/25 bg-[#FAF8F3] px-6 py-12 text-center shadow-[0_30px_70px_-45px_rgba(23,41,94,0.45)] sm:px-12 sm:py-16"
      >
        {/* Champagne rings — decoration only */}
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-[#D4AF37]/20" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-28 h-80 w-80 rounded-full border border-[#D4AF37]/15" />

        <p className="leading-relaxed relative font-inter text-sm uppercase tracking-[0.28em] text-[#7D6532]">{t("ไม่พบหน้า")}</p>

        <p
          aria-hidden
          className="relative mt-4 bg-gradient-to-b from-[#E2C27A] via-[#C8A96A] to-[#8F7440] bg-clip-text font-playfair text-[6.5rem] font-medium leading-none tracking-tight text-transparent sm:text-[9rem]"
        >
          404
        </p>

        <h1 id="not-found-title" className="relative mt-5 font-kanit text-2xl font-light leading-snug text-[#17295e] sm:text-3xl">
          {t("ไม่พบหน้าที่คุณต้องการ")}
        </h1>
        <p className="relative mx-auto mt-3 max-w-md font-sarabun text-base leading-relaxed text-[#14171F]/70">
          {t("หน้านี้อาจถูกย้าย เปลี่ยนชื่อ หรือไม่มีอยู่แล้ว เลือกทางลัดด้านล่างเพื่อไปต่อได้เลย")}
        </p>

        <nav aria-label={t("ทางลัดไปยังหน้าหลัก")} className="relative mt-9">
          <ul className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            {SHORTCUTS.map(({ label, href, icon: Icon, primary }) => (
              <li key={href}>
                <Link
                  href={href}
                  className={`group inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border px-6 py-3 font-kanit text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F3] sm:w-auto ${
                    primary
                      ? "border-[#17295e] bg-[#17295e] text-[#FAF8F3] hover:border-[#C8A96A] hover:bg-[#C8A96A] hover:text-[#17295e]"
                      : "border-[#D4AF37]/45 text-[#17295e] hover:border-[#C8A96A] hover:bg-[#C8A96A]/15"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden />
                  {t(label)}
                  <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>
    </div>
  );
}
