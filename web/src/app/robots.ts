import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

// Static export: written once at build time as /robots.txt
export const dynamic = "force-static";

/* Crawlers stay out of the back office and the staff e-service area. This is
   a request to well-behaved robots, not access control: /admin is protected
   by Supabase Auth + row level security, and both areas also send
   "X-Robots-Tag: noindex" (vercel.json). Pages that are public but should not
   be listed (/track, /news/view, /careers/view) carry a noindex meta tag and
   are deliberately NOT disallowed here, so robots can read that tag. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin/", "/eservice/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
