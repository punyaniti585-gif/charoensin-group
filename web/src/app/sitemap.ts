import type { MetadataRoute } from "next";
import { getAllCompanies } from "@/data/businesses-data";
import { getAllNews } from "@/data/news-data";
import { SITE_URL } from "@/lib/site-url";

// Static export: written once at build time as /sitemap.xml
export const dynamic = "force-static";

/** Public, indexable pages only — never /admin, /eservice, /track or the ?slug= viewer pages */
const PAGES = ["/", "/about/", "/businesses/", "/foundation/", "/news/", "/careers/", "/contact/", "/downloads/", "/whistleblowing/"];

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    ...PAGES,
    ...getAllCompanies().map(({ company }) => `/businesses/${company.slug}/`),
    ...getAllNews().map((n) => `/news/${n.slug}/`),
  ];
  return paths.map((path) => ({ url: `${SITE_URL}${path}` }));
}
