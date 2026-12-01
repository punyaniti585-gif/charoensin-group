/**
 * Cross-deployment links used by the Navbar / menus.
 * These are Vercel preview URLs for now — replace with the permanent domain
 * here (one place) once it is ready.
 */
export const SITE_LINKS = {
  businesses: "https://charoensin-group-q285qjmhl-src8aaa.vercel.app/businesses/",
  foundation: "https://charoensin-group-qx5hb0j20-src8aaa.vercel.app/foundation/",
} as const;

/**
 * Businesses page link. `company` opens that company's tab (read by
 * BusinessChapter from `?company=`), `group` scrolls to its group section.
 */
export function businessesLink({ company, group }: { company?: string; group?: string } = {}): string {
  const q = company ? `?company=${encodeURIComponent(company)}` : "";
  const h = group ? `#${group}` : "";
  return `${SITE_LINKS.businesses}${q}${h}`;
}
