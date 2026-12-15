"use client";

import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { AlertCircle, ArrowRight, Check, ChevronRight, ClipboardPaste, Loader2, MessageSquareText, Minus, Search, ShieldCheck } from "lucide-react";
import { useT } from "@/i18n";
import type { LanguageCode } from "@/data/languages";
import { SITE_LINKS } from "@/data/site-links";
import { Eyebrow, SectionCard, primaryButton } from "@/components/contact/shared";
import {
  TRACK_STEPS,
  isValidContact,
  isValidRef,
  normalizeContact,
  normalizeRef,
  trackLookup,
  trackStatus,
  type TrackKind,
  type TrackLookupResult,
  type TrackMatch,
  type TrackRecord,
  type TrackResult,
} from "@/lib/track";

/* /track — search by reference number, or (for visitors who lost it) by full
   name + the phone number or e-mail used when submitting. The answer is a
   summary card with a step timeline. Everything shown comes from
   track_status() / track_lookup() (migrations 011, 012): the kind, a public
   status, two dates, the job title and the staff's public note. Thai strings
   are the i18n keys (src/i18n/phrases-track.ts).
   Motion is transform/opacity only and switched off under reduced motion. */

const KIND_LABEL: Record<TrackKind, string> = {
  job: "ใบสมัครงาน",
  contact: "ติดต่อทั่วไป",
  complaint: "เรื่องร้องเรียน",
};

/** Timeline labels, same order as TRACK_STEPS */
const STEP_LABELS: Record<TrackKind, [string, string, string]> = {
  job: ["ได้รับใบสมัคร", "นัดสัมภาษณ์", "แจ้งผลการคัดเลือก"],
  contact: ["ได้รับเรื่อง", "กำลังดำเนินการ", "ดำเนินการเสร็จสิ้น"],
  complaint: ["ได้รับเรื่อง", "อยู่ระหว่างตรวจสอบ", "ปิดเรื่อง"],
};

/** Badge + one plain sentence per public status */
const STATUS_COPY: Record<string, { badge: string; body: string }> = {
  "job:new": { badge: "ได้รับใบสมัครแล้ว", body: "เราได้รับใบสมัครของคุณแล้ว ฝ่ายบุคคลกำลังพิจารณา" },
  "job:interview": { badge: "นัดสัมภาษณ์", body: "ฝ่ายบุคคลจะติดต่อเพื่อนัดหมายสัมภาษณ์ตามช่องทางที่คุณให้ไว้" },
  "job:decided": { badge: "แจ้งผลแล้ว", body: "การพิจารณาเสร็จสิ้นแล้ว ฝ่ายบุคคลจะแจ้งผลตามช่องทางที่คุณให้ไว้" },
  "job:ended": { badge: "สิ้นสุดการพิจารณา", body: "การพิจารณาใบสมัครนี้สิ้นสุดแล้ว ขอบคุณที่สนใจร่วมงานกับเรา" },
  "contact:new": { badge: "ได้รับเรื่องแล้ว", body: "เราได้รับข้อความของคุณแล้ว และจะส่งต่อให้ทีมงานที่เกี่ยวข้อง" },
  "contact:in_progress": { badge: "กำลังดำเนินการ", body: "ทีมงานกำลังดำเนินการเรื่องของคุณ และจะติดต่อกลับตามช่องทางที่คุณให้ไว้" },
  "contact:resolved": { badge: "ดำเนินการเสร็จสิ้น", body: "ทีมงานดำเนินการเรื่องของคุณเรียบร้อยแล้ว" },
  "complaint:new": { badge: "ได้รับเรื่องแล้ว", body: "เราได้รับเรื่องของคุณแล้ว ข้อมูลทั้งหมดถูกเก็บเป็นความลับ" },
  "complaint:reviewing": { badge: "อยู่ระหว่างตรวจสอบ", body: "คณะกรรมการรับเรื่องร้องเรียนกำลังตรวจสอบข้อเท็จจริง" },
  "complaint:closed": { badge: "ปิดเรื่องแล้ว", body: "การตรวจสอบเสร็จสิ้นและปิดเรื่องแล้ว" },
};

const copyOf = (kind: TrackKind, status: string, ended: boolean) => STATUS_COPY[`${kind}:${ended ? "ended" : status}`];

/** Badge colours: calm slate when consideration ended, green when finished, brand blue otherwise */
const badgeTone = (ended: boolean, finished: boolean) =>
  ended ? "bg-[#E4E8F0] text-[#3A4668]" : finished ? "bg-[#E7F3EC] text-[#1F5E3A]" : "bg-[#17295e] text-white";

const LOCALE: Record<LanguageCode, string> = {
  th: "th-TH-u-ca-buddhist",
  en: "en-GB",
  "zh-CN": "zh-CN",
  "zh-TW": "zh-TW",
  ja: "ja-JP",
};

function useDateFormat() {
  const { lang } = useT();
  const format = (iso: string, withTime: boolean) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return new Intl.DateTimeFormat(LOCALE[lang], {
      dateStyle: "medium",
      ...(withTime ? { timeStyle: "short" as const } : {}),
      timeZone: "Asia/Bangkok",
    }).format(d);
  };
  return { dateTime: (iso: string) => format(iso, true), dateOnly: (iso: string) => format(iso, false) };
}

type Mode = "ref" | "name";
type View =
  | { state: "idle" }
  | { state: "loading" }
  | TrackResult
  | Exclude<TrackLookupResult, { state: "matches" } | { state: "unavailable" }>;

const MODES: { id: Mode; label: string }[] = [
  { id: "ref", label: "เลขที่อ้างอิง" },
  { id: "name", label: "ชื่อ-นามสกุล" },
];

/** [title, body] of each problem state */
const PROBLEM_COPY: Record<string, [string, string]> = {
  invalid: [
    "รูปแบบเลขอ้างอิงไม่ถูกต้อง",
    "กรุณาตรวจสอบตัวอักษรและตัวเลขอีกครั้ง เลขอ้างอิงมีรูปแบบ XXX-000000-XXXXXX และไม่มีเลข 0, 1 หรือตัวอักษร O, I ในชุดท้าย",
  ],
  notFound: [
    "ไม่พบข้อมูลของเลขอ้างอิงนี้",
    "กรุณาตรวจสอบตัวอักษรและตัวเลขอีกครั้ง เลขอ้างอิงมีรูปแบบ XXX-000000-XXXXXX และไม่มีเลข 0, 1 หรือตัวอักษร O, I ในชุดท้าย",
  ],
  unavailable: ["ขออภัย ขณะนี้ยังตรวจสอบสถานะไม่ได้", "กรุณาลองใหม่อีกครั้งในภายหลัง หรือติดต่อเจ้าหน้าที่พร้อมแจ้งเลขอ้างอิงของคุณ"],
  invalidName: ["กรุณากรอกข้อมูลให้ครบทั้งสองช่อง", "กรอกชื่อ-นามสกุลตามที่ใช้ตอนส่งเรื่อง พร้อมเบอร์โทรศัพท์หรืออีเมลที่ถูกต้อง"],
  noMatch: [
    "ไม่พบข้อมูลที่ตรงกัน",
    "ชื่อ-นามสกุล และเบอร์โทรศัพท์หรืออีเมล ต้องตรงกับที่กรอกไว้ตอนส่งเรื่องทั้งสองช่อง การค้นหาด้วยชื่อใช้ได้กับใบสมัครงานและข้อความติดต่อเท่านั้น",
  ],
  throttled: ["ค้นหาหลายครั้งเกินไป", "กรุณารอประมาณ 15 นาทีแล้วลองใหม่ หรือค้นหาด้วยเลขที่อ้างอิงแทน"],
};

/** The three reference prefixes, shown as chips under the reference box */
const PREFIXES: { code: string; kind: TrackKind }[] = [
  { code: "JOB", kind: "job" },
  { code: "CT", kind: "contact" },
  { code: "WB", kind: "complaint" },
];

/** The skeleton stays at least this long, so a fast answer still reads as a search */
const MIN_SCAN_MS = 500;
const noSubscribe = () => () => {};
const clipboardReadable = () => typeof navigator.clipboard?.readText === "function";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const fieldClass =
  "peer relative z-[1] w-full min-w-0 rounded-2xl border border-[#C8A96A]/70 bg-white px-5 text-[#17295e] transition-colors placeholder:font-normal placeholder:text-[#17295e]/30 focus:border-[#C8A96A] focus:outline-none aria-[invalid=true]:border-[#B4232A]";

/** Notes are rendered as plain text by React; this only trims stray blank lines */
const tidyNote = (note: string) => note.replace(/\n{3,}/g, "\n\n").trim();

/** Input wrapper: a soft gold halo fades in (opacity only) while the field has focus */
function GlowField({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 shadow-[0_0_0_4px_rgba(200,169,106,0.26),0_0_24px_rgba(200,169,106,0.42)] transition-opacity duration-300 peer-focus:opacity-100 motion-reduce:transition-none"
      />
    </div>
  );
}

export default function TrackContent() {
  const { t } = useT();
  const reduce = useReducedMotion();
  const params = useSearchParams();
  const initial = normalizeRef(params.get("ref"));
  const autoRun = isValidRef(initial);

  const [mode, setMode] = useState<Mode>("ref");
  const [value, setValue] = useState(initial);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [matches, setMatches] = useState<TrackMatch[] | null>(null);
  const [activeRef, setActiveRef] = useState<string | null>(null);
  const [view, setView] = useState<View>(autoRun ? { state: "loading" } : { state: "idle" });
  const uid = useId();
  const resultRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<Mode, HTMLButtonElement | null>>>({});
  const refInput = useRef<HTMLInputElement>(null);
  const requestRef = useRef(0);
  // "Paste" only where the browser lets a page read the clipboard (never during prerender)
  const canPaste = useSyncExternalStore(noSubscribe, clipboardReadable, () => false);

  const scanDelay = () => wait(reduce ? 0 : MIN_SCAN_MS);

  const reveal = () => {
    resultRef.current?.focus({ preventScroll: true });
    resultRef.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  };

  /** Latest request wins — a slow first answer never overwrites a newer one */
  const lookup = async (ref: string, minScan = true) => {
    const id = ++requestRef.current;
    const [result] = await Promise.all([trackStatus(ref), minScan ? scanDelay() : null]);
    if (id !== requestRef.current) return;
    setView(result);
    reveal();
  };

  // Arriving from a "track now" link: /track/?ref=JOB-…
  useEffect(() => {
    if (autoRun) void lookup(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    requestRef.current++;
    setMode(next);
    setMatches(null);
    setActiveRef(null);
    setView({ state: "idle" });
  };

  const onTabKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next: Mode = mode === "ref" ? "name" : "ref";
    switchMode(next);
    tabRefs.current[next]?.focus();
  };

  const submitRef = () => {
    const ref = normalizeRef(value);
    setValue(ref);
    if (!isValidRef(ref)) {
      requestRef.current++;
      return setView({ state: "invalid" });
    }
    setView({ state: "loading" });
    void lookup(ref);
  };

  const submitName = async () => {
    const id = ++requestRef.current;
    setMatches(null);
    setActiveRef(null);
    setView({ state: "loading" });
    const [result] = await Promise.all([trackLookup(name, contact), scanDelay()]);
    if (id !== requestRef.current) return;
    if (result.state !== "matches") {
      setView(result);
      return reveal();
    }
    setMatches(result.items);
    if (result.items.length === 1) {
      // Only one — open it straight away
      setActiveRef(result.items[0].ref);
      return void lookup(result.items[0].ref, false);
    }
    setView({ state: "idle" });
    reveal();
  };

  const openMatch = (ref: string) => {
    setActiveRef(ref);
    setView({ state: "loading" });
    void lookup(ref);
  };

  const pasteRef = async () => {
    try {
      const text = normalizeRef(await navigator.clipboard.readText());
      if (text) setValue(text);
    } catch {
      // Permission refused or nothing readable: leave the box as it is
    }
    refInput.current?.focus();
  };

  /** A chip puts its prefix in the box (keeping the rest if it already has one) */
  const applyPrefix = (code: string) => {
    setValue((v) => {
      const rest = v.replace(/^(JOB|CT|WB)-?/, "");
      return normalizeRef(`${code}-${rest}`);
    });
    requestAnimationFrame(() => {
      const el = refInput.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "ref") submitRef();
    else void submitName();
  };

  const loading = view.state === "loading";
  const problem = PROBLEM_COPY[view.state];
  const canSubmit = mode === "ref" ? !!value : !!name.trim() && !!contact.trim();
  /** Everything filled in and well-formed: the button gets its shimmer */
  const ready = mode === "ref" ? isValidRef(value) : name.trim().length >= 2 && isValidContact(normalizeContact(contact));
  const panelId = `${uid}-panel`;

  return (
    <>
      <SectionCard aria-labelledby="track-title" className="relative isolate overflow-hidden !bg-[#FDFBF6]">
        <Ambient />
        <motion.div variants={stagger} initial={reduce ? false : "hidden"} animate="show" className="relative mx-auto max-w-3xl">
          <motion.div variants={rise}>
            <Eyebrow>Track status</Eyebrow>
          </motion.div>
          <motion.h1 variants={rise} id="track-title" className="mt-3 font-kanit text-[clamp(2rem,4.6vw,3.25rem)] font-normal leading-tight text-[#17295e]">
            {t("ติดตามสถานะ")}
          </motion.h1>
          <motion.p variants={rise} className="mt-3 font-sarabun text-[17px] leading-relaxed text-[#17295e]/75 sm:text-lg">
            {t("กรอกเลขอ้างอิงที่ได้รับหลังส่งใบสมัครงาน ข้อความติดต่อ หรือเรื่องร้องเรียน เพื่อดูความคืบหน้าล่าสุด")}
          </motion.p>

          {/* Search mode — the dark thumb slides between the two tabs */}
          <motion.div
            variants={rise}
            role="tablist"
            aria-label={t("วิธีค้นหา")}
            onKeyDown={onTabKey}
            className="mt-7 grid max-w-md grid-cols-2 rounded-full border border-[#E9DFC6] bg-[#F3ECDD] p-1"
          >
            {MODES.map(({ id, label }) => {
              const selected = mode === id;
              return (
                <button
                  key={id}
                  ref={(el) => {
                    tabRefs.current[id] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`${uid}-tab-${id}`}
                  aria-selected={selected}
                  aria-controls={panelId}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => switchMode(id)}
                  className={`relative rounded-full px-3 py-2.5 font-kanit text-[15px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] focus-visible:ring-offset-2 ${
                    selected ? "text-white" : "text-[#17295e]/80 hover:text-[#17295e]"
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${uid}-thumb`}
                      aria-hidden
                      className="absolute inset-0 rounded-full bg-[#17295e] shadow-[0_4px_12px_rgba(23,41,94,0.22)]"
                      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="relative z-[1]">{t(label)}</span>
                </button>
              );
            })}
          </motion.div>

          <motion.form variants={rise} noValidate onSubmit={onSubmit} id={panelId} role="tabpanel" aria-labelledby={`${uid}-tab-${mode}`} className="mt-5">
            <AutoHeight>
            <AnimatePresence mode="wait" initial={false}>
            {mode === "ref" ? (
              <motion.div
                key="ref"
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.14 } }}
                transition={{ duration: 0.22, ease: EASE }}
              >
                <label htmlFor={`${uid}-ref`} className="font-kanit text-[15px] text-[#17295e]">
                  {t("เลขอ้างอิง")}
                </label>
                <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                  <GlowField className="min-w-0 flex-1">
                    <input
                      ref={refInput}
                      id={`${uid}-ref`}
                      name="ref"
                      value={value}
                      onChange={(e) => setValue(normalizeRef(e.target.value))}
                      placeholder="JOB-261211-SVWK85"
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      inputMode="text"
                      maxLength={24}
                      aria-describedby={`${uid}-hint`}
                      aria-invalid={view.state === "invalid" || undefined}
                      className={`${fieldClass} py-4 font-inter text-xl font-medium tracking-[0.08em] sm:text-2xl ${canPaste ? "pr-[7.5rem]" : ""}`}
                    />
                    {canPaste && (
                      <button
                        type="button"
                        onClick={pasteRef}
                        className="absolute right-2.5 top-1/2 z-[2] inline-flex -translate-y-1/2 items-center gap-1.5 rounded-xl border border-[#C8A96A]/60 bg-[#FDFBF6] px-3 py-2 font-kanit text-sm text-[#7D6532] transition-colors hover:border-[#C8A96A] hover:bg-[#FFF6E4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
                      >
                        <ClipboardPaste aria-hidden className="h-4 w-4" />
                        {t("วางรหัส")}
                      </button>
                    )}
                  </GlowField>
                  <SubmitButton loading={loading} disabled={!canSubmit} ready={ready} />
                </div>
                <div id={`${uid}-hint`} className="mt-3 flex flex-wrap items-center gap-2 pb-1">
                  <span className="mr-1 font-sarabun text-sm text-[#5C564E]">{t("รูปแบบ")} <span className="font-inter">XXX-000000-XXXXXX</span></span>
                  {PREFIXES.map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => applyPrefix(p.code)}
                      aria-label={`${t("ใส่คำนำหน้า")} ${p.code}- (${t(KIND_LABEL[p.kind])})`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DCC5] bg-white px-3 py-1 font-sarabun text-sm text-[#5C564E] transition-colors hover:border-[#C8A96A] hover:text-[#17295e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
                    >
                      <span className="font-inter font-semibold text-[#17295e]">{p.code}</span>
                      {t(KIND_LABEL[p.kind])}
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="name"
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.14 } }}
                transition={{ duration: 0.22, ease: EASE }}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor={`${uid}-name`} className="font-kanit text-[15px] text-[#17295e]">
                      {t("ชื่อ-นามสกุล")}
                    </label>
                    <GlowField className="mt-2">
                      <input
                        id={`${uid}-name`}
                        name="track-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        autoComplete="name"
                        maxLength={120}
                        aria-invalid={view.state === "invalidName" || undefined}
                        className={`${fieldClass} py-3.5 font-sarabun text-lg`}
                      />
                    </GlowField>
                  </div>
                  <div>
                    <label htmlFor={`${uid}-contact`} className="font-kanit text-[15px] text-[#17295e]">
                      {t("เบอร์โทรศัพท์ หรือ อีเมล")}
                    </label>
                    <GlowField className="mt-2">
                      <input
                        id={`${uid}-contact`}
                        name="track-contact"
                        value={contact}
                        onChange={(e) => setContact(e.target.value)}
                        placeholder="0812345678"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={254}
                        aria-describedby={`${uid}-name-hint`}
                        aria-invalid={view.state === "invalidName" || undefined}
                        className={`${fieldClass} py-3.5 font-sarabun text-lg`}
                      />
                    </GlowField>
                  </div>
                </div>
                <p id={`${uid}-name-hint`} className="mt-2.5 font-sarabun text-sm leading-relaxed text-[#5C564E]">
                  {t("สำหรับผู้ที่ลืมเลขที่อ้างอิง ต้องกรอกให้ตรงกับที่ใช้ตอนส่งเรื่องทั้งสองช่อง ใช้ได้กับใบสมัครงานและข้อความติดต่อ ส่วนเรื่องร้องเรียนต้องใช้รหัส Ticket ID เท่านั้น")}
                </p>
                <div className="mt-4 pb-1">
                  <SubmitButton loading={loading} disabled={!canSubmit} ready={ready} />
                </div>
              </motion.div>
            )}
            </AnimatePresence>
            </AutoHeight>
          </motion.form>

          <div ref={resultRef} tabIndex={-1} aria-live="polite" className="mt-6 scroll-mt-32 space-y-5 focus:outline-none">
            {problem && (
              <div role="alert" className="flex items-start gap-3 rounded-2xl border border-[#EBC4C4] bg-[#FEF2F2] px-5 py-4 text-[#7F1D1D]">
                <AlertCircle aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
                <div className="font-sarabun text-[15px] leading-relaxed">
                  <p className="font-kanit text-base font-medium">{t(problem[0])}</p>
                  <p className="mt-1">{t(problem[1])}</p>
                  <Link href={SITE_LINKS.contact} className="mt-2 inline-flex items-center gap-1 font-kanit text-[15px] underline underline-offset-4">
                    {t("ติดต่อเจ้าหน้าที่")} <ArrowRight aria-hidden className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}

            {matches && matches.length > 1 && <MatchList items={matches} activeRef={activeRef} onOpen={openMatch} />}

            {loading && <SkeletonCard />}

            {view.state === "found" && <ResultCard key={view.record.ref} record={view.record} />}
          </div>
        </motion.div>
      </SectionCard>

      <SectionCard aria-label={t("ความเป็นส่วนตัว")} className="!py-6 lg:!py-7">
        <div className="mx-auto flex max-w-3xl items-start gap-3">
          <ShieldCheck aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-[#7D6532]" />
          <p className="font-sarabun text-[15px] leading-relaxed text-[#17295e]/75">
            {t("หน้านี้แสดงเฉพาะสถานะ วันที่ และข้อความจากเจ้าหน้าที่ ไม่แสดงชื่อ เบอร์โทร อีเมล หรือรายละเอียดที่คุณส่งมา กรุณาเก็บเลขอ้างอิงไว้เป็นความลับ")}
          </p>
        </div>
      </SectionCard>
    </>
  );
}

function SubmitButton({ loading, disabled, ready }: { loading: boolean; disabled: boolean; ready: boolean }) {
  const { t } = useT();
  return (
    <button
      type="submit"
      disabled={loading || disabled}
      aria-busy={loading || undefined}
      className={`${primaryButton} relative isolate shrink-0 overflow-hidden px-8 py-4 text-base`}
    >
      {/* A soft gold sheen runs across once everything is filled in */}
      {ready && !loading && (
        <span
          aria-hidden
          className="track-shimmer pointer-events-none absolute inset-y-0 left-0 -z-[1] w-2/5 bg-[linear-gradient(100deg,transparent,rgba(226,203,154,0.55),transparent)]"
        />
      )}
      {loading ? <Loader2 aria-hidden className="h-5 w-5 animate-spin motion-reduce:animate-none" /> : <Search aria-hidden className="h-5 w-5" />}
      {t("ตรวจสอบสถานะ")}
    </button>
  );
}

/** Animates its own height to whatever its content measures (old form → new form, no collapse in between) */
function AutoHeight({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");
  /** Clip only while the height moves, so the gold focus halo is not cut off at rest */
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <motion.div
      className={moving ? "overflow-hidden" : "overflow-visible"}
      initial={false}
      animate={{ height }}
      onAnimationStart={() => setMoving(true)}
      onAnimationComplete={() => setMoving(false)}
      transition={reduce ? { duration: 0 } : { duration: 0.32, ease: EASE }}
    >
      <div ref={inner}>{children}</div>
    </motion.div>
  );
}

/** Two slow gold / navy glows and a few thin gold lines behind the search box */
function Ambient() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-[1] overflow-hidden">
      <span className="track-float-a absolute -right-32 -top-40 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,rgba(200,169,106,0.26),transparent_65%)]" />
      <span className="track-float-b absolute -bottom-48 -left-40 h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle,rgba(23,41,94,0.12),transparent_65%)]" />
      <svg className="absolute -right-10 top-6 hidden h-64 w-64 text-[#C8A96A] sm:block" viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="0.6" opacity="0.35">
        <circle cx="140" cy="60" r="58" />
        <circle cx="140" cy="60" r="38" />
        <path d="M20 180 L180 20" />
        <path d="M60 196 L196 60" />
        <path d="M82 60 H198" strokeDasharray="2 5" />
      </svg>
    </div>
  );
}

/** Placeholder card while the answer is on its way (opacity pulse only) */
function SkeletonCard() {
  const { t } = useT();
  const bar = "rounded-full bg-[#EFE7D6]";
  return (
    <div role="status" className="relative overflow-hidden rounded-3xl border border-[#EBD9A8]/70 bg-white p-5 sm:p-7">
      <span className="sr-only">{t("กำลังตรวจสอบ…")}</span>
      <span
        aria-hidden
        className="track-scan pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-[linear-gradient(100deg,transparent,rgba(200,169,106,0.28),transparent)]"
      />
      <div aria-hidden className="animate-pulse motion-reduce:animate-none">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2.5">
            <div className={`${bar} h-3.5 w-24`} />
            <div className={`${bar} h-6 w-52 max-w-full`} />
          </div>
          <div className={`${bar} h-8 w-28`} />
        </div>
        <div className={`${bar} mt-5 h-4 w-4/5`} />
        <div className="mt-6 grid gap-4 border-y border-[#F1E9D6] py-4 sm:grid-cols-2">
          <div className={`${bar} h-4 w-40`} />
          <div className={`${bar} h-4 w-40`} />
        </div>
        <div className="mt-6 flex items-center gap-3">
          <div className="h-8 w-8 shrink-0 rounded-full bg-[#EFE7D6]" />
          <div className={`${bar} h-0.5 flex-1`} />
          <div className="h-8 w-8 shrink-0 rounded-full bg-[#EFE7D6]" />
          <div className={`${bar} h-0.5 flex-1`} />
          <div className="h-8 w-8 shrink-0 rounded-full bg-[#EFE7D6]" />
        </div>
      </div>
    </div>
  );
}

const EASE = [0.22, 1, 0.36, 1] as const;
const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.09, delayChildren: 0.04 } } };
const rise: Variants = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } } };
/** The result card springs up, then its parts follow */
const pop: Variants = {
  hidden: { opacity: 0, y: 28, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 260, damping: 24, staggerChildren: 0.09, delayChildren: 0.12 } },
};

/** Several submissions matched the name + contact: pick one to open */
function MatchList({ items, activeRef, onOpen }: { items: TrackMatch[]; activeRef: string | null; onOpen: (ref: string) => void }) {
  const { t } = useT();
  const reduce = useReducedMotion();
  const { dateOnly } = useDateFormat();
  return (
    <motion.section
      variants={stagger}
      initial={reduce ? false : "hidden"}
      animate="show"
      aria-label={t("รายการที่ตรงกัน")}
      className="rounded-3xl border border-[#EBD9A8] bg-white p-4 sm:p-5"
    >
      <motion.p variants={rise} className="px-1 font-kanit text-[15px] text-[#7D6532]">
        {t("พบ {n} รายการที่ตรงกัน เลือกรายการเพื่อดูสถานะ").replace("{n}", String(items.length))}
      </motion.p>
      <ul className="mt-2 space-y-2">
        {items.map((m) => {
          const steps: readonly string[] = TRACK_STEPS[m.kind];
          const finished = steps.indexOf(m.status) >= steps.length - 1;
          const active = m.ref === activeRef;
          return (
            <motion.li key={m.ref} variants={rise}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onOpen(m.ref)}
                className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] ${
                  active ? "border-[#C8A96A] bg-[#FFF9EE]" : "border-[#F1E9D6] bg-white hover:border-[#C8A96A]/70 hover:bg-[#FDFBF6]"
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-kanit text-base text-[#17295e]">
                    {t(KIND_LABEL[m.kind])}
                    {m.title && <span className="text-[#17295e]/75"> · {m.title}</span>}
                  </span>
                  <span className="mt-0.5 block font-sarabun text-sm text-[#5C564E]">
                    <span className="font-inter tracking-wide">{m.ref}</span> · {dateOnly(m.createdAt)}
                  </span>
                </span>
                <span className={`shrink-0 rounded-full px-3 py-1 font-kanit text-[13px] font-medium ${badgeTone(m.ended, finished)}`}>
                  {t(copyOf(m.kind, m.status, m.ended).badge)}
                </span>
                <ChevronRight aria-hidden className="hidden h-4 w-4 shrink-0 text-[#7D6532] sm:block" />
              </button>
            </motion.li>
          );
        })}
      </ul>
    </motion.section>
  );
}

function ResultCard({ record }: { record: TrackRecord }) {
  const { t } = useT();
  const reduce = useReducedMotion();
  const { dateTime } = useDateFormat();
  const copy = copyOf(record.kind, record.status, record.ended);
  const labels = STEP_LABELS[record.kind];
  const last = TRACK_STEPS[record.kind].length - 1;
  const finished = record.step >= last;

  return (
    // Outer layer: hover lift + gold border glow (CSS); inner layer: the entrance (Framer)
    <div className="rounded-3xl transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-[3px] hover:shadow-[0_0_0_1px_rgba(200,169,106,0.6),0_18px_40px_rgba(107,90,58,0.14)] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
    <motion.article
      variants={pop}
      initial={reduce ? false : "hidden"}
      animate="show"
      className="rounded-3xl border border-[#EBD9A8] bg-white p-5 shadow-[0_14px_36px_rgba(107,90,58,0.08)] sm:p-7"
    >
      <motion.div variants={rise} className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-kanit text-sm text-[#7D6532]">{t(KIND_LABEL[record.kind])}</p>
          <p className="mt-0.5 break-all font-inter text-xl font-medium tracking-wider text-[#17295e] sm:text-2xl">{record.ref}</p>
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 font-kanit text-[15px] font-medium ${badgeTone(record.ended, finished)}`}>
          {finished && !record.ended && <Check aria-hidden className="h-4 w-4" />}
          {t(copy.badge)}
        </span>
      </motion.div>

      <motion.p variants={rise} className="mt-4 font-sarabun text-base leading-relaxed text-[#17295e]/85">
        {t(copy.body)}
      </motion.p>

      {/* Staff note first when consideration ended: it is the message that matters */}
      {record.note && record.ended && <NoteBox note={record.note} tone="slate" />}

      <motion.dl variants={rise} className="mt-5 grid gap-4 border-y border-[#F1E9D6] py-4 sm:grid-cols-2">
        <div>
          <dt className="font-sarabun text-sm text-[#5C564E]">{t("วันที่ส่งเรื่อง")}</dt>
          <dd className="mt-0.5 font-sarabun text-base text-[#17295e]">{dateTime(record.createdAt)}</dd>
        </div>
        <div>
          <dt className="font-sarabun text-sm text-[#5C564E]">{t("อัปเดตล่าสุด")}</dt>
          <dd className="mt-0.5 font-sarabun text-base text-[#17295e]">{dateTime(record.updatedAt)}</dd>
        </div>
      </motion.dl>

      {/* Step timeline: horizontal from sm up, vertical on phones. The gold
          line grows from the first step towards the current one. */}
      <motion.ol variants={rise} aria-label={t("ขั้นตอนการดำเนินการ")} className="mt-6 flex flex-col gap-0 sm:flex-row">
        {labels.map((label, i) => {
          const done = i < record.step || (finished && i === last);
          const current = i === record.step && !done;
          const endedDot = record.ended && i === last;
          return (
            <li key={label} aria-current={i === record.step ? "step" : undefined} className="relative flex flex-1 items-start gap-3 pb-6 last:pb-0 sm:flex-col sm:items-center sm:gap-2 sm:pb-0 sm:text-center">
              {i < last && (
                <span
                  aria-hidden
                  className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 overflow-hidden bg-[#E9DFC6] sm:left-[calc(50%+1.25rem)] sm:top-[15px] sm:h-0.5 sm:w-[calc(100%-2.5rem)]"
                >
                  {i < record.step && (
                    <motion.span
                      className="absolute inset-0 bg-[#C8A96A]"
                      style={{ transformOrigin: "0% 0%" }}
                      initial={reduce ? false : { scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.55, delay: 0.6 + i * 0.45, ease: EASE }}
                    />
                  )}
                </span>
              )}
              <span className="relative z-[1] h-8 w-8 shrink-0">
                {current && (
                  <span aria-hidden className="absolute inset-0 animate-ping rounded-full border-2 border-[#C8A96A] [animation-duration:1.8s] motion-reduce:hidden" />
                )}
                <span
                  className={`relative flex h-8 w-8 items-center justify-center rounded-full font-inter text-sm font-medium transition-transform duration-200 hover:scale-110 motion-reduce:transition-none motion-reduce:hover:scale-100 ${
                    endedDot
                      ? "bg-[#5B6787] text-white"
                      : done
                        ? "bg-[#C8A96A] text-[#17295e]"
                        : current
                          ? "bg-[#17295e] text-white ring-4 ring-[#C8A96A]/25"
                          : "border border-[#C8A96A] bg-white text-[#7D6532]"
                  }`}
                >
                  {endedDot ? <Minus aria-hidden className="h-4 w-4" /> : done ? <Check aria-hidden className="h-4 w-4" /> : i + 1}
                </span>
              </span>
              <span className={`pt-1 font-kanit text-[15px] sm:pt-0 ${i <= record.step ? "font-medium text-[#17295e]" : "text-[#5C564E]"}`}>
                {t(label)}
                <span className="sr-only"> — {t(done ? "เสร็จแล้ว" : current ? "ขั้นตอนปัจจุบัน" : "ยังไม่ถึง")}</span>
              </span>
            </li>
          );
        })}
      </motion.ol>

      {record.note && !record.ended && <NoteBox note={record.note} tone="gold" />}
    </motion.article>
    </div>
  );
}

/** The staff's public reply, in a highlighted box */
function NoteBox({ note, tone }: { note: string; tone: "gold" | "slate" }) {
  const { t } = useT();
  const slate = tone === "slate";
  return (
    <motion.div
      variants={rise}
      className={`rounded-2xl border px-5 py-4 ${slate ? "mt-5 border-[#D5DBE8] bg-[#F3F5F9]" : "mt-6 border-[#EBD9A8] bg-[#FFF9EE]"}`}
    >
      <p className={`flex items-center gap-1.5 font-kanit text-sm ${slate ? "text-[#3A4668]" : "text-[#7D6532]"}`}>
        <MessageSquareText aria-hidden className="h-4 w-4" />
        {t("ข้อความจากเจ้าหน้าที่")}
      </p>
      <p className="mt-1.5 whitespace-pre-wrap break-words font-sarabun text-[17px] leading-relaxed text-[#17295e]">{tidyNote(note)}</p>
    </motion.div>
  );
}
