"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import type { LeaderPerson, AdvisoryPerson } from "@/data/about-data";
import { csgEase } from "@/components/ui/MotionWrapper";
import { useT } from "@/i18n";
import { useAboutContent, type AboutPerson } from "@/lib/about-content";
import { WRAP } from "./layout";
import PopPortrait from "./PopPortrait";
import { useMounted } from "@/lib/use-mounted";
import {
  Crown,
  ShieldAlert,
  Sparkles,
  X,
  Award,
} from "lucide-react";

type Openable = (LeaderPerson | AdvisoryPerson) & { categoryTag?: string };

/** Section label above a row of people */
/** Keep each space-separated part of a name on one line so Thai words are never split mid-word ("กสิ" / "วุฒิ"). */
function NameText({ name }: { name: string }) {
  return (
    <>
      {name.split(" ").map((part, i) => (
        <span key={i}>
          {i > 0 && " "}
          <span className="whitespace-nowrap">{part}</span>
        </span>
      ))}
    </>
  );
}

function RowTitle({ title }: { title: string }) {
  return (
    <div className="mb-8 flex items-center justify-center gap-3">
      <span aria-hidden className="h-px w-10 bg-[#C8A96A]/60" />
      <h4 className="font-kanit text-lg font-semibold text-[#17295e] sm:text-xl">{title}</h4>
      <span aria-hidden className="h-px w-10 bg-[#C8A96A]/60" />
    </div>
  );
}

/** Where the modal grows from: offset of the clicked card's centre from the
    viewport centre, and its width relative to the modal */
export type Origin = { x: number; y: number; scale: number };

/** One person — the V.1 (feat/02-about) card frame with the V.3 pop-out portrait.
    Hover / focus (transform + opacity only): the card lifts, a gold frame and
    glow fade in, a gold highlight line draws across the top and the
    "คลิกเพื่อดูประวัติ" cue appears. Click opens the profile, which grows out
    of this card. */
function Person({
  p,
  tag,
  size,
  sizes,
  big = false,
  rounded = "rounded-2xl",
  onOpen,
}: {
  p: LeaderPerson | AdvisoryPerson;
  tag: string;
  size: string;
  sizes: string;
  big?: boolean;
  rounded?: string;
  onOpen: (person: Openable, origin: Origin) => void;
}) {
  const reduce = useReducedMotion();
  const { t } = useT();
  const [on, setOn] = useState(false);
  const open = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const modalW = Math.min(448, window.innerWidth - 32);
    onOpen(
      { ...p, categoryTag: tag },
      { x: r.left + r.width / 2 - window.innerWidth / 2, y: r.top + r.height / 2 - window.innerHeight / 2, scale: r.width / modalW },
    );
  };
  return (
    <motion.button
      type="button"
      onMouseEnter={() => setOn(true)}
      onMouseLeave={() => setOn(false)}
      onFocus={() => setOn(true)}
      onBlur={() => setOn(false)}
      onClick={(e) => open(e.currentTarget)}
      animate={{ y: on && !reduce ? -6 : 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
      className={`group relative flex h-full w-full cursor-pointer flex-col items-center overflow-hidden ${rounded} border ${big ? "border-2 border-[#C8A96A]/40 bg-white/95 px-6 pb-6 pt-8 sm:px-8" : "border-[#C8A96A]/35 bg-white px-4 pb-5 pt-6"} text-center shadow-[0_8px_24px_-14px_rgba(107,90,58,0.3)] focus-visible:outline-none`}
    >
      {/* gold frame + glow (fades in) */}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-0 ${rounded} border-2 border-[#C8A96A] shadow-[0_18px_45px_rgba(107,90,58,0.2)] ring-4 ring-[#C8A96A]/20 transition-opacity duration-300 ${on ? "opacity-100" : "opacity-0"}`}
      />
      {/* gold highlight line across the top (draws out from the centre) */}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] origin-center bg-gradient-to-r from-[#C8A96A] via-[#E6C786] to-[#9A7B3E] transition-transform duration-500 ease-out ${on ? "scale-x-100" : "scale-x-0"}`}
      />
      <PopPortrait src={p.image} alt={p.name} className={`${size} relative`} sizes={sizes} zoom eager={big} />
      {big && (
        <span className="relative mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#C8A96A]/40 bg-[#FAF7F2] px-3 py-1 font-kanit text-sm font-semibold tracking-wider text-[#6B5A3A]">
          <Crown className="h-3 w-3 text-[#C8A96A]" />
          GROUP CHAIRMAN
        </span>
      )}
      <span className={`relative mt-3 font-kanit font-bold leading-snug text-[#17295e] ${big ? "text-xl sm:text-2xl" : "text-base sm:text-[17px]"}`}><NameText name={p.name} /></span>
      <span className={`relative mt-0.5 font-kanit font-medium text-[#6B5A3A] ${big ? "text-sm sm:text-base" : "text-sm sm:text-sm"}`}>{p.role}</span>
      {/* "click for profile" cue: always on the chairman card (as V.1), on hover elsewhere */}
      <span
        className={`relative mt-3 flex items-center gap-1 font-kanit text-sm text-[#7D6532] transition-[opacity,transform] duration-300 ${
          big || on ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
        }`}
      >
        <Sparkles className="h-3 w-3 text-[#C8A96A]" />
        {t("คลิกเพื่อดูประวัติ")}
      </span>
    </motion.button>
  );
}

export default function LeadershipTeam() {
  const shouldReduceMotion = useReducedMotion();
  const isMounted = useMounted();
  const [activeTab, setActiveTab] = useState<"board" | "advisors">("board");
  const [selectedPerson, setSelectedPerson] = useState<
    ((LeaderPerson | AdvisoryPerson) & { categoryTag?: string }) | null
  >(null);
  /** where the profile modal grows from / shrinks back to (the clicked card) */
  const [origin, setOrigin] = useState<Origin>({ x: 0, y: 24, scale: 0.88 });
  const openPerson = (person: Openable, o: Origin) => {
    setOrigin(o);
    setSelectedPerson(person);
  };

  // Keyboard shortcut (ESC) to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedPerson(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Lock body scroll when modal is active
  useEffect(() => {
    if (selectedPerson) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [selectedPerson]);

  const about = useAboutContent();
  const { t } = useT();
  const B = about.copy.board;
  /** Names, roles, biographies and photos: the built-in (translated) data with the edits from /admin/site-content */
  const leader = (p: AboutPerson): LeaderPerson => ({ name: p.name, role: p.role, image: p.image, bio: p.about || undefined });
  const chairmanT = leader(about.board.chairman);
  const viceT = about.board.vice.map(leader);
  const directorsT = about.board.directors.map(leader);
  const advisorsT: AdvisoryPerson[] = about.board.advisors.map((p) => ({ name: p.name, role: p.role, image: p.image, desc: p.about || undefined }));

  return (
    <section
      id="board"
      className="relative w-full py-14 md:py-20 overflow-hidden scroll-mt-28"
    >
      <div className={WRAP}>
        {/* Section Header (Clean Title without tag badge) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease: csgEase }}
          className="text-center max-w-3xl mx-auto mb-8 sm:mb-10"
        >
          <p className="leading-relaxed flex items-center justify-center gap-3 font-kanit text-sm sm:text-sm font-medium tracking-[0.28em] text-[#7D6532]"><span aria-hidden className="h-px w-8 bg-[#C8A96A]" />{B.kicker.toUpperCase()}</p>
          <h2 className="mt-2 text-3xl sm:text-4xl lg:text-5xl font-semibold font-kanit text-[#17295e] leading-snug tracking-tight">
            {B.title}
          </h2>
          <p className="leading-relaxed mt-3 text-[17px] sm:text-lg font-sarabun text-[#5C564E] max-w-2xl mx-auto whitespace-pre-line">
            {B.subtitle}
          </p>

          {/* Luxury Tab Switcher (V.1) — navy pill slides to the active tab */}
          <div className="mt-6 inline-flex p-1.5 rounded-full bg-white/90 border border-[#C8A96A]/35 shadow-xs">
            <button
              type="button"
              onClick={() => {
                setActiveTab("board");
              }}
              aria-pressed={activeTab === "board"}
              className={`relative flex items-center gap-2 px-5 sm:px-7 py-2 rounded-full text-sm sm:text-sm font-kanit font-medium transition-colors duration-300 cursor-pointer ${
                activeTab === "board" ? "text-white" : "text-[#5C564E] hover:text-[#17295e]"
              }`}
            >
              {activeTab === "board" && (
                <motion.span
                  layoutId="leadership-tab-pill"
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-[#17295e] shadow-xs"
                  transition={shouldReduceMotion ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 32 }}
                />
              )}
              <Crown className="relative w-3.5 h-3.5" />
              <span className="relative">{B.boardLabel} ({1 + viceT.length + directorsT.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("advisors");
              }}
              aria-pressed={activeTab === "advisors"}
              className={`relative flex items-center gap-2 px-5 sm:px-7 py-2 rounded-full text-sm sm:text-sm font-kanit font-medium transition-colors duration-300 cursor-pointer ${
                activeTab === "advisors" ? "text-white" : "text-[#5C564E] hover:text-[#17295e]"
              }`}
            >
              {activeTab === "advisors" && (
                <motion.span
                  layoutId="leadership-tab-pill"
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-[#17295e] shadow-xs"
                  transition={shouldReduceMotion ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 32 }}
                />
              )}
              <ShieldAlert className="relative w-3.5 h-3.5" />
              <span className="relative">{B.advisorsLabel} ({advisorsT.length})</span>
            </button>
          </div>
        </motion.div>

        {/* ====================================================
            TAB 1: BOARD OF DIRECTORS (คณะกรรมการบริษัท)
           ==================================================== */}
        {activeTab === "board" && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: csgEase }}
            className="space-y-8 sm:space-y-12"
          >
            {/* V.1 card frames (equal size per row) with the V.3 pop-out portraits */}
            {/* Group chairman */}
            <div className="mx-auto flex w-full max-w-sm justify-center">
              <Person p={chairmanT} tag="GROUP CHAIRMAN" size="w-48 sm:w-56" sizes="224px" big rounded="rounded-3xl" onOpen={openPerson} />
            </div>

            {/* Vice chairmen (3) */}
            <div>
              <RowTitle title={t("รองประธานกรรมการ")} />
              <div className="mx-auto grid max-w-[1000px] grid-cols-1 gap-5 sm:grid-cols-3 sm:gap-6">
                {viceT.map((person: LeaderPerson) => (
                  <div key={person.image} className="flex">
                    <Person p={person} tag="VICE CHAIRMAN" size="w-40 sm:w-40 lg:w-48" sizes="192px" rounded="rounded-3xl" onOpen={openPerson} />
                  </div>
                ))}
              </div>
            </div>

            {/* Directors (7): 4 on the first row, 3 centred on the second */}
            <div>
              <RowTitle title={t("กรรมการบริษัท")} />
              <div className="mx-auto flex max-w-[1100px] flex-wrap justify-center gap-4 sm:gap-6">
                {directorsT.map((person: LeaderPerson) => (
                  <div key={person.image} className="flex w-[calc(50%-0.5rem)] sm:w-[calc(33.333%-1rem)] lg:w-[calc(25%-1.125rem)]">
                    <Person p={person} tag="EXECUTIVE DIRECTOR" size="w-28 sm:w-32 lg:w-40" sizes="160px" onOpen={openPerson} />
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* ====================================================
            TAB 2: ADVISORY BOARD (คณะที่ปรึกษา 6 ท่าน)
           ==================================================== */}
        {activeTab === "advisors" && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: csgEase }}
            className="space-y-8"
          >
            {/* Description Banner */}
            <div className="p-6 rounded-3xl bg-white/90 backdrop-blur-md border border-[#C8A96A]/40 shadow-xs max-w-4xl mx-auto text-center">
              <span className="text-sm uppercase font-inter font-bold text-[#7D6532] tracking-widest block mb-1">
                DISTINGUISHED ADVISORS
              </span>
              <p className="text-sm sm:text-[15px] md:text-base font-sarabun text-[#5C564E] leading-relaxed whitespace-pre-line">
                {B.advisorsDescription}
              </p>
            </div>

            {/* 6 advisors (same V.3 frameless style) */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-6">
              {advisorsT.map((person: AdvisoryPerson) => (
                <div key={person.image} className="flex">
                  <Person p={person} tag="DISTINGUISHED ADVISOR" size="w-24 sm:w-28 lg:w-32" sizes="128px" onOpen={openPerson} />
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>

      {/* ========================================================
          CENTER FOCUS EXPAND MODAL (เมื่อคลิกที่การ์ด)
         ======================================================== */}
      {/* Portal to <body>: the page content sits in a z-10 layer, so the overlay
          must leave it to cover the sticky Navbar as well */}
      {isMounted &&
        createPortal(
      <AnimatePresence>
        {selectedPerson && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6">
            {/* Backdrop: Dark Transparent & Blurred Background */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              onClick={() => setSelectedPerson(null)}
              className="fixed inset-0 bg-[#17295e]/45 backdrop-blur-sm cursor-pointer"
            />

            {/* Modal Focus Card */}
            <motion.div
              /* card → modal: starts at the clicked card (position + size) and
                 grows to the centre; closes back into it. Transform + opacity. */
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: origin.x, y: origin.y, scale: origin.scale }}
              animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: origin.x, y: origin.y, scale: origin.scale }}
              transition={{ duration: 0.45, ease: csgEase, opacity: { duration: 0.25 } }}
              className="relative z-10 my-auto flex w-full max-w-md max-h-[85vh] flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-[#FAF7F2] via-white to-[#F7F1E7] border-2 border-[#C8A96A]/70 shadow-[0_24px_60px_rgba(0,0,0,0.3)]"
            >
              {/* Top Accent Gold Bar */}
              <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#C8A96A] via-[#E6C786] to-[#9A7B3E]" />

              {/* Close Button (X) */}
              <button
                type="button"
                onClick={() => setSelectedPerson(null)}
                aria-label={t("ปิด")}
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white hover:bg-[#17295e] text-[#17295e] hover:text-white border border-[#C8A96A]/60 flex items-center justify-center transition-colors duration-200 shadow-md cursor-pointer z-20"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Modal Content */}
              <div className="min-h-0 overflow-y-auto overscroll-contain flex flex-col items-center text-center px-6 pb-6 pt-8 sm:px-8 sm:pb-8">
                {/* Person Portrait with Luxury Gold Halo */}
                <PopPortrait src={selectedPerson.image} alt={selectedPerson.name} className="w-36 sm:w-40 mb-4" sizes="160px" />

                {/* Category Pill Tag */}
                {selectedPerson.categoryTag && (
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-[#C8A96A]/50 text-[#6B5A3A] text-sm font-semibold tracking-wider font-kanit mb-3 shadow-2xs">
                    <Award className="w-3.5 h-3.5 text-[#C8A96A]" />
                    <span>{selectedPerson.categoryTag}</span>
                  </div>
                )}

                {/* Person Name */}
                <h3 className="text-2xl sm:text-3xl font-bold font-kanit text-[#17295e]">
                  <NameText name={selectedPerson.name} />
                </h3>

                {/* Person Role */}
                <span className="text-sm sm:text-base font-kanit font-medium text-[#6B5A3A] mt-1">
                  {selectedPerson.role}
                </span>

                {/* Thin CI Divider */}
                <div className="w-16 h-1 bg-[#C8A96A] rounded-full my-4" />

                {/* Bio / Description */}
                <p className="text-[15px] sm:text-base font-sarabun text-[#5C564E] leading-relaxed max-w-md whitespace-pre-line">
                  {"bio" in selectedPerson && selectedPerson.bio
                    ? selectedPerson.bio
                    : "desc" in selectedPerson && selectedPerson.desc
                    ? selectedPerson.desc
                    : t("กรรมการและผู้บริหารระดับสูงกลุ่มบริษัทเจริญสิน ร่วมขับเคลื่อนและกำกับดูแลองค์กรด้วยความซื่อสัตย์ โปร่งใส และธรรมาภิบาลเพื่อการเติบโตอย่างยั่งยืน")}
                </p>

                {/* Corporate Footer Stamp */}
                <div className="mt-6 pt-4 border-t border-[#C8A96A]/25 w-full flex items-center justify-center gap-2 text-sm font-mono text-[#7D6532] uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C8A96A]" />
                  <span>CHAROENSIN GROUP LEADERSHIP</span>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
          document.body,
        )}
    </section>
  );
}
