"use client";

import { useMemo } from "react";
import { companyLocations, contactChannels, mapLinkUrl } from "@/data/locations-data";
import { useContactCopy } from "@/i18n";
import { useSiteContent } from "@/lib/site-content";

/* ==========================================================================
   Site-wide details edited in /admin/site-content (tab "ข้อมูลติดต่อและ
   ส่วนกลาง"): the main logo, the footer lines, the group's contact channels
   and the social links. Read by the Navbar, the menu overlay, the Footer,
   /contact and the foundation page's call to action.
   --------------------------------------------------------------------------
   Stored as site_contents rows of page 'global' (+ one site_media slot for
   the logo). Anything not edited keeps the value built into the code. Links,
   the e-mail address and phone numbers are checked again here before they
   are put into an href, so a bad row can never become a javascript: link.
   ========================================================================== */

export const GLOBAL_SLOT = { logo: "global/logo" };

export const HTTPS_RE = /^https:\/\/[^\s<>"']{4,500}$/;
export const EMAIL_RE = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;
export const PHONE_RE = /^\+?[0-9][0-9 ()\-]{4,28}$/;

const FACEBOOK = "https://www.facebook.com/CharoensinGroup/";

export const CONTACT_SLOT = { hero: "global/contact/hero", banner: "global/contact/banner" };
export const CONTACT_HERO_IMAGE = "/img/charoensin-building-hq.webp";
export const CONTACT_BANNER_IMAGE = "/img/charoensin-group-entrance.webp";
/** Footer lines that are the same in every language unless edited */
export const FOOTER_SLOGAN = "Today's Progress. Tomorrow's Greatness.";

/** Words of the contact form that can be edited (keys 'page.form.<name>') */
export const FORM_LABELS = [
  "eyebrow", "title", "lead", "name", "namePh", "company", "companyPh", "email", "phone", "subject", "subjectPh",
  "message", "messagePh", "consent", "submit", "successTitle", "successBody", "again",
] as const;

/** /contact texts and photos (keys 'page.*' and 'location.*' of page 'global') over the built-in dictionary */
export function useContactPage() {
  const base = useContactCopy();
  const site = useSiteContent();
  return useMemo(() => {
    const tx = (key: string, fallback: string) => site.text("global", key) ?? fallback;
    const image = (slot: string) => {
      const m = site.media(slot);
      return m && !m.video && !m.pdf ? m.url : undefined;
    };
    const c = base.contact;
    return {
      ...base,
      contact: {
        ...c,
        hero: { eyebrow: tx("page.hero.eyebrow", c.hero.eyebrow), title: tx("page.hero.title", c.hero.title), lead: tx("page.hero.lead", c.hero.lead) },
        locations: { ...c.locations, eyebrow: tx("page.locations.eyebrow", c.locations.eyebrow), title: tx("page.locations.title", c.locations.title), lead: tx("page.locations.lead", c.locations.lead) },
        form: {
          ...c.form,
          ...Object.fromEntries(FORM_LABELS.map((f) => [f, tx(`page.form.${f}`, c.form[f])])),
          // Only the words shown in the list change — the value sent with the form stays the fixed subject code
          subjects: c.form.subjects.map((s, i) => tx(`page.form.subject.${i + 1}`, s)),
        },
        trust: {
          title: tx("page.trust.title", c.trust.title),
          items: c.trust.items.map((it, i) => ({ title: tx(`page.trust.${i + 1}.title`, it.title), body: tx(`page.trust.${i + 1}.body`, it.body) })),
        },
        banner: { title: tx("page.banner.title", c.banner.title), lead: tx("page.banner.lead", c.banner.lead), cta: tx("page.banner.cta", c.banner.cta) },
      },
      heroImage: image(CONTACT_SLOT.hero) ?? CONTACT_HERO_IMAGE,
      bannerImage: image(CONTACT_SLOT.banner) ?? CONTACT_BANNER_IMAGE,
      /** Offices of the group companies with the address, phone and map link edited in the back office */
      locations: companyLocations.map((l) => {
        const phone = site.shared("global", `location.${l.id}.phone`);
        const map = site.shared("global", `location.${l.id}.mapUrl`);
        return {
          ...l,
          address: tx(`location.${l.id}.address`, l.address),
          phone: phone && PHONE_RE.test(phone) ? phone : l.phone,
          mapUrl: map && HTTPS_RE.test(map) ? map : undefined,
        };
      }),
    };
  }, [base, site]);
}

export function useGlobalContent() {
  const site = useSiteContent();

  return useMemo(() => {
    const shared = (key: string) => site.shared("global", key);
    const checked = (key: string, re: RegExp) => {
      const v = shared(key);
      return v && re.test(v) ? v : undefined;
    };
    /** Thai edit for Thai visitors; everyone else reads the English edit when there is one */
    const text = (key: string) => site.text("global", key) ?? (site.lang === "th" ? undefined : site.raw("global", key, "en"));
    const logo = site.media(GLOBAL_SLOT.logo);

    return {
      /** Uploaded main logo (Navbar and menu), else undefined */
      logo: logo && !logo.video && !logo.pdf ? logo.url : undefined,
      phone: checked("contact.phone", PHONE_RE) ?? contactChannels.phone,
      fax: checked("contact.fax", PHONE_RE),
      email: checked("contact.email", EMAIL_RE) ?? contactChannels.email,
      /** Opening hours as edited, else undefined (the page then uses its translated built-in line) */
      hours: text("contact.hours"),
      address: text("contact.address") ?? contactChannels.headOffice.address,
      mapUrl: checked("contact.mapUrl", HTTPS_RE) ?? mapLinkUrl(contactChannels.headOffice.mapQuery),
      line: shared("contact.line") ?? contactChannels.line,
      lineUrl: checked("contact.lineUrl", HTTPS_RE) ?? contactChannels.lineUrl,
      social: {
        facebook: checked("social.facebook", HTTPS_RE) ?? FACEBOOK,
        instagram: checked("social.instagram", HTTPS_RE),
        youtube: checked("social.youtube", HTTPS_RE),
        linkedin: checked("social.linkedin", HTTPS_RE),
      },
      footer: {
        tagline: text("footer.tagline"),
        established: text("footer.established"),
        /** Company name of the copyright line */
        name: shared("footer.name"),
        slogan: shared("footer.slogan") ?? FOOTER_SLOGAN,
        /** Right-hand line of the bottom bar (undefined = the built-in line) */
        note: text("footer.note"),
      },
    };
  }, [site]);
}
