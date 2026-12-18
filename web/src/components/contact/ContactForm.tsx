"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Send, ShieldCheck, TrendingUp, Users } from "lucide-react";
import { useT } from "@/i18n";
import { telHref } from "@/data/locations-data";
import { useContactPage, useGlobalContent } from "@/lib/global-content";
import {
  CONTACT_SUBJECTS,
  LIMITS,
  contactSchema,
  fieldErrors,
  submissionsConfigured,
  submitContact,
  type ContactInput,
  type FormErrorCode,
} from "@/lib/submissions";
import { Eyebrow, Field, Honeypot, SectionCard, fieldAria, ghostButton, inputClass, primaryButton } from "./shared";
import { TrackLinkBox, TrackNowButton } from "@/components/track/TrackLinks";

type Fields = keyof ContactInput;

const EMPTY = { name: "", company: "", email: "", phone: "", subject: "", message: "", consent: false };
const TRUST_ICONS = [ShieldCheck, Users, TrendingUp];

/** "ส่งข้อความถึงเรา" form + "เหตุผลที่ลูกค้าไว้วางใจเรา" */
export default function ContactForm() {
  const copy = useContactPage();
  const contactChannels = useGlobalContent();
  const c = copy.contact.form;
  const trust = copy.contact.trust;
  const { lang } = useT();

  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Fields, FormErrorCode>>>({});
  const [formError, setFormError] = useState<FormErrorCode | null>(null);
  const [sending, setSending] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const startedAt = useRef(0);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  useEffect(() => {
    if (ticket) resultRef.current?.focus();
  }, [ticket]);

  const set = <K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key as Fields]) setErrors((e) => ({ ...e, [key]: undefined }));
    if (formError) setFormError(null);
  };

  const msg = (code?: FormErrorCode) => (code ? copy.errors[code] : undefined);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
      const next = fieldErrors<Fields>(parsed.error);
      setErrors(next);
      const first = Object.keys(next)[0];
      if (first) document.getElementById(`contact-${first}`)?.focus();
      return;
    }
    setSending(true);
    setFormError(null);
    const result = await submitContact(parsed.data, { honeypot, startedAt: startedAt.current }, lang);
    setSending(false);
    if (result.ok) {
      setTicket(result.ticket);
      setValues(EMPTY);
    } else {
      setFormError(result.error);
    }
  }

  return (
    <SectionCard id="message" aria-labelledby="contact-form-title" className="scroll-mt-28">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-12">
        <div className="min-w-0">
          <Eyebrow>{c.eyebrow}</Eyebrow>
          <h2 id="contact-form-title" className="mt-3 font-kanit text-[clamp(1.6rem,3.2vw,2.5rem)] font-normal leading-tight text-[#17295e]">
            {c.title}
          </h2>
          <p className="mt-2 whitespace-pre-line font-sarabun text-[15px] leading-relaxed text-[#17295e]/70">{c.lead}</p>

          {ticket ? (
            <div
              ref={resultRef}
              tabIndex={-1}
              role="status"
              className="mt-7 rounded-2xl border border-[#C8A96A]/50 bg-[#FDFBF6] p-6 text-center focus:outline-none sm:p-8"
            >
              <CheckCircle2 aria-hidden className="mx-auto h-9 w-9 text-[#2E7D4F]" />
              <h3 className="mt-3 font-kanit text-xl text-[#17295e]">{c.successTitle}</h3>
              <p className="leading-relaxed mt-1 whitespace-pre-line font-sarabun text-[15px] text-[#17295e]/70">{c.successBody}</p>
              <p className="mt-4 font-inter text-2xl font-medium tracking-wider text-[#17295e]">{ticket}</p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <TrackNowButton reference={ticket} />
                <button type="button" onClick={() => setTicket(null)} className={ghostButton}>
                  {c.again}
                </button>
              </div>
            </div>
          ) : (
            <form noValidate onSubmit={onSubmit} className="relative mt-7 grid gap-4 sm:grid-cols-2">
              <Honeypot value={honeypot} onChange={setHoneypot} />

              {!submissionsConfigured && (
                <p className="leading-relaxed rounded-xl border border-[#C8A96A]/50 bg-[#FDFBF6] px-4 py-3 font-sarabun text-[15px] text-[#17295e]/80 sm:col-span-2">
                  {copy.errors.notConfigured}{" "}
                  <a href={`mailto:${contactChannels.email}`} className="font-medium text-[#17295e] underline underline-offset-2">
                    {contactChannels.email}
                  </a>{" "}
                  ·{" "}
                  <a href={telHref(contactChannels.phone)} className="font-medium text-[#17295e] underline underline-offset-2">
                    {contactChannels.phone}
                  </a>
                </p>
              )}

              <Field id="contact-name" label={c.name} required requiredLabel={copy.required} error={msg(errors.name)}>
                <input
                  {...fieldAria("contact-name", errors.name)}
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={LIMITS.name}
                  placeholder={c.namePh}
                  value={values.name}
                  onChange={(e) => set("name", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field id="contact-company" label={c.company} requiredLabel={copy.required} error={msg(errors.company)}>
                <input
                  {...fieldAria("contact-company", errors.company)}
                  type="text"
                  autoComplete="organization"
                  maxLength={LIMITS.company}
                  placeholder={c.companyPh}
                  value={values.company}
                  onChange={(e) => set("company", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field id="contact-email" label={c.email} required requiredLabel={copy.required} error={msg(errors.email)}>
                <input
                  {...fieldAria("contact-email", errors.email)}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  maxLength={LIMITS.email}
                  placeholder="name@company.com"
                  value={values.email}
                  onChange={(e) => set("email", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field id="contact-phone" label={c.phone} required requiredLabel={copy.required} error={msg(errors.phone)}>
                <input
                  {...fieldAria("contact-phone", errors.phone)}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  maxLength={LIMITS.phone}
                  placeholder="02 000 0000"
                  value={values.phone}
                  onChange={(e) => set("phone", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field id="contact-subject" label={c.subject} required requiredLabel={copy.required} error={msg(errors.subject)} className="sm:col-span-2">
                <select
                  {...fieldAria("contact-subject", errors.subject)}
                  required
                  value={values.subject}
                  onChange={(e) => set("subject", e.target.value)}
                  className={inputClass}
                >
                  <option value="">{c.subjectPh}</option>
                  {CONTACT_SUBJECTS.map((key, i) => (
                    <option key={key} value={key}>
                      {c.subjects[i]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="contact-message" label={c.message} required requiredLabel={copy.required} error={msg(errors.message)} className="sm:col-span-2">
                <textarea
                  {...fieldAria("contact-message", errors.message)}
                  required
                  rows={5}
                  maxLength={LIMITS.message}
                  placeholder={c.messagePh}
                  value={values.message}
                  onChange={(e) => set("message", e.target.value)}
                  className={`${inputClass} resize-y`}
                />
              </Field>

              <div className="sm:col-span-2">
                <label className="leading-relaxed flex items-start gap-3 font-sarabun text-[15px] text-[#17295e]/80">
                  <input
                    id="contact-consent"
                    type="checkbox"
                    required
                    aria-invalid={errors.consent ? true : undefined}
                    aria-describedby={errors.consent ? "contact-consent-error" : undefined}
                    checked={values.consent}
                    onChange={(e) => set("consent", e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#17295e]/30 accent-[#17295e]"
                  />
                  <span>
                    {c.consent} <span className="text-[#B4232A]" aria-hidden>*</span>
                  </span>
                </label>
                {errors.consent && (
                  <p id="contact-consent-error" role="alert" className="leading-relaxed mt-1.5 font-sarabun text-sm text-[#B4232A]">
                    {msg(errors.consent)}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                <button type="submit" disabled={sending} aria-busy={sending} className={primaryButton}>
                  <Send aria-hidden className="h-4 w-4" />
                  {sending ? c.sending : c.submit}
                </button>
                <p role="alert" className="leading-relaxed min-h-5 flex-1 font-sarabun text-[15px] text-[#B4232A]">
                  {formError && formError !== "notConfigured" ? copy.errors[formError] : formError === "notConfigured" ? copy.errors.notConfigured : ""}
                </p>
              </div>
            </form>
          )}
        </div>

        <aside aria-labelledby="contact-trust-title" className="self-start rounded-2xl border border-[#C8A96A]/35 bg-[#FDFBF6] p-6 sm:p-7">
          <span aria-hidden className="block h-px w-10 bg-[#C8A96A]" />
          <h2 id="contact-trust-title" className="mt-4 font-kanit text-xl text-[#17295e]">
            {trust.title}
          </h2>
          <ul className="mt-5 divide-y divide-[#17295e]/10">
            {trust.items.map((item, i) => {
              const Icon = TRUST_ICONS[i] ?? ShieldCheck;
              return (
                <li key={item.title} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F1E9D6] text-[#7D6532]">
                    <Icon aria-hidden className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-kanit text-base text-[#17295e]">{item.title}</h3>
                    <p className="mt-0.5 whitespace-pre-line font-sarabun text-[15px] leading-relaxed text-[#17295e]/70">{item.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <TrackLinkBox className="mt-6 !bg-white" />
        </aside>
      </div>
    </SectionCard>
  );
}
