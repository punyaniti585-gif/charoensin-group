"use client";

import { useEffect } from "react";

/**
 * Marks the JS session as booted after the first page has mounted.
 *
 * Mounted once in the root layout. Components that render later read
 * `window.__csgBooted` while rendering: `false` during the very first page
 * load / hydration (this effect has not run yet — child effects and renders
 * come first), `true` for anything mounted by client-side navigation
 * (Next.js <Link>). HeroStage uses it to skip the splash when the visitor
 * comes back to the home page from another page.
 */
export default function NavMemory() {
  useEffect(() => {
    (window as Window & { __csgBooted?: boolean }).__csgBooted = true;
  }, []);
  return null;
}
