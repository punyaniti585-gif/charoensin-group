"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, Check, Loader2, MessageSquareText, Search, ShieldCheck } from "lucide-react";
import { useT } from "@/i18n";
import type { LanguageCode } from "@/data/languages";
import { SITE_LINKS } from "@/data/site-links";
import { Eyebrow, SectionCard, primaryButton } from "@/components/contact/shared";
import { TRACK_STEPS, isValidRef, normalizeRef, trackStatus, type TrackKind, type TrackRecord, type TrackResult } from "@/lib/track";

/* /track — one box for the reference number, then a summary card with a step
   timeline. Everything shown comes from track_status() (migration 011): the
   kind, a public status, two dates and the staff's public note. Thai strings
   are the i18n keys (src/i18n/phrases-track.ts). */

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
  "contact:new": { badge: "ได้รับเรื่องแล้ว", body: "เราได้รับข้อความของคุณแล้ว และจะส่งต่อให้ทีมงานที่เกี่ยวข้อง" },
  "contact:in_progress": { badge: "กำลังดำเนินการ", body: "ทีมงานกำลังดำเนินการเรื่องของคุณ และจะติดต่อกลับตามช่องทางที่คุณให้ไว้" },
  "contact:resolved": { badge: "ดำเนินการเสร็จสิ้น", body: "ทีมงานดำเนินการเรื่องของคุณเรียบร้อยแล้ว" },
  "complaint:new": { badge: "ได้รับเรื่องแล้ว", body: "เราได้รับเรื่องของคุณแล้ว ข้อมูลทั้งหมดถูกเก็บเป็นความลับ" },
  "complaint:reviewing": { badge: "อยู่ระหว่างตรวจสอบ", body: "คณะกรรมการรับเรื่องร้องเรียนกำลังตรวจสอบข้อเท็จจริง" },
  "complaint:closed": { badge: "ปิดเรื่องแล้ว", body: "การตรวจสอบเสร็จสิ้นและปิดเรื่องแล้ว" },
};

const LOCALE: Record<LanguageCode, string> = {
  th: "th-TH-u-ca-buddhist",
  en: "en-GB",
  "zh-CN": "zh-CN",
  "zh-TW": "zh-TW",
  ja: "ja-JP",
};

function useDateTime() {
  const { lang } = useT();
  return (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" }).format(d);
  };
}

type View = { state: "idle" } | { state: "loading" } | TrackResult;

export default function TrackContent() {
  const { t } = useT();
  const params = useSearchParams();
  const initial = normalizeRef(params.get("ref"));
  const autoRun = isValidRef(initial);

  const [value, setValue] = useState(initial);
  const [view, setView] = useState<View>(autoRun ? { state: "loading" } : { state: "idle" });
  const inputId = useId();
  const hintId = useId();
  const resultRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef(0);

  /** Latest request wins — a slow first answer never overwrites a newer one */
  const lookup = async (ref: string) => {
    const id = ++requestRef.current;
    const result = await trackStatus(ref);
    if (id !== requestRef.current) return;
    setView(result);
    resultRef.current?.focus({ preventScroll: true });
    resultRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  // Arriving from a "track now" link: /track/?ref=JOB-…
  useEffect(() => {
    if (autoRun) void lookup(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ref = normalizeRef(value);
    setValue(ref);
    if (!isValidRef(ref)) {
      requestRef.current++;
      return setView({ state: "invalid" });
    }
    setView({ state: "loading" });
    void lookup(ref);
  };

  const loading = view.state === "loading";
  const problem = view.state === "invalid" || view.state === "notFound" || view.state === "unavailable";

  return (
    <>
      <SectionCard aria-labelledby="track-title" className="!bg-[#FDFBF6]">
        <div className="mx-auto max-w-3xl">
          <Eyebrow>Track status</Eyebrow>
          <h1 id="track-title" className="mt-3 font-kanit text-[clamp(2rem,4.6vw,3.25rem)] font-normal leading-tight text-[#17295e]">
            {t("ติดตามสถานะ")}
          </h1>
          <p className="mt-3 font-sarabun text-[17px] leading-relaxed text-[#17295e]/75 sm:text-lg">
            {t("กรอกเลขอ้างอิงที่ได้รับหลังส่งใบสมัครงาน ข้อความติดต่อ หรือเรื่องร้องเรียน เพื่อดูความคืบหน้าล่าสุด")}
          </p>

          <form noValidate onSubmit={onSubmit} className="mt-7">
            <label htmlFor={inputId} className="font-kanit text-[15px] text-[#17295e]">
              {t("เลขอ้างอิง")}
            </label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <input
                id={inputId}
                name="ref"
                value={value}
                onChange={(e) => setValue(normalizeRef(e.target.value))}
                placeholder="JOB-261211-SVWK85"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                inputMode="text"
                maxLength={24}
                aria-describedby={hintId}
                aria-invalid={view.state === "invalid" || undefined}
                className="min-w-0 flex-1 rounded-2xl border border-[#C8A96A] bg-white px-5 py-4 font-inter text-xl font-medium tracking-[0.08em] text-[#17295e] placeholder:font-normal placeholder:text-[#17295e]/30 focus:border-[#17295e] focus:outline-none focus:ring-2 focus:ring-[#C8A96A]/45 aria-[invalid=true]:border-[#B4232A] sm:text-2xl"
              />
              <button type="submit" disabled={loading || !value} className={`${primaryButton} shrink-0 px-8 py-4 text-base`}>
                {loading ? <Loader2 aria-hidden className="h-5 w-5 animate-spin motion-reduce:animate-none" /> : <Search aria-hidden className="h-5 w-5" />}
                {t("ตรวจสอบสถานะ")}
              </button>
            </div>
            <p id={hintId} className="mt-2.5 font-sarabun text-sm leading-relaxed text-[#5C564E]">
              {t("เช่น")} <span className="font-inter">JOB-261211-SVWK85</span>, <span className="font-inter">CT-261203-YCLNU8</span> {t("หรือรหัส Ticket ID")}{" "}
              <span className="font-inter">WB-261205-K7M2QX</span>
            </p>
          </form>

          <div ref={resultRef} tabIndex={-1} aria-live="polite" className="mt-6 scroll-mt-32 focus:outline-none">
            {loading && (
              <p className="flex items-center gap-2 font-sarabun text-[15px] text-[#17295e]/75">
                <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                {t("กำลังตรวจสอบ…")}
              </p>
            )}

            {problem && (
              <div role="alert" className="flex items-start gap-3 rounded-2xl border border-[#EBC4C4] bg-[#FEF2F2] px-5 py-4 text-[#7F1D1D]">
                <AlertCircle aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
                <div className="font-sarabun text-[15px] leading-relaxed">
                  <p className="font-kanit text-base font-medium">
                    {t(
                      view.state === "invalid"
                        ? "รูปแบบเลขอ้างอิงไม่ถูกต้อง"
                        : view.state === "notFound"
                          ? "ไม่พบข้อมูลของเลขอ้างอิงนี้"
                          : "ขออภัย ขณะนี้ยังตรวจสอบสถานะไม่ได้",
                    )}
                  </p>
                  <p className="mt-1">
                    {t(
                      view.state === "unavailable"
                        ? "กรุณาลองใหม่อีกครั้งในภายหลัง หรือติดต่อเจ้าหน้าที่พร้อมแจ้งเลขอ้างอิงของคุณ"
                        : "กรุณาตรวจสอบตัวอักษรและตัวเลขอีกครั้ง เลขอ้างอิงมีรูปแบบ XXX-000000-XXXXXX และไม่มีเลข 0, 1 หรือตัวอักษร O, I ในชุดท้าย",
                    )}
                  </p>
                  <Link href={SITE_LINKS.contact} className="mt-2 inline-flex items-center gap-1 font-kanit text-[15px] underline underline-offset-4">
                    {t("ติดต่อเจ้าหน้าที่")} <ArrowRight aria-hidden className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}

            {view.state === "found" && <ResultCard record={view.record} />}
          </div>
        </div>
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

function ResultCard({ record }: { record: TrackRecord }) {
  const { t } = useT();
  const dateTime = useDateTime();
  const copy = STATUS_COPY[`${record.kind}:${record.status}`];
  const labels = STEP_LABELS[record.kind];
  const last = TRACK_STEPS[record.kind].length - 1;
  const finished = record.step >= last;

  return (
    <article className="rounded-3xl border border-[#EBD9A8] bg-white p-5 shadow-[0_14px_36px_rgba(107,90,58,0.08)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-kanit text-sm text-[#7D6532]">{t(KIND_LABEL[record.kind])}</p>
          <p className="mt-0.5 break-all font-inter text-xl font-medium tracking-wider text-[#17295e] sm:text-2xl">{record.ref}</p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 font-kanit text-[15px] font-medium ${
            finished ? "bg-[#E7F3EC] text-[#1F5E3A]" : "bg-[#17295e] text-white"
          }`}
        >
          {finished && <Check aria-hidden className="h-4 w-4" />}
          {t(copy.badge)}
        </span>
      </div>

      <p className="mt-4 font-sarabun text-base leading-relaxed text-[#17295e]/85">{t(copy.body)}</p>

      <dl className="mt-5 grid gap-4 border-y border-[#F1E9D6] py-4 sm:grid-cols-2">
        <div>
          <dt className="font-sarabun text-sm text-[#5C564E]">{t("วันที่ส่งเรื่อง")}</dt>
          <dd className="mt-0.5 font-sarabun text-base text-[#17295e]">{dateTime(record.createdAt)}</dd>
        </div>
        <div>
          <dt className="font-sarabun text-sm text-[#5C564E]">{t("อัปเดตล่าสุด")}</dt>
          <dd className="mt-0.5 font-sarabun text-base text-[#17295e]">{dateTime(record.updatedAt)}</dd>
        </div>
      </dl>

      {/* Step timeline: horizontal from sm up, vertical on phones */}
      <ol aria-label={t("ขั้นตอนการดำเนินการ")} className="mt-6 flex flex-col gap-0 sm:flex-row">
        {labels.map((label, i) => {
          const done = i < record.step || (finished && i === last);
          const current = i === record.step && !done;
          return (
            <li key={label} aria-current={i === record.step ? "step" : undefined} className="relative flex flex-1 items-start gap-3 pb-6 last:pb-0 sm:flex-col sm:items-center sm:gap-2 sm:pb-0 sm:text-center">
              {i < last && (
                <span
                  aria-hidden
                  className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 sm:left-[calc(50%+1.25rem)] sm:top-[15px] sm:h-0.5 sm:w-[calc(100%-2.5rem)] ${
                    i < record.step ? "bg-[#C8A96A]" : "bg-[#E9DFC6]"
                  }`}
                />
              )}
              <span
                className={`relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-inter text-sm font-medium ${
                  done
                    ? "bg-[#C8A96A] text-[#17295e]"
                    : current
                      ? "bg-[#17295e] text-white ring-4 ring-[#17295e]/12"
                      : "border border-[#C8A96A] bg-white text-[#7D6532]"
                }`}
              >
                {done ? <Check aria-hidden className="h-4 w-4" /> : i + 1}
              </span>
              <span className={`pt-1 font-kanit text-[15px] sm:pt-0 ${i <= record.step ? "font-medium text-[#17295e]" : "text-[#5C564E]"}`}>
                {t(label)}
                <span className="sr-only"> — {t(done ? "เสร็จแล้ว" : current ? "ขั้นตอนปัจจุบัน" : "ยังไม่ถึง")}</span>
              </span>
            </li>
          );
        })}
      </ol>

      {record.note && (
        <div className="mt-6 border-l-[3px] border-[#C8A96A] bg-[#FFF9EE] px-4 py-3">
          <p className="flex items-center gap-1.5 font-kanit text-sm text-[#7D6532]">
            <MessageSquareText aria-hidden className="h-4 w-4" />
            {t("ข้อความจากเจ้าหน้าที่")}
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words font-sarabun text-base leading-relaxed text-[#17295e]/90">{record.note}</p>
        </div>
      )}
    </article>
  );
}
