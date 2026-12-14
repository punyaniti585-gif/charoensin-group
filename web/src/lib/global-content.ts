"use client";

import { useMemo } from "react";
import { contactChannels, mapLinkUrl } from "@/data/locations-data";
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
      },
    };
  }, [site]);
}
