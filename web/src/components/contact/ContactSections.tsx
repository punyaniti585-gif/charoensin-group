"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Lock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useContactCopy } from "@/i18n";
import { SITE_LINKS } from "@/data/site-links";
import { telHref } from "@/data/locations-data";
import { useGlobalContent } from "@/lib/global-content";
import { Eyebrow, PhotoCard, Reveal, goldButton } from "./shared";

const HERO_IMAGE = "/img/charoensin-building-hq.webp";
const BANNER_IMAGE = "/img/charoensin-group-entrance.webp";

/** Photo hero: "ติดต่อเรา" */
export function ContactHero() {
  const c = useContactCopy().contact.hero;
  return (
    <PhotoCard image={HERO_IMAGE} eager labelledBy="contact-hero-title">
      <div className="flex min-h-[18rem] flex-col items-center justify-end px-6 pb-10 pt-24 text-center sm:min-h-[24rem] sm:pb-14 lg:min-h-[28rem]">
        <Eyebrow light>{c.eyebrow}</Eyebrow>
        <h1 id="contact-hero-title" className="mt-4 font-kanit text-[clamp(2.4rem,6vw,4.5rem)] font-normal leading-[1.08] tracking-tight">
          {c.title}
        </h1>
        <p className="mt-4 max-w-2xl font-sarabun text-sm leading-relaxed text-white/80 sm:text-base">{c.lead}</p>
      </div>
    </PhotoCard>
  );
}

const cardClass =
  "group flex h-full min-w-0 flex-col rounded-2xl border border-[#C8A96A]/45 bg-white p-5 transition-colors hover:border-[#C8A96A] hover:bg-[#FDFBF6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96A] sm:p-6";

function ChannelIcon({ children }: { children: React.ReactNode }) {
  return <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F1E9D6] text-[#9A7B3C]">{children}</span>;
}

/** Four contact cards: phone, email, LINE Official, head office */
export function ContactChannels() {
  const c = useContactCopy().contact.channels;
  // Phone, fax, e-mail, hours, LINE and head office as edited in /admin/site-content, else the built-in ones
  const contactChannels = useGlobalContent();
  const label = "mt-4 font-sarabun text-xs text-[#111e46]/60";
  const main = "mt-1 font-kanit text-lg leading-snug text-[#111e46] break-words";
  const note = "mt-1 font-sarabun text-sm text-[#111e46]/65";

  return (
    <section aria-label={c.phone} className="grid gap-3 sm:grid-cols-2 sm:gap-5 xl:grid-cols-4">
      <Reveal>
        <a href={telHref(contactChannels.phone)} className={cardClass}>
          <ChannelIcon>
            <Phone aria-hidden className="h-5 w-5" />
          </ChannelIcon>
          <p className={label}>{c.phone}</p>
          <p className={`${main} font-inter`}>{contactChannels.phone}</p>
          {contactChannels.fax && (
            <p className={`${note} font-inter`}>
              {c.fax} {contactChannels.fax}
            </p>
          )}
          <p className={note}>{contactChannels.hours ?? c.hours}</p>
        </a>
      </Reveal>
      <Reveal delay={0.06}>
        <a href={`mailto:${contactChannels.email}`} className={cardClass}>
          <ChannelIcon>
            <Mail aria-hidden className="h-5 w-5" />
          </ChannelIcon>
          <p className={label}>{c.email}</p>
          <p className={`${main} font-inter text-[15px] sm:text-base`}>{contactChannels.email}</p>
          <p className={note}>{c.emailNote}</p>
        </a>
      </Reveal>
      <Reveal delay={0.12}>
        <a href={contactChannels.lineUrl} target="_blank" rel="noopener noreferrer" className={cardClass}>
          <ChannelIcon>
            <MessageCircle aria-hidden className="h-5 w-5" />
          </ChannelIcon>
          <p className={label}>{c.line}</p>
          <p className={`${main} font-inter`}>{contactChannels.line}</p>
          <p className={note}>{c.lineNote}</p>
        </a>
      </Reveal>
      <Reveal delay={0.18}>
        <a href={contactChannels.mapUrl} target="_blank" rel="noopener noreferrer" className={cardClass}>
          <ChannelIcon>
            <MapPin aria-hidden className="h-5 w-5" />
          </ChannelIcon>
          <p className={label}>{c.office}</p>
          <p className="mt-1 font-sarabun text-sm leading-relaxed text-[#111e46]">{contactChannels.address}</p>
          <p className="mt-auto inline-flex items-center gap-1.5 pt-2 font-kanit text-sm text-[#9A7B3C]">
            {c.viewMap}
            <ArrowRight aria-hidden className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </p>
        </a>
      </Reveal>
    </section>
  );
}

/** Photo banner linking to the separate whistleblowing page */
export function ComplaintBanner() {
  const c = useContactCopy().contact.banner;
  return (
    <PhotoCard image={BANNER_IMAGE} labelledBy="complaint-banner-title">
      <div className="flex flex-col items-center px-6 py-14 text-center sm:py-20">
        <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#C8A96A]/60 text-[#E2CB9A]">
          <Lock aria-hidden className="h-5 w-5" />
        </span>
        <h2 id="complaint-banner-title" className="mt-5 font-kanit text-[clamp(1.8rem,4vw,3rem)] font-normal leading-tight">
          {c.title}
        </h2>
        <p className="mt-3 max-w-xl font-sarabun text-sm leading-relaxed text-white/80 sm:text-base">{c.lead}</p>
        <Link href={SITE_LINKS.whistleblowing} className={`${goldButton} group mt-7`}>
          {c.cta}
          <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
    </PhotoCard>
  );
}
