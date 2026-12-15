"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronLeft, Copy, Lock, Mail, Send, UserRound } from "lucide-react";
import { useContactCopy, useT, fill } from "@/i18n";
import { SITE_LINKS } from "@/data/site-links";
import { TrackLinkBox, TrackNowButton } from "@/components/track/TrackLinks";
import { getAllCompanies } from "@/data/businesses-data";
import { whistleblowingOwner } from "@/data/locations-data";
import {
  COMPLAINT_TYPES,
  LIMITS,
  complaintErrors,
  complaintSchema,
  submissionsConfigured,
  submitComplaint,
  type ComplaintInput,
  type FormErrorCode,
} from "@/lib/submissions";
import {
  Eyebrow,
  Field,
  Honeypot,
  PhotoCard,
  Reveal,
  SectionCard,
  fieldAria,
  ghostButton,
  inputClass,
  primaryButton,
} from "@/components/contact/shared";

const HERO_IMAGE = "/img/charoensin-group-entrance.webp";
/** Stored as the related company when the report is about the group office */
const GROUP_VALUE = "กลุ่มบริษัทเจริญสิน (ส่วนกลาง)";

type Fields = keyof ComplaintInput;

/** Which fields each step validates */
const STEP_FIELDS: Fields[][] = [
  ["type", "company"],
  ["anonymous", "firstName", "lastName", "email", "phone"],
  ["eventDate", "place", "details"],
  ["confirmTruth", "consent"],
];

const EMPTY = {
  type: "",
  company: "",
  anonymous: true,
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  eventDate: "",
  place: "",
  details: "",
  confirmTruth: false,
  consent: false,
};

export function WhistleHero() {
  const c = useContactCopy().whistle.hero;
  return (
    <PhotoCard image={HERO_IMAGE} eager labelledBy="whistle-hero-title">
      <Link
        href={SITE_LINKS.contact}
        className="absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-full font-kanit text-sm text-white/85 transition-colors hover:text-[#E2CB9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] sm:left-8 sm:top-7"
      >
        <ChevronLeft aria-hidden className="h-4 w-4" />
        {c.back}
      </Link>
      <div className="flex min-h-[16rem] flex-col items-center justify-end px-6 pb-10 pt-24 text-center sm:min-h-[21rem] sm:pb-14">
        <Eyebrow light>{c.eyebrow}</Eyebrow>
        <h1 id="whistle-hero-title" className="mt-4 font-kanit text-[clamp(2.2rem,5.4vw,4rem)] font-normal leading-[1.08] tracking-tight">
          {c.title}
        </h1>
        <p className="mt-4 max-w-2xl font-sarabun text-[17px] sm:text-lg leading-relaxed text-white/80">{c.lead}</p>
      </div>
    </PhotoCard>
  );
}

function Stepper({ steps, current, done }: { steps: string[]; current: number; done: boolean }) {
  return (
    <ol className="mt-6 flex">
      {steps.map((label, i) => {
        const reached = done || i <= current;
        const complete = done || i < current;
        return (
          <li key={label} aria-current={!done && i === current ? "step" : undefined} className="relative flex-1 text-center">
            {i > 0 && <span aria-hidden className={`absolute right-1/2 top-4 h-px w-full ${reached ? "bg-[#17295e]" : "bg-[#C8A96A]/50"}`} />}
            <span
              className={`relative z-10 mx-auto flex h-8 w-8 items-center justify-center rounded-full border font-inter text-sm ${
                reached ? "border-[#17295e] bg-[#17295e] text-white" : "border-[#C8A96A] bg-white text-[#7D6532]"
              }`}
            >
              {complete ? <Check aria-hidden className="h-4 w-4" /> : i + 1}
            </span>
            <span className={`mt-2 block px-1 font-kanit text-sm leading-tight sm:text-sm ${reached ? "text-[#17295e]" : "text-[#17295e]/70"}`}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Check2({
  id,
  checked,
  onChange,
  label,
  error,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  error?: string;
}) {
  return (
    <div>
      <label className="leading-relaxed flex items-start gap-3 font-sarabun text-[15px] text-[#17295e]/85">
        <input
          id={id}
          type="checkbox"
          required
          checked={checked}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[#17295e]"
        />
        <span>
          {label} <span aria-hidden className="text-[#B4232A]">*</span>
        </span>
      </label>
      {error && (
        <p id={`${id}-error`} role="alert" className="leading-relaxed mt-1.5 font-sarabun text-sm text-[#B4232A]">
          {error}
        </p>
      )}
    </div>
  );
}

/** 4-step report form + responsible person + Ticket ID panel */
export function WhistleForm() {
  const copy = useContactCopy();
  const c = copy.whistle;
  const { lang, name } = useT();

  const [step, setStep] = useState(0);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Fields, FormErrorCode>>>({});
  const [formError, setFormError] = useState<FormErrorCode | null>(null);
  const [sending, setSending] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const startedAt = useRef(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  // Move focus to the step heading when the step (or the result) changes
  useEffect(() => {
    if (moved.current) headingRef.current?.focus();
  }, [step, ticket]);

  const companies = useMemo(() => getAllCompanies().map((e) => e.company), []);
  const msg = (code?: FormErrorCode) => (code ? copy.errors[code] : undefined);

  const set = <K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key as Fields]) setErrors((e) => ({ ...e, [key]: undefined }));
    if (formError) setFormError(null);
  };

  /** Validate the whole form, keep only this step's errors */
  function stepErrors(index: number) {
    const all = complaintErrors(values);
    const out: Partial<Record<Fields, FormErrorCode>> = {};
    for (const f of STEP_FIELDS[index]) if (all[f]) out[f] = all[f];
    return out;
  }

  function go(to: number) {
    moved.current = true;
    setErrors({});
    setFormError(null);
    setStep(to);
  }

  function next() {
    const found = stepErrors(step);
    if (Object.keys(found).length) {
      setErrors(found);
      document.getElementById(`wb-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    go(step + 1);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    if (step < 3) return next();
    const all = complaintErrors(values);
    const parsed = complaintSchema.safeParse(values);
    if (Object.keys(all).length || !parsed.success) {
      setErrors(all);
      const bad = STEP_FIELDS.findIndex((fields) => fields.some((f) => all[f]));
      if (bad >= 0 && bad !== step) {
        moved.current = true;
        setStep(bad);
      }
      return;
    }
    setSending(true);
    setFormError(null);
    const result = await submitComplaint(parsed.data, { honeypot, startedAt: startedAt.current }, lang);
    setSending(false);
    if (result.ok) {
      moved.current = true;
      setTicket(result.ticket);
      setValues(EMPTY);
    } else {
      setFormError(result.error);
    }
  }

  function restart() {
    moved.current = true;
    setTicket(null);
    setCopied(false);
    setStep(0);
    startedAt.current = Date.now();
  }

  async function copyTicket() {
    if (!ticket) return;
    try {
      await navigator.clipboard.writeText(ticket);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const typeLabel = values.type ? c.types[COMPLAINT_TYPES.indexOf(values.type as (typeof COMPLAINT_TYPES)[number])] : c.notProvided;
  const companyLabel =
    values.company === GROUP_VALUE
      ? c.companyGroup
      : values.company
        ? name(values.company, companies.find((x) => x.nameTh === values.company)?.nameEn)
        : c.companyNone;
  const review: [string, string][] = [
    [c.type, typeLabel],
    [c.company, companyLabel],
    [
      c.identity,
      values.anonymous
        ? c.anonymous
        : [[values.firstName, values.lastName].filter(Boolean).join(" "), values.email, values.phone].filter(Boolean).join(" · "),
    ],
    [c.date, values.eventDate || c.notProvided],
    [c.place, values.place || c.notProvided],
    [c.details, values.details],
  ];

  return (
    <SectionCard id="report" aria-labelledby="whistle-form-title" className="scroll-mt-28">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-12">
        {/* ---------------- Form ---------------- */}
        <div className="min-w-0">
          <Eyebrow>{c.formEyebrow}</Eyebrow>
          <h2
            id="whistle-form-title"
            ref={headingRef}
            tabIndex={-1}
            className="mt-3 font-kanit text-[clamp(1.5rem,3vw,2.25rem)] font-normal leading-tight text-[#17295e] focus:outline-none"
          >
            {ticket ? c.success.title : c.headings[step]}
          </h2>
          {!ticket && <p className="leading-relaxed mt-1 font-sarabun text-[15px] text-[#17295e]/70">{fill(c.stepOf, { n: step + 1, total: c.steps.length })}</p>}

          <Stepper steps={c.steps} current={step} done={Boolean(ticket)} />

          {ticket ? (
            <div role="status" className="mt-8 rounded-2xl border border-[#C8A96A]/50 bg-[#FDFBF6] p-6 text-center sm:p-8">
              <CheckCircle2 aria-hidden className="mx-auto h-9 w-9 text-[#2E7D4F]" />
              <p className="mt-3 font-sarabun text-[15px] leading-relaxed text-[#17295e]/75">{c.success.body}</p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <TrackNowButton reference={ticket} />
                <button type="button" onClick={restart} className={ghostButton}>
                  {c.success.again}
                </button>
              </div>
            </div>
          ) : (
            <form noValidate onSubmit={onSubmit} className="relative mt-8">
              <Honeypot value={honeypot} onChange={setHoneypot} />

              {!submissionsConfigured && (
                <p className="leading-relaxed mb-5 rounded-xl border border-[#C8A96A]/50 bg-[#FDFBF6] px-4 py-3 font-sarabun text-[15px] text-[#17295e]/80">
                  {copy.errors.notConfigured}{" "}
                  <a href={`mailto:${whistleblowingOwner.emails[0]}`} className="font-medium text-[#17295e] underline underline-offset-2">
                    {whistleblowingOwner.emails[0]}
                  </a>
                </p>
              )}

              <div className="min-h-[15rem]">
                {step === 0 && (
                  <div className="grid gap-4">
                    <Field id="wb-type" label={c.type} required requiredLabel={copy.required} error={msg(errors.type)}>
                      <select {...fieldAria("wb-type", errors.type)} required value={values.type} onChange={(e) => set("type", e.target.value)} className={inputClass}>
                        <option value="">{c.typePh}</option>
                        {COMPLAINT_TYPES.map((key, i) => (
                          <option key={key} value={key}>
                            {c.types[i]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field id="wb-company" label={c.company} requiredLabel={copy.required} error={msg(errors.company)}>
                      <select {...fieldAria("wb-company", errors.company)} value={values.company} onChange={(e) => set("company", e.target.value)} className={inputClass}>
                        <option value="">{c.companyNone}</option>
                        <option value={GROUP_VALUE}>{c.companyGroup}</option>
                        {companies.map((co) => (
                          <option key={co.id} value={co.nameTh}>
                            {name(co.nameTh, co.nameEn)}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                )}

                {step === 1 && (
                  <fieldset>
                    <legend className="font-kanit text-sm text-[#17295e]">{c.identity}</legend>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {([true, false] as const).map((anon) => {
                        const active = values.anonymous === anon;
                        return (
                          <label
                            key={String(anon)}
                            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                              active ? "border-[#C8A96A] bg-[#FAF3E3]" : "border-[#17295e]/15 bg-white hover:bg-[#FAF8F3]"
                            }`}
                          >
                            <input
                              id={anon ? "wb-anonymous" : "wb-identified"}
                              type="radio"
                              name="wb-identity"
                              checked={active}
                              onChange={() => set("anonymous", anon)}
                              className="mt-1 h-4 w-4 shrink-0 accent-[#17295e]"
                            />
                            <span>
                              <span className="block font-kanit text-[15px] text-[#17295e]">{anon ? c.anonymous : c.identified}</span>
                              <span className="mt-1 block font-sarabun text-sm leading-relaxed text-[#17295e]/70">{anon ? c.anonymousNote : c.identifiedNote}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    {!values.anonymous && (
                      <div className="mt-5 grid gap-4 sm:grid-cols-2">
                        <Field id="wb-firstName" label={c.firstName} required requiredLabel={copy.required} error={msg(errors.firstName)}>
                          <input
                            {...fieldAria("wb-firstName", errors.firstName)}
                            type="text"
                            autoComplete="given-name"
                            maxLength={LIMITS.name}
                            value={values.firstName}
                            onChange={(e) => set("firstName", e.target.value)}
                            className={inputClass}
                          />
                        </Field>
                        <Field id="wb-lastName" label={c.lastName} requiredLabel={copy.required} error={msg(errors.lastName)}>
                          <input
                            {...fieldAria("wb-lastName", errors.lastName)}
                            type="text"
                            autoComplete="family-name"
                            maxLength={LIMITS.name}
                            value={values.lastName}
                            onChange={(e) => set("lastName", e.target.value)}
                            className={inputClass}
                          />
                        </Field>
                        <Field id="wb-email" label={c.email} requiredLabel={copy.required} error={msg(errors.email)} hint={c.contactHint}>
                          <input
                            {...fieldAria("wb-email", errors.email, true)}
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            maxLength={LIMITS.email}
                            placeholder="name@company.com"
                            value={values.email}
                            onChange={(e) => set("email", e.target.value)}
                            className={inputClass}
                          />
                        </Field>
                        <Field id="wb-phone" label={c.phone} requiredLabel={copy.required} error={msg(errors.phone)}>
                          <input
                            {...fieldAria("wb-phone", errors.phone)}
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            maxLength={LIMITS.phone}
                            placeholder="08 0000 0000"
                            value={values.phone}
                            onChange={(e) => set("phone", e.target.value)}
                            className={inputClass}
                          />
                        </Field>
                      </div>
                    )}
                  </fieldset>
                )}

                {step === 2 && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="wb-eventDate" label={c.date} requiredLabel={copy.required} error={msg(errors.eventDate)}>
                      <input
                        {...fieldAria("wb-eventDate", errors.eventDate)}
                        type="date"
                        value={values.eventDate}
                        onChange={(e) => set("eventDate", e.target.value)}
                        className={inputClass}
                      />
                    </Field>
                    <Field id="wb-place" label={c.place} requiredLabel={copy.required} error={msg(errors.place)}>
                      <input
                        {...fieldAria("wb-place", errors.place)}
                        type="text"
                        maxLength={LIMITS.place}
                        placeholder={c.placePh}
                        value={values.place}
                        onChange={(e) => set("place", e.target.value)}
                        className={inputClass}
                      />
                    </Field>
                    <Field id="wb-details" label={c.details} required requiredLabel={copy.required} error={msg(errors.details)} className="sm:col-span-2">
                      <textarea
                        {...fieldAria("wb-details", errors.details)}
                        required
                        rows={7}
                        maxLength={LIMITS.details}
                        placeholder={c.detailsPh}
                        value={values.details}
                        onChange={(e) => set("details", e.target.value)}
                        className={`${inputClass} resize-y`}
                      />
                    </Field>
                  </div>
                )}

                {step === 3 && (
                  <div className="grid gap-5">
                    <dl className="divide-y divide-[#17295e]/10 rounded-2xl border border-[#17295e]/10 bg-[#FDFBF6] px-5">
                      {review.map(([label, value]) => (
                        <div key={label} className="grid gap-1 py-3 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
                          <dt className="font-kanit text-sm text-[#17295e]/70">{label}</dt>
                          <dd className="leading-relaxed whitespace-pre-wrap break-words font-sarabun text-[15px] text-[#17295e]">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <Check2 id="wb-confirmTruth" checked={values.confirmTruth} onChange={(v) => set("confirmTruth", v)} label={c.confirmTruth} error={msg(errors.confirmTruth)} />
                    <Check2 id="wb-consent" checked={values.consent} onChange={(v) => set("consent", v)} label={c.consent} error={msg(errors.consent)} />
                  </div>
                )}
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-end gap-3">
                <p role="alert" className="leading-relaxed min-h-5 flex-1 basis-full font-sarabun text-[15px] text-[#B4232A] sm:basis-0">
                  {formError ? copy.errors[formError] : ""}
                </p>
                {step > 0 && (
                  <button type="button" onClick={() => go(step - 1)} disabled={sending} className={ghostButton}>
                    <ArrowLeft aria-hidden className="h-4 w-4" />
                    {c.back}
                  </button>
                )}
                {step < 3 ? (
                  <button type="submit" className={primaryButton}>
                    {c.next}
                    <ArrowRight aria-hidden className="h-4 w-4" />
                  </button>
                ) : (
                  <button type="submit" disabled={sending} aria-busy={sending} className={primaryButton}>
                    <Send aria-hidden className="h-4 w-4" />
                    {sending ? c.sending : c.submit}
                  </button>
                )}
              </div>
            </form>
          )}
        </div>

        {/* ---------------- Owner + ticket ---------------- */}
        <aside className="grid gap-4 self-start">
          <div className="rounded-2xl border border-[#C8A96A]/35 bg-[#FDFBF6] p-6">
            <div className="flex items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F1E9D6] text-[#7D6532]">
                <UserRound aria-hidden className="h-5 w-5" />
              </span>
              <div>
                <p className="leading-relaxed font-sarabun text-sm text-[#17295e]/70">{c.owner.label}</p>
                <p className="font-kanit text-lg text-[#17295e]">{c.owner.name}</p>
              </div>
            </div>
            <p className="leading-relaxed mt-3 font-sarabun text-[15px] text-[#17295e]/70">{c.owner.role}</p>
            <ul className="mt-4 grid gap-2 border-t border-[#17295e]/10 pt-4">
              {whistleblowingOwner.emails.map((address) => (
                <li key={address}>
                  <a href={`mailto:${address}`} className="inline-flex items-center gap-2 break-all font-inter text-sm text-[#17295e] hover:text-[#7D6532]">
                    <Mail aria-hidden className="h-4 w-4 shrink-0 text-[#7D6532]" />
                    {address}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div aria-live="polite" className="rounded-2xl border border-dashed border-[#C8A96A] bg-white p-6 text-center">
            {ticket ? (
              <>
                <p className="leading-relaxed font-sarabun text-sm text-[#17295e]/70">{c.ticket.yours}</p>
                <p className="mt-2 break-all font-inter text-2xl font-medium tracking-wider text-[#17295e]">{ticket}</p>
                <button type="button" onClick={copyTicket} className={`${ghostButton} mt-4 px-5 py-2 text-sm`}>
                  {copied ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />}
                  {copied ? c.ticket.copied : c.ticket.copy}
                </button>
                <p className="leading-relaxed mt-3 font-sarabun text-sm text-[#17295e]/70">{c.ticket.keep}</p>
              </>
            ) : (
              <>
                <Lock aria-hidden className="mx-auto h-5 w-5 text-[#7D6532]" />
                <p className="leading-relaxed mt-2 font-sarabun text-[15px] text-[#17295e]/70">{c.ticket.waiting}</p>
              </>
            )}
          </div>

          <TrackLinkBox />
        </aside>
      </div>
    </SectionCard>
  );
}

/** "What happens next" — 4 process cards */
export function WhistleProcess() {
  const c = useContactCopy().whistle;
  return (
    <SectionCard aria-labelledby="whistle-process-title">
      <h2 id="whistle-process-title" className="font-kanit text-xl text-[#17295e] sm:text-2xl">
        {c.processTitle}
      </h2>
      <ol className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-5 xl:grid-cols-4">
        {c.process.map((p, i) => (
          <li key={p.title}>
            <Reveal delay={i * 0.06} className="h-full">
              <div className="h-full rounded-2xl border border-[#C8A96A]/35 bg-[#FDFBF6] p-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#17295e] font-inter text-sm text-white">{i + 1}</span>
                <h3 className="mt-4 font-kanit text-lg text-[#17295e]">{p.title}</h3>
                <p className="mt-1 font-sarabun text-[15px] leading-relaxed text-[#17295e]/70">{p.body}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </SectionCard>
  );
}
