"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Clock, Download, FileText, Globe } from "lucide-react";
import { csgEase } from "@/components/ui/MotionWrapper";
import { downloadCategories, downloadsContactHref, type DownloadItem } from "@/data/downloads-data";
import { useT } from "@/i18n";
import { WRAP } from "@/components/about/layout";

/* /downloads — Company Profile, annual reports and governance documents,
   in the About CI (cream / champagne / navy). Motion: transform + opacity. */

function ItemCard({ item, index }: { item: DownloadItem; index: number }) {
  const reduce = useReducedMotion();
  const { t, tf, lang } = useT();
  const title = item.yearBE ? tf(item.title, { y: lang === "th" ? item.yearBE : item.yearBE - 543 }) : t(item.title);
  const ready = !!item.href;
  const Icon = item.kind === "web" ? Globe : FileText;

  const body = (
    <>
      <div className="flex items-start justify-between gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-[#C8A96A]/35 bg-[#FAF8F3] text-[#111e46] transition-transform duration-300 group-hover:scale-110 motion-reduce:transition-none">
          <Icon className="h-5 w-5" />
        </span>
        <span
          className={`rounded-full px-3 py-1 font-kanit text-[11px] ${
            ready ? "bg-[#111e46] text-[#C8A96A]" : "bg-[#111e46]/[0.06] text-[#111e46]/55"
          }`}
        >
          {ready ? (item.kind === "pdf" ? "PDF" : t("เอกสารออนไลน์")) : t("เร็วๆ นี้")}
        </span>
      </div>
      <h3 className="mt-6 font-kanit text-lg sm:text-xl font-semibold leading-snug text-[#111e46]">{title}</h3>
      <p className="mt-2 font-sarabun text-sm leading-relaxed text-[#111e46]/65">{t(item.desc)}</p>
      <div className="mt-auto pt-6">
        <span
          className={`inline-flex items-center gap-2 font-kanit text-sm ${
            ready ? "text-[#111e46] group-hover:text-[#9A7B3E]" : "text-[#111e46]/40"
          } transition-colors`}
        >
          {ready ? (
            <>
              {item.kind === "pdf" ? <Download className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
              {t("เปิดเอกสาร")}
            </>
          ) : (
            <>
              <Clock className="h-4 w-4" />
              {t("เร็วๆ นี้")}
            </>
          )}
        </span>
      </div>
    </>
  );

  const cls =
    "group relative flex h-full flex-col rounded-3xl border bg-white p-6 sm:p-7 transition-colors duration-300";

  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, delay: reduce ? 0 : index * 0.06, ease: csgEase }}
    >
      {ready ? (
        <a
          href={item.href!}
          target="_blank"
          rel="noopener noreferrer"
          className={`${cls} border-[#C8A96A]/35 hover:border-[#111e46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]`}
        >
          {body}
        </a>
      ) : (
        <div className={`${cls} border-dashed border-[#C8A96A]/45`} aria-disabled="true">
          {body}
        </div>
      )}
    </motion.li>
  );
}

export default function DownloadsContent() {
  const reduce = useReducedMotion();
  const { t, tf } = useT();

  return (
    <div className="flex flex-col gap-2 p-2 sm:gap-3 sm:p-3">
      {/* Header card */}
      <section className="relative overflow-hidden rounded-[1.75rem] bg-[#111e46] text-white">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full border border-[#C8A96A]/20" />
        <div aria-hidden className="pointer-events-none absolute -right-8 -top-8 h-[260px] w-[260px] rounded-full border border-[#C8A96A]/15" />
        <div className={`${WRAP} py-16 sm:py-20 lg:py-24`}>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: csgEase }}
            className="max-w-3xl"
          >
            <p className="inline-flex items-center gap-3 font-playfair text-sm tracking-[0.25em] text-[#C8A96A]">
              <span aria-hidden className="h-px w-8 bg-[#C8A96A]" />
              DOWNLOADS
            </p>
            <h1 className="mt-4 font-kanit text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight">{t("ศูนย์ดาวน์โหลด")}</h1>
            <p className="mt-2 font-kanit text-lg sm:text-xl text-[#C8A96A]">{t("เอกสารเผยแพร่ของกลุ่มบริษัทเจริญสิน")}</p>
            <p className="mt-5 max-w-2xl font-sarabun text-base sm:text-lg leading-relaxed text-white/75">
              {t("รวมเอกสารเผยแพร่ของกลุ่มบริษัทเจริญสิน ทั้งข้อมูลองค์กร รายงานประจำปี และนโยบายสำคัญ ในที่เดียว")}
            </p>
          </motion.div>
          <nav className="mt-10 flex flex-wrap gap-2">
            {downloadCategories.map((c) => (
              <a
                key={c.id}
                href={`#${c.id}`}
                className="rounded-full border border-white/20 px-4 py-2 font-kanit text-sm text-white/85 transition-colors hover:border-[#C8A96A] hover:text-[#C8A96A]"
              >
                <span className="mr-2 font-playfair text-[#C8A96A]">{c.number}</span>
                {t(c.title)}
              </a>
            ))}
          </nav>
        </div>
      </section>

      {/* Categories */}
      <section className="rounded-[1.75rem] border border-[#a28757]/20 bg-[#FAF8F3]">
        <div className={`${WRAP} space-y-16 py-14 sm:py-20`}>
          {downloadCategories.map((c) => (
            <div key={c.id} id={c.id} className="scroll-mt-28">
              <div className="mb-7 flex items-end justify-between gap-4 border-b border-[#C8A96A]/30 pb-4">
                <h2 className="flex items-baseline gap-4 font-kanit text-2xl sm:text-3xl font-semibold text-[#111e46]">
                  <span className="font-playfair text-xl sm:text-2xl text-[#C8A96A]">{c.number}</span>
                  {t(c.title)}
                </h2>
                <span className="shrink-0 font-kanit text-sm text-[#111e46]/45">{tf("{n} รายการ", { n: c.items.length })}</span>
              </div>
              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {c.items.map((item, i) => (
                  <ItemCard key={item.id} item={item} index={i} />
                ))}
              </ul>
            </div>
          ))}

          {/* Contact */}
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-[#C8A96A]/40 bg-white p-7 sm:flex-row sm:items-center sm:p-9">
            <div>
              <h2 className="font-kanit text-xl sm:text-2xl font-semibold text-[#111e46]">{t("ต้องการเอกสารเพิ่มเติม?")}</h2>
              <p className="mt-1.5 font-sarabun text-sm sm:text-base text-[#111e46]/65">
                {t("ติดต่อฝ่ายสื่อสารองค์กรของกลุ่มบริษัทเจริญสิน เพื่อขอรับเอกสารที่ไม่มีในหน้านี้")}
              </p>
            </div>
            <a
              href={downloadsContactHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#111e46] px-6 py-3 font-kanit text-sm text-[#C8A96A] transition-colors hover:bg-[#C8A96A] hover:text-[#111e46]"
            >
              {t("ติดต่อเรา")}
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
