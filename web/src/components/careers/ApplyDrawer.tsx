"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, ExternalLink, FileText, Lock, Paperclip, Send, X } from "lucide-react";
import { useT } from "@/i18n";
import type { JobPosition } from "@/data/careers-data";
import {
  APPLY_ERRORS,
  APPLY_LIMITS,
  RESUME_ACCEPT,
  applyErrors,
  applySchema,
  careersConfigured,
  resumeError,
  submitApplication,
  type ApplyErrorCode,
  type ApplyField,
  type ApplyInput,
} from "@/lib/careers";
import { Field, Honeypot, fieldAria, ghostButton, inputClass, primaryButton } from "@/components/contact/shared";
import { TrackNowButton } from "@/components/track/TrackLinks";

const EASE = [0.16, 1, 0.3, 1] as const;
const EMPTY = { name: "", email: "", phone: "", message: "", consent: false };
type Values = typeof EMPTY;

const fileSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/**
 * Application form for one position. A drawer from the right on desktop and a
 * bottom sheet on phones — both move with transform only. Errors appear as
 * soon as a field is edited; submit is blocked while any remain.
 */
export default function ApplyDrawer({ job, open, onClose }: { job: JobPosition; open: boolean; onClose: () => void }) {
  const { t, lang } = useT();
  const reduce = useReducedMotion();
  // Mounted by the parent on the first click, so this only ever runs in the browser
  const [desktop] = useState(() => window.matchMedia("(min-width: 640px)").matches);

  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<ApplyField, ApplyErrorCode>>>({});
  const [resume, setResume] = useState<File | null>(null);
  const [formError, setFormError] = useState<ApplyErrorCode | null>(null);
  const [sending, setSending] = useState(false);
  const [applicationNo, setApplicationNo] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");

  const startedAt = useRef(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  // Open: remember the opener, lock page scroll, start the fill timer, focus the form
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement | null;
    startedAt.current = Date.now();
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => document.getElementById("apply-name")?.focus(), 80);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([tabindex="-1"]), textarea, [tabindex="0"]'),
      ).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKey);
      root.style.overflow = prev;
      opener.current?.focus();
    };
  }, [open, onClose]);

  const msg = (code?: ApplyErrorCode) => (code ? t(APPLY_ERRORS[code]) : undefined);

  /** Update a field and validate it straight away */
  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    const next = { ...values, [key]: value };
    setValues(next);
    setErrors((e) => ({ ...e, [key]: applyErrors(next, key as keyof ApplyInput)[key as keyof ApplyInput] }));
    if (formError) setFormError(null);
  };

  const pickFile = (file: File | null) => {
    setResume(file);
    setErrors((e) => ({ ...e, resume: resumeError(file) }));
    if (formError) setFormError(null);
  };

  const clearFile = () => {
    if (fileRef.current) fileRef.current.value = "";
    pickFile(null);
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    const parsed = applySchema.safeParse(values);
    const fileIssue = resumeError(resume);
    if (!parsed.success || fileIssue) {
      const next: Partial<Record<ApplyField, ApplyErrorCode>> = { ...applyErrors(values), resume: fileIssue };
      setErrors(next);
      const first = (["name", "email", "phone", "message", "resume", "consent"] as ApplyField[]).find((k) => next[k]);
      if (first) document.getElementById(`apply-${first}`)?.focus();
      return;
    }
    setSending(true);
    setFormError(null);
    const result = await submitApplication(job, parsed.data, resume, { honeypot, startedAt: startedAt.current }, lang);
    setSending(false);
    if (result.ok) {
      setApplicationNo(result.applicationNo);
      setValues(EMPTY);
      setResume(null);
      setErrors({});
    } else {
      setFormError(result.error);
    }
  }

  const close = () => {
    onClose();
    // Leave the success card visible during the exit animation
    window.setTimeout(() => setApplicationNo(null), 400);
  };

  const hidden = reduce ? { opacity: 0 } : desktop ? { x: "100%" } : { y: "100%" };
  const shown = reduce ? { opacity: 1 } : desktop ? { x: 0 } : { y: 0 };
  const hasErrors = Object.values(errors).some(Boolean);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-end sm:items-stretch">
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-[#0B1330]/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={close}
          />

          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="apply-title"
            data-lenis-prevent
            className="relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-white will-change-transform sm:max-h-none sm:w-[34rem] sm:max-w-full sm:rounded-none sm:rounded-l-3xl"
            initial={hidden}
            animate={shown}
            exit={hidden}
            transition={{ duration: reduce ? 0.2 : 0.5, ease: EASE }}
          >
            <header className="flex items-start justify-between gap-4 border-b border-[#17295e]/10 px-5 py-4 sm:px-7 sm:py-5">
              <div className="min-w-0">
                <p className="leading-relaxed font-inter text-sm font-medium uppercase tracking-[0.24em] text-[#7D6532]">Application</p>
                <h2 id="apply-title" className="mt-1 font-kanit text-xl leading-snug text-[#17295e]">
                  {t("แบบฟอร์มสมัครงาน")}
                </h2>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label={t("ปิดแบบฟอร์ม")}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#17295e]/15 text-[#17295e] transition-colors hover:bg-[#F1E9D6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
              >
                <X aria-hidden className="h-5 w-5" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7 sm:py-6">
              {applicationNo ? (
                <motion.div
                  role="status"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: EASE }}
                  className="rounded-2xl border border-[#C8A96A]/50 bg-[#FDFBF6] p-6 text-center sm:p-8"
                >
                  <CheckCircle2 aria-hidden className="mx-auto h-10 w-10 text-[#2E7D4F]" />
                  <h3 className="mt-3 font-kanit text-xl text-[#17295e]">{t("ส่งใบสมัครเรียบร้อยแล้ว")}</h3>
                  <p className="leading-relaxed mt-1 font-sarabun text-[15px] text-[#17295e]/70">{t("กรุณาเก็บเลขที่ใบสมัครไว้สำหรับติดตามผล")}</p>
                  <p className="mt-4 font-inter text-2xl font-medium tracking-wider text-[#17295e]">{applicationNo}</p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <TrackNowButton reference={applicationNo} />
                    <button type="button" onClick={close} className={ghostButton}>
                      {t("ปิดหน้าต่าง")}
                    </button>
                  </div>
                </motion.div>
              ) : (
                <form noValidate onSubmit={onSubmit} className="relative grid gap-4">
                  <Honeypot value={honeypot} onChange={setHoneypot} />

                  {!careersConfigured && (
                    <p className="leading-relaxed rounded-xl border border-[#C8A96A]/50 bg-[#FDFBF6] px-4 py-3 font-sarabun text-[15px] text-[#17295e]/80">
                      {t(APPLY_ERRORS.notConfigured)}
                      {job.eserviceUrl && (
                        <>
                          {" "}
                          <a
                            href={job.eserviceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[#17295e] underline underline-offset-2"
                          >
                            {t("เปิดระบบ E-Service")}
                            <ExternalLink aria-hidden className="h-3.5 w-3.5" />
                          </a>
                        </>
                      )}
                    </p>
                  )}

                  <Field id="apply-position" label={t("ตำแหน่งที่สมัคร")} requiredLabel={t("จำเป็น")}>
                    <div className="relative">
                      <input
                        id="apply-position"
                        type="text"
                        readOnly
                        tabIndex={-1}
                        aria-readonly="true"
                        value={`${t(job.title)} — ${t(job.companyName)}`}
                        className={`${inputClass} cursor-not-allowed bg-[#F6F2E8] pr-11 text-[#17295e]/80`}
                      />
                      <Lock aria-hidden className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D6532]" />
                    </div>
                  </Field>

                  <Field id="apply-name" label={t("ชื่อ-นามสกุล")} required requiredLabel={t("จำเป็น")} error={msg(errors.name)}>
                    <input
                      {...fieldAria("apply-name", errors.name as never)}
                      type="text"
                      autoComplete="name"
                      required
                      maxLength={APPLY_LIMITS.name}
                      value={values.name}
                      onChange={(e) => set("name", e.target.value)}
                      className={inputClass}
                    />
                  </Field>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="apply-email" label={t("อีเมล")} required requiredLabel={t("จำเป็น")} error={msg(errors.email)}>
                      <input
                        {...fieldAria("apply-email", errors.email as never)}
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        required
                        maxLength={APPLY_LIMITS.email}
                        placeholder="name@email.com"
                        value={values.email}
                        onChange={(e) => set("email", e.target.value)}
                        className={inputClass}
                      />
                    </Field>
                    <Field
                      id="apply-phone"
                      label={t("เบอร์โทรศัพท์")}
                      required
                      requiredLabel={t("จำเป็น")}
                      error={msg(errors.phone)}
                      hint={t("ตัวเลข 10 หลัก ขึ้นต้นด้วย 0")}
                    >
                      <input
                        {...fieldAria("apply-phone", errors.phone as never, true)}
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        required
                        maxLength={10}
                        placeholder="0812345678"
                        value={values.phone}
                        onChange={(e) => set("phone", e.target.value)}
                        className={inputClass}
                      />
                    </Field>
                  </div>

                  <Field id="apply-message" label={t("แนะนำตัวสั้นๆ")} requiredLabel={t("จำเป็น")} error={msg(errors.message)}>
                    <textarea
                      {...fieldAria("apply-message", errors.message as never)}
                      rows={4}
                      maxLength={APPLY_LIMITS.message}
                      placeholder={t("ประสบการณ์ ทักษะ หรือเหตุผลที่สนใจตำแหน่งนี้")}
                      value={values.message}
                      onChange={(e) => set("message", e.target.value)}
                      className={`${inputClass} resize-y`}
                    />
                  </Field>

                  <Field
                    id="apply-resume"
                    label={t("แนบเรซูเม่")}
                    requiredLabel={t("จำเป็น")}
                    error={msg(errors.resume)}
                    hint={t("รองรับ PDF, JPG, PNG, DOC, DOCX ขนาดไม่เกิน 10 MB")}
                  >
                    <input
                      ref={fileRef}
                      {...fieldAria("apply-resume", errors.resume as never, true)}
                      type="file"
                      accept={RESUME_ACCEPT}
                      onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                      className="peer sr-only"
                    />
                    {resume ? (
                      <div
                        className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${
                          errors.resume ? "border-[#B4232A] bg-[#FDF3F3]" : "border-[#C8A96A]/60 bg-[#FDFBF6]"
                        }`}
                      >
                        <FileText aria-hidden className="h-5 w-5 shrink-0 text-[#7D6532]" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-sarabun text-[15px] text-[#17295e]">{resume.name}</span>
                          <span className="leading-relaxed block font-sarabun text-sm text-[#17295e]/70">{fileSize(resume.size)}</span>
                        </span>
                        <button
                          type="button"
                          onClick={clearFile}
                          aria-label={t("ลบไฟล์แนบ")}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#17295e]/70 hover:bg-[#F1E9D6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A]"
                        >
                          <X aria-hidden className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <label
                        htmlFor="apply-resume"
                        className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#C8A96A] bg-[#FDFBF6] px-4 py-5 font-kanit text-[15px] text-[#17295e] transition-colors hover:bg-[#FAF3E3] peer-focus-visible:ring-2 peer-focus-visible:ring-[#C8A96A]"
                      >
                        <Paperclip aria-hidden className="h-4 w-4 text-[#7D6532]" />
                        {t("เลือกไฟล์")}
                      </label>
                    )}
                  </Field>

                  <div>
                    <label className="leading-relaxed flex items-start gap-3 font-sarabun text-[15px] text-[#17295e]/80">
                      <input
                        id="apply-consent"
                        type="checkbox"
                        required
                        aria-invalid={errors.consent ? true : undefined}
                        aria-describedby={errors.consent ? "apply-consent-error" : undefined}
                        checked={values.consent}
                        onChange={(e) => set("consent", e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#17295e]/30 accent-[#17295e]"
                      />
                      <span>
                        {t("ข้าพเจ้ายินยอมให้กลุ่มบริษัทเจริญสินเก็บและใช้ข้อมูลนี้เพื่อการพิจารณารับสมัครงาน")}{" "}
                        <span className="text-[#B4232A]" aria-hidden>
                          *
                        </span>
                      </span>
                    </label>
                    {errors.consent && (
                      <p id="apply-consent-error" role="alert" className="leading-relaxed mt-1.5 font-sarabun text-sm text-[#B4232A]">
                        {msg(errors.consent)}
                      </p>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-4">
                    <button type="submit" disabled={sending} aria-busy={sending} aria-disabled={hasErrors || undefined} className={`${primaryButton} ${hasErrors ? "opacity-60" : ""}`}>
                      <Send aria-hidden className="h-4 w-4" />
                      {sending ? t("กำลังส่ง...") : t("ส่งใบสมัคร")}
                    </button>
                    <p role="alert" className="leading-relaxed min-h-5 flex-1 font-sarabun text-[15px] text-[#B4232A]">
                      {formError ? msg(formError) : hasErrors ? t("กรุณาแก้ไขข้อมูลที่ไม่ถูกต้องก่อนส่ง") : ""}
                    </p>
                  </div>

                  {job.eserviceUrl && (
                    <p className="leading-relaxed border-t border-[#17295e]/10 pt-4 font-sarabun text-sm text-[#17295e]/70">
                      {t("หรือสมัครผ่านระบบ E-Service ของฝ่ายทรัพยากรบุคคล")}{" "}
                      <a
                        href={job.eserviceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#17295e] underline underline-offset-2"
                      >
                        {t("ดูประกาศต้นฉบับ")}
                        <ExternalLink aria-hidden className="h-3 w-3" />
                      </a>
                    </p>
                  )}
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
