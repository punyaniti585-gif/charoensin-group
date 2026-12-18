/** Absolute base of the public site (Open Graph images, robots.txt, sitemap.xml).
    Set NEXT_PUBLIC_SITE_URL per deployment (e.g. the final domain); falls back
    to the Vercel production URL. No trailing slash. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://charoensin-group.vercel.app").replace(/\/+$/, "");
