"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion, AnimatePresence } from "framer-motion";
import { aboutV2Data, coreValuesData } from "@/data/about-data";
import { csgEase } from "@/components/ui/MotionWrapper";
import { useT } from "@/i18n";
import { useAboutContent } from "@/lib/about-content";
import {
  ShieldCheck,
  HeartHandshake,
  Mountain,
  Users2,
  FileText,
  ArrowRight,
  Scale,
  Handshake,
  Leaf,
  ZoomIn,
  X,
  type LucideIcon,
} from "lucide-react";
import { WRAP } from "./layout";

type PhilosophySet = "employees" | "partners";

const PARTNER_ICONS: Record<string, LucideIcon> = {
  scale: Scale,
  shield: ShieldCheck,
  handshake: Handshake,
  users: Users2,
  leaf: Leaf,
};
const EMPLOYEE_ICONS = [ShieldCheck, HeartHandshake, Mountain, Users2];

const TEAM_PHOTO = "/img/about/team-spirit.webp";

/** Header lines appear one after another, unhurried */
const headIn = { hidden: {}, show: { transition: { staggerChildren: 0.16 } } };

export default function CoreValues() {
  const shouldReduceMotion = useReducedMotion();
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [set, setSet] = useState<PhilosophySet>("partners");
  /** Employee card whose full text is open in the reading dialog */
  const [readIdx, setReadIdx] = useState<number | null>(null);
  const about = useAboutContent();
  const { copy } = about;
  const { t } = useT();

  // Lightbox: close on Escape + lock page scroll while open
  useEffect(() => {
    if (!isLightboxOpen && readIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsLightboxOpen(false);
        setReadIdx(null);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [isLightboxOpen, readIdx]);

  const { codeOfConduct } = coreValuesData;
  /** Employee tab: the team photo with the intro text; partner tab: the archive photo with its heritage text */
  const team = set === "employees";
  const oldPhoto = team ? TEAM_PHOTO : (about.images.valuesPhoto ?? coreValuesData.oldPhoto);
  const oldPhotoCaption = team ? t("ทีมงานกลุ่มเจริญสินร่วมใจกันในที่ทำงาน") : copy.values.photoCaption;

  /** The cards for the selected set, already translated */
  const cards =
    set === "employees"
      ? copy.values.items.map((v, i) => ({
          key: `e${i}`,
          Icon: EMPLOYEE_ICONS[i % EMPLOYEE_ICONS.length],
          title: v.title,
          sub: v.titleEn,
          text: v.description,
        }))
      : copy.conduct.principles.map((p, i) => ({
          key: `p${i}`,
          Icon: PARTNER_ICONS[aboutV2Data.conductPrinciples[i]?.icon] ?? ShieldCheck,
          title: p.title,
          sub: "",
          text: p.text,
        }));
  const setLabel = set === "employees" ? t("สำหรับพนักงาน") : t("สำหรับคู่ค้า");
  const subtitle =
    set === "employees"
      ? copy.values.subtitle
      : t("หลักการที่เรายึดถือในการทำงานร่วมกับคู่ค้า ลูกค้า และพันธมิตรทุกราย เพื่อความสัมพันธ์ที่โปร่งใส เป็นธรรม และเติบโตไปด้วยกัน");
  const tabs: { id: PhilosophySet; label: string }[] = [
    { id: "partners", label: t("ปรัชญาสำหรับคู่ค้า") },
    { id: "employees", label: t("ปรัชญาสำหรับพนักงาน") },
  ];
  const fade = shouldReduceMotion ? 0 : 20;
  const lineIn = {
    hidden: { opacity: 0, y: fade },
    show: { opacity: 1, y: 0, transition: { duration: 1, ease: csgEase } },
  };
  const compact = set === "employees";
  const reading = readIdx !== null ? cards[readIdx] : undefined;

  return (
    <>
    <section id="values" className="relative w-full pb-10 lg:pb-12 overflow-clip scroll-mt-24">
      <div className={WRAP}>
        {/* Philosophy block: header + photo + cards fit one desktop screen (under the 5rem bar) */}
        <div className="flex flex-col gap-3 pb-6 pt-8 lg:pb-4 lg:pt-5 lg:[@media(max-height:820px)]:pt-3">
        {/* Header: eyebrow → title → toggle → one-line subtitle */}
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: "some" }}
          variants={headIn}
          className="shrink-0 text-center max-w-4xl mx-auto"
        >
          <motion.p variants={lineIn} className="leading-relaxed flex items-center justify-center gap-3 font-kanit text-sm sm:text-sm font-medium tracking-[0.28em] text-[#7D6532]">
            <motion.span
              aria-hidden
              variants={{ hidden: { scaleX: shouldReduceMotion ? 1 : 0 }, show: { scaleX: 1, transition: { duration: 1.4, ease: csgEase } } }}
              className="h-px w-8 origin-left bg-[#C8A96A]"
            />
            {copy.values.kicker.toUpperCase()}
          </motion.p>
          <motion.h2 variants={lineIn} className="mt-1 text-3xl sm:text-4xl xl:text-[2.6rem] font-semibold font-kanit text-[#17295e] leading-snug tracking-tight">{copy.values.title}</motion.h2>
          <motion.div
            variants={lineIn}
            role="tablist"
            aria-label={t("เลือกกลุ่มปรัชญา")}
            className="relative mx-auto mt-3 inline-grid grid-cols-2 rounded-full border border-[#C8A96A]/40 bg-white p-1 shadow-[0_8px_24px_-16px_rgba(23,41,94,0.4)]"
          >
            {tabs.map((tab) => {
              const on = tab.id === set;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setSet(tab.id)}
                  className={`relative z-10 rounded-full px-4 sm:px-6 py-2.5 font-kanit text-sm sm:text-[15px] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] ${
                    on ? "text-white" : "text-[#5C564E] hover:text-[#17295e]"
                  }`}
                >
                  {on && (
                    <motion.span
                      layoutId="philosophy-pill"
                      className="absolute inset-0 -z-10 rounded-full bg-[#17295e]"
                      transition={shouldReduceMotion ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                  {tab.label}
                </button>
              );
            })}
          </motion.div>
          <motion.div variants={lineIn}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={set}
              initial={{ opacity: 0, y: fade / 2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -fade / 2 }}
              transition={{ duration: 0.3, ease: csgEase }}
              className="leading-relaxed mt-2 text-[15px] sm:text-base font-sarabun text-[#5C564E] max-w-4xl mx-auto lg:line-clamp-1 lg:[@media(max-height:820px)]:hidden whitespace-pre-line"
            >
              {subtitle}
            </motion.p>
          </AnimatePresence>
          </motion.div>
        </motion.div>

        {/* Historic photo (left) + philosophy cards (right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <motion.div
            initial={{ opacity: 0, x: shouldReduceMotion ? 0 : -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease: csgEase }}
            role="button"
            tabIndex={0}
            aria-label={`${t("ดูภาพขยาย")}: ${oldPhotoCaption}`}
            onClick={() => setIsLightboxOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setIsLightboxOpen(true);
              }
            }}
            className={`group ${team ? "lg:col-span-6" : "lg:col-span-5"} relative rounded-3xl overflow-hidden border border-[#C8A96A]/40 shadow-[0_24px_50px_-28px_rgba(23,41,94,0.45)] bg-[#17295e] ${team ? "pt-[66.7%] lg:pt-0" : "min-h-[300px]"} lg:self-stretch lg:min-h-[340px] flex flex-col justify-end cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F3]`}
          >
            <div className={team ? "absolute inset-x-0 top-0 aspect-[3/2] lg:inset-0 lg:aspect-auto" : "absolute inset-0"}>
              <Image
                src={oldPhoto}
                alt={oldPhotoCaption}
                fill
                sizes="(max-width: 1024px) 100vw, 640px"
                className={`object-cover ${team ? "object-[50%_12%]" : "object-center"} transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100`}
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F2147]/95 via-[#0F2147]/70 to-transparent" />
            <span
              aria-hidden="true"
              className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-black/45 border border-white/30 text-white flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
            >
              <ZoomIn className="w-4 h-4" />
            </span>
            <div className="relative p-6 xl:p-7 text-white z-10">
              {team ? (
                <p className="font-sarabun text-base sm:text-[17px] leading-relaxed text-white whitespace-pre-line">{copy.values.intro}</p>
              ) : (
                <>
                  <span className="text-sm uppercase font-inter tracking-[0.2em] text-[#E6C980] font-bold block mb-1">{t("มรดกทางประวัติศาสตร์")}</span>
                  <h3 className="text-xl sm:text-2xl font-semibold font-kanit text-white leading-snug">{t("พลังแห่งความผูกพันและวัฒนธรรมเจริญสิน")}</h3>
                  <p className="mt-2 text-sm sm:text-[15px] font-sarabun text-white/95 leading-relaxed">
                    {t("รากฐานความสำเร็จตลอดกว่า 9 ทศวรรษ เกิดจากหัวใจของบุคลากรทุกคนที่ยึดถือคุณธรรมร่วมกันเสมือนครอบครัว")}
                  </p>
                </>
              )}
            </div>
          </motion.div>

          <AnimatePresence mode="wait">
            <motion.div
              key={set}
              role="tabpanel"
              exit={{ opacity: 0, transition: { duration: 0.18 } }}
              className={`${team ? "lg:col-span-6" : "lg:col-span-7"} grid grid-cols-1 sm:grid-cols-2 gap-3 content-start`}
            >
              {cards.map(({ key, Icon, title, sub, text }, idx) => (
                <motion.div
                  key={key}
                  // each card waits until it is on screen
                  initial={{ opacity: 0, y: fade }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.8, delay: shouldReduceMotion ? 0 : idx * 0.09, ease: csgEase }}
                  className={`group min-h-0 p-4 lg:[@media(max-height:820px)]:p-3.5 rounded-3xl bg-white border border-[#C8A96A]/35 hover:border-[#C8A96A] transition-colors duration-300 flex flex-col justify-between ${
                    cards.length % 2 === 1 && idx === cards.length - 1 ? "sm:col-span-2" : ""
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3 lg:[@media(max-height:820px)]:mb-2 gap-3">
                      <div className="w-10 h-10 lg:[@media(max-height:820px)]:w-8 lg:[@media(max-height:820px)]:h-8 rounded-2xl bg-[#FAF8F3] border border-[#C8A96A]/30 flex items-center justify-center text-[#17295e] transition-transform duration-300 group-hover:scale-110">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="flex items-center gap-2">
                        <span className="font-playfair text-base font-semibold text-[#7D6532]">{String(idx + 1).padStart(2, "0")}</span>
                        <span className="rounded-full bg-[#17295e]/[0.06] px-3 py-1 font-kanit text-sm text-[#3F3A33]">{setLabel}</span>
                      </span>
                    </div>
                    <h4 className="text-lg sm:text-xl lg:[@media(max-height:820px)]:text-base font-semibold font-kanit text-[#17295e]">{title}</h4>
                    {sub && (
                      <span className="text-sm font-inter uppercase text-[#6B5428] font-semibold tracking-wider block mt-0.5">{sub}</span>
                    )}
                    <p className={`mt-2 text-[15px] font-sarabun text-slate-700 leading-relaxed whitespace-pre-line ${compact ? "line-clamp-3" : ""}`}>{text}</p>
                    {compact && (
                      <button
                        type="button"
                        onClick={() => setReadIdx(idx)}
                        aria-haspopup="dialog"
                        className="mt-2 inline-flex items-center gap-1 font-kanit text-sm font-medium text-[#6B5428] hover:text-[#17295e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] rounded"
                      >
                        {t("อ่านเพิ่ม")}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>

        </div>

        {/* Code of conduct */}
        <motion.div
          initial={{ opacity: 0, y: fade }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: csgEase }}
          className="relative rounded-3xl overflow-hidden border border-[#C8A96A]/40 bg-white"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="lg:col-span-5 relative h-56 sm:h-72 lg:h-full min-h-[240px]">
              <Image src={about.images.conduct ?? codeOfConduct.image} alt={copy.conduct.title} fill sizes="(max-width: 1024px) 100vw, 560px" className="object-cover object-center" />
              <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#17295e]/50 via-transparent to-transparent" />
            </div>
            <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF8F3] border border-[#C8A96A]/40 text-[#17295e] text-sm font-semibold tracking-wider font-kanit">
                <FileText className="w-3.5 h-3.5 text-[#C8A96A]" />
                <span>{copy.conduct.eyebrow}</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-semibold font-kanit text-[#17295e] leading-snug">{copy.conduct.title}</h3>
              <p className="text-[15px] md:text-base font-sarabun text-[#5C564E] leading-relaxed whitespace-pre-line">{copy.conduct.description}</p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  href={codeOfConduct.href}
                  className="group/cta inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#17295e] hover:bg-[#C8A96A] text-[#C8A96A] hover:text-[#17295e] font-kanit text-sm font-medium transition-colors duration-200"
                >
                  <span>{copy.conduct.linkText}</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/cta:translate-x-0.5" />
                </Link>
                <span className="leading-relaxed text-sm font-sarabun text-[#5C564E]">{t("(คู่มือธรรมาภิบาลและการกำกับดูแลกิจการ)")}</span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>

    <AnimatePresence>
      {reading && (
        <motion.div
          key="value-reader"
          role="dialog"
          aria-modal="true"
          aria-label={reading.title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: csgEase }}
          onClick={() => setReadIdx(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0F2147]/70 p-4 sm:p-8"
        >
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: csgEase }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl border border-[#C8A96A]/50 bg-white p-6 sm:p-8"
          >
            <button
              type="button"
              autoFocus
              onClick={() => setReadIdx(null)}
              aria-label={t("ปิด")}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-[#C8A96A]/40 text-[#17295e] hover:bg-[#FAF8F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
            >
              <X className="h-4 w-4" />
            </button>
            <span className="font-playfair text-base font-semibold text-[#7D6532]">{String((readIdx ?? 0) + 1).padStart(2, "0")}</span>
            <h4 className="mt-1 pr-10 font-kanit text-2xl font-semibold text-[#17295e]">{reading.title}</h4>
            {reading.sub && <span className="mt-0.5 block font-inter text-sm font-semibold uppercase tracking-wider text-[#6B5428]">{reading.sub}</span>}
            <p className="mt-4 font-sarabun text-base leading-relaxed text-slate-700 whitespace-pre-line">{reading.text}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>

    {/* ========================================================
        LIGHTBOX: Historic Heritage photograph (full size)
        Click backdrop / X / Escape to close
       ======================================================== */}
    <AnimatePresence>
      {isLightboxOpen && (
        <motion.div
          key="heritage-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={oldPhotoCaption}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.25, ease: csgEase }}
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 sm:p-8 cursor-zoom-out"
        >
          {/* Close button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsLightboxOpen(false);
            }}
            aria-label={t("ปิดภาพขยาย")}
            autoFocus
            className="absolute top-4 right-4 sm:top-6 sm:right-6 z-10 w-11 h-11 rounded-full bg-white/10 hover:bg-[#C8A96A] border border-white/30 hover:border-[#C8A96A] text-white hover:text-[#17295e] flex items-center justify-center transition-all duration-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Full-size image (click on the image itself does not close) */}
          <motion.figure
            initial={shouldReduceMotion ? false : { scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { scale: 0.96, opacity: 0 }}
            transition={{ duration: 0.3, ease: csgEase }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-6xl cursor-default"
          >
            <div className="relative w-full h-[72vh] sm:h-[80vh]">
              <Image
                src={oldPhoto}
                alt={oldPhotoCaption}
                fill
                sizes="(max-width: 1280px) 100vw, 1152px"
                quality={95}
                className="object-contain"
              />
            </div>
            <figcaption className="leading-relaxed mt-3 text-center text-sm sm:text-[15px] font-sarabun text-white/85">
              {oldPhotoCaption}
            </figcaption>
          </motion.figure>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}
