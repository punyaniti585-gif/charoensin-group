"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Banknote, Briefcase, CalendarDays, GraduationCap, MapPin, Star } from "lucide-react";
import { useT } from "@/i18n";
import type { JobPosition } from "@/data/careers-data";
import { positionHref } from "@/lib/careers";
import { UrgentBadge } from "./type";

/** One open position on /careers: title, company, facts, "ดูรายละเอียด" */
export default function JobCard({ job, index }: { job: JobPosition; index: number }) {
  const { t, date } = useT();
  const reduce = useReducedMotion();

  const facts = [
    { icon: Briefcase, text: job.employmentType },
    { icon: Star, text: job.experience },
    { icon: MapPin, text: job.location },
    { icon: GraduationCap, text: job.education },
    { icon: Banknote, text: job.salary },
    { icon: CalendarDays, text: job.postedAt ? date(job.postedAt) : null },
  ].filter((f): f is { icon: typeof Briefcase; text: string } => Boolean(f.text));

  return (
    <motion.li
      layout={!reduce}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
      transition={{ duration: 0.5, delay: reduce ? 0 : Math.min(index, 5) * 0.06, ease: [0.16, 1, 0.3, 1] }}
      className="list-none"
    >
      <Link
        href={positionHref(job.slug)}
        className={`group block rounded-2xl border bg-white p-5 transition-[transform,border-color] ${
          job.urgent
            ? "border-[#F5D99A] border-l-4 border-l-[#F59E0B] bg-gradient-to-r from-[#FFF9EE] to-white shadow-[0_10px_30px_-18px_rgba(200,150,58,0.55)] hover:border-[#EBB65A] hover:border-l-[#F59E0B]"
            : "border-[#C8A96A]/40 hover:border-[#C8A96A]"
        } duration-300 will-change-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-7`}
      >
        <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h3 className="min-w-0 font-kanit text-xl font-semibold leading-snug text-[#111e46] lg:text-2xl">{t(job.title)}</h3>
              {job.urgent && <UrgentBadge />}
            </div>
            <p className="mt-1 font-sarabun text-base text-[#8A6F3A]">{t(job.companyName)}</p>

            <ul className="mt-4 grid gap-x-8 gap-y-2.5 font-sarabun text-base text-[#111e46]/75 sm:grid-cols-2">
              {facts.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-2.5">
                  <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-[#A28757]" />
                  <span className="min-w-0">{t(text)}</span>
                </li>
              ))}
            </ul>
          </div>

          <span className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-[#C8A96A] px-5 py-2.5 font-kanit text-base text-[#111e46] transition-colors duration-300 group-hover:bg-[#111e46] group-hover:text-white">
            {t("ดูรายละเอียด")}
            <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" />
          </span>
        </div>
      </Link>
    </motion.li>
  );
}
