/**
 * Internal routes used by the Navbar / menus. Always relative paths, so a
 * click stays inside the current deployment (localhost, every Vercel branch
 * preview, production) and Next.js <Link> navigates client-side.
 * Never put a full deployment URL (a preview or production domain) here.
 */
export const SITE_LINKS = {
  businesses: "/businesses/",
  foundation: "/foundation/",
  contact: "/contact/",
  whistleblowing: "/whistleblowing/",
  careers: "/careers/",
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
