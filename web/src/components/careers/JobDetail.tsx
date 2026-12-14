"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Banknote,
  Briefcase,
  CalendarDays,
  Check,
  Clock,
  ExternalLink,
  GraduationCap,
  MapPin,
  Send,
  Star,
  type LucideIcon,
} from "lucide-react";
import { useT } from "@/i18n";
import { BENEFITS, type JobPosition } from "@/data/careers-data";
import { mapEmbedUrl, mapLinkUrl } from "@/data/locations-data";
import { positionHref, useCareersContent, useJobPositions } from "@/lib/careers";
import { ghostButton, goldButton, primaryButton } from "@/components/contact/shared";
import ApplyDrawer from "./ApplyDrawer";
import { MaskLine, UrgentBadge } from "./type";

const EASE = [0.16, 1, 0.3, 1] as const;
const card = "rounded-2xl sm:rounded-3xl border border-[#C8A96A]/45";

function Block({ title, children, delay = 0 }: { title: string; children: React.ReactNode; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: reduce ? 0.2 : 0.65, delay: reduce ? 0 : delay, ease: EASE }}
      className={`bg-white px-5 py-6 sm:px-8 sm:py-8 ${card}`}
    >
      <h2 className="flex items-center gap-3 font-kanit text-2xl font-semibold text-[#17295e] sm:text-3xl">
        <span aria-hidden className="h-px w-8 shrink-0 bg-[#C8A96A]" />
        <MaskLine delay={0.1}>{title}</MaskLine>
      </h2>
      <div className="mt-5">{children}</div>
    </motion.section>
  );
}

function Bullets({ items }: { items: string[] }) {
  const { t } = useT();
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex gap-3 font-sarabun text-base leading-relaxed text-[#17295e]/85 lg:text-lg">
          <span aria-hidden className="mt-[0.7em] h-1.5 w-1.5 shrink-0 rounded-full bg-[#A28757]" />
          <span className="min-w-0">{t(item)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * /careers/[slug] — hero, then two columns: responsibilities, qualifications,
 * benefits and the workplace map on the left; a sticky summary card with the
 * apply button on the right. `initial` is the build-time copy of the position;
 * the live row from Supabase replaces it when it loads.
 */
export default function JobDetail({ slug, initial }: { slug: string; initial?: JobPosition }) {
  const { t, date } = useT();
  const c = useCareersContent();
  const reduce = useReducedMotion();
  const { positions, live } = useJobPositions();
  const [applying, setApplying] = useState(false);
  /** The drawer (a portal to <body>) is mounted on the first click, never during prerender */
  const [drawerMounted, setDrawerMounted] = useState(false);
  const openApply = () => {
    setDrawerMounted(true);
    setApplying(true);
  };

  const job = positions.find((p) => p.slug === slug) ?? initial;
  /** The live list loaded and this position is no longer in it */
  const closed = live && !positions.some((p) => p.slug === slug);
  const others = positions.filter((p) => p.slug !== slug).slice(0, 3);

  if (!job) {
    return (
      <div className="mx-auto w-full max-w-[1680px] px-3 sm:px-5 lg:px-6">
        <div className={`bg-white px-6 py-16 text-center ${card}`}>
          <h1 className="font-kanit text-2xl text-[#17295e]">{live ? t("ไม่พบตำแหน่งงานนี้") : t("กำลังโหลดตำแหน่งงาน...")}</h1>
          {live && <p className="mt-2 font-sarabun text-[15px] text-[#17295e]/70">{t("ตำแหน่งนี้อาจปิดรับสมัครแล้ว")}</p>}
          <Link href="/careers/#positions" className={`${ghostButton} mt-6`}>
            <ArrowLeft aria-hidden className="h-4 w-4" />
            {t("ดูตำแหน่งทั้งหมด")}
          </Link>
        </div>
      </div>
    );
  }

  const facts: { icon: LucideIcon; label: string; value: string | null }[] = [
    { icon: Banknote, label: "เงินเดือน", value: job.salary },
    { icon: MapPin, label: "สถานที่ปฏิบัติงาน", value: job.location },
    { icon: Clock, label: "วัน - เวลาทำงาน", value: job.workHours ?? "สอบถามฝ่ายทรัพยากรบุคคล" },
    { icon: Briefcase, label: "ประเภทงาน", value: job.employmentType },
    { icon: Star, label: "ประสบการณ์", value: job.experience },
    { icon: GraduationCap, label: "วุฒิการศึกษา", value: job.education },
  ];

  const applyButton = (className: string) => (
    <button type="button" disabled={closed} onClick={openApply} className={className}>
      <Send aria-hidden className="h-4 w-4" />
      {closed ? t("ปิดรับสมัครแล้ว") : t("สมัครตำแหน่งนี้")}
    </button>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-3 px-3 pb-24 sm:gap-5 sm:px-5 lg:px-6 lg:pb-0">
      {/* Header */}
      <section aria-labelledby="job-title" className="relative overflow-hidden rounded-2xl bg-[#17295e] px-5 py-8 text-white sm:rounded-3xl sm:px-9 sm:py-11 lg:px-14 lg:py-14">
        <span aria-hidden className="pointer-events-none absolute -right-6 -top-24 font-garamond text-[24rem] leading-none text-white/[0.05]">
          S
        </span>
        <motion.div
          className="relative"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0.2 : 0.8, ease: EASE }}
        >
          <Link
            href="/careers/#positions"
            className="inline-flex items-center gap-2 font-kanit text-base text-white/75 transition-colors hover:text-[#E2CB9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2CB9A]"
          >
            <ArrowLeft aria-hidden className="h-4 w-4" />
            {t("ตำแหน่งงานทั้งหมด")}
          </Link>
          <div className="mt-6">
            <p className="flex items-center gap-3 font-sarabun text-base text-[#E2CB9A] lg:text-lg">
              <span aria-hidden className="h-px w-8 shrink-0 bg-[#C8A96A]" />
              {t(job.companyName)}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
            <h1 id="job-title" className="min-w-0 font-kanit text-3xl font-semibold leading-[1.15] sm:text-4xl lg:text-5xl">
              <MaskLine delay={0.15} onMount>
                {t(job.title)}
              </MaskLine>
            </h1>
            {job.urgent && <UrgentBadge size="lg" />}
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-sarabun text-base text-white/80 lg:text-lg">
            {job.location && (
              <li className="flex items-center gap-2">
                <MapPin aria-hidden className="h-4 w-4 text-[#E2CB9A]" />
                {t(job.location)}
              </li>
            )}
            {job.employmentType && (
              <li className="flex items-center gap-2">
                <Briefcase aria-hidden className="h-4 w-4 text-[#E2CB9A]" />
                {t(job.employmentType)}
              </li>
            )}
            {job.postedAt && (
              <li className="flex items-center gap-2">
                <CalendarDays aria-hidden className="h-4 w-4 text-[#E2CB9A]" />
                {t("ประกาศเมื่อ")} <time dateTime={job.postedAt}>{date(job.postedAt)}</time>
              </li>
            )}
          </ul>
        </motion.div>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_23rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
        {/* Left column */}
        <div className="flex min-w-0 flex-col gap-3 sm:gap-5">
          {job.responsibilities.length > 0 && (
            <Block title={t("หน้าที่ความรับผิดชอบ")}>
              <Bullets items={job.responsibilities} />
            </Block>
          )}
          {job.qualifications.length > 0 && (
            <Block title={t("คุณสมบัติผู้สมัคร")}>
              <Bullets items={job.qualifications} />
            </Block>
          )}
          {job.about && (
            <Block title={t("เกี่ยวกับบริษัท")}>
              <p className="font-sarabun text-base leading-relaxed text-[#17295e]/85 lg:text-lg">{t(job.about)}</p>
            </Block>
          )}
          <Block title={t("สวัสดิการ")}>
            <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {BENEFITS.map((b) => (
                <li key={b.label} className="flex items-start gap-2.5 font-sarabun text-base text-[#17295e]/85">
                  <Check aria-hidden className="mt-1 h-4 w-4 shrink-0 text-[#7D6532]" />
                  {t(b.label)}
                </li>
              ))}
            </ul>
            <p className="leading-relaxed mt-4 font-sarabun text-sm text-[#17295e]/70">* {c("benefits.note", t)}</p>
          </Block>
          {job.mapQuery && (
            <Block title={t("ที่ตั้งบริษัท")}>
              <p className="font-sarabun text-base text-[#17295e]/85">{t(job.location ?? "")}</p>
              <div className="relative mt-4 h-72 overflow-hidden rounded-2xl border border-[#17295e]/10 bg-[#E9EEF0] sm:h-96">
                <iframe
                  title={`${t("แผนที่")} — ${t(job.location ?? job.companyName)}`}
                  src={mapEmbedUrl(job.mapQuery)}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="absolute inset-0 h-full w-full border-0"
                />
              </div>
              <a
                href={mapLinkUrl(job.mapQuery)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-2 font-kanit text-base text-[#17295e] underline underline-offset-4"
              >
                {t("เปิดใน Google Maps")}
                <ExternalLink aria-hidden className="h-4 w-4" />
              </a>
            </Block>
          )}
        </div>

        {/* Right column: sticky summary */}
        <aside aria-label={t("สรุปตำแหน่งงาน")} className="flex flex-col gap-3 sm:gap-5 lg:sticky lg:top-28">
          <div className={`bg-white p-5 sm:p-7 ${card}`}>
            <dl className="divide-y divide-[#17295e]/10">
              {facts
                .filter((f): f is { icon: LucideIcon; label: string; value: string } => Boolean(f.value))
                .map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex gap-4 py-3.5 first:pt-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F1E9D6] text-[#8A6F3A]">
                      <Icon aria-hidden className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <dt className="leading-relaxed font-sarabun text-[15px] text-[#17295e]/70">{t(label)}</dt>
                      <dd className="mt-0.5 font-kanit text-base font-semibold leading-snug text-[#17295e]">{t(value)}</dd>
                    </div>
                  </div>
                ))}
            </dl>

            {applyButton(`${primaryButton} mt-5 w-full`)}

            {job.eserviceUrl && (
              <a
                href={job.eserviceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="leading-relaxed mt-4 flex items-center justify-center gap-2 font-sarabun text-[15px] text-[#17295e]/70 underline-offset-4 hover:text-[#17295e] hover:underline"
              >
                {t("ดูประกาศต้นฉบับบน E-Service")}
                <ExternalLink aria-hidden className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {others.length > 0 && (
            <div className={`bg-[#FBF8F1] p-5 sm:p-7 ${card}`}>
              <h2 className="font-kanit text-xl font-semibold text-[#17295e]">{t("ตำแหน่งอื่นที่น่าสนใจ")}</h2>
              <ul className="mt-3 divide-y divide-[#17295e]/10">
                {others.map((o) => (
                  <li key={o.slug}>
                    <Link href={positionHref(o.slug)} className="group block py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]">
                      <span className="block font-kanit text-base leading-snug text-[#17295e] group-hover:underline group-hover:underline-offset-4">
                        {t(o.title)}
                      </span>
                      <span className="leading-relaxed mt-0.5 block font-sarabun text-[15px] text-[#17295e]/70">{t(o.companyName)}</span>
                      {o.urgent && (
                        <span className="mt-1.5 inline-block">
                          <UrgentBadge />
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {/* Phone: apply bar pinned to the bottom edge */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#C8A96A]/40 bg-white px-4 py-3 lg:hidden">
        {applyButton(`${goldButton} w-full`)}
      </div>

      {drawerMounted && <ApplyDrawer job={job} open={applying} onClose={() => setApplying(false)} />}
    </div>
  );
}
