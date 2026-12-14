import type { ReactNode } from "react";

/**
 * Line icon per business group (replaces the 01–05 numbers in the menus).
 * Inline SVG, `currentColor` stroke so the caller sets the gold / blue tone.
 */
const PATHS: Record<string, ReactNode> = {
  // Building
  "real-estate": (
    <>
      <path d="M4 21V5.5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1V21" />
      <path d="M14 10h5a1 1 0 0 1 1 1v10" />
      <path d="M2.5 21h19" />
      <path d="M8 8.5h2M8 12h2M8 15.5h2" />
    </>
  ),
  // Safety shoe with a shield mark
  "leather-footwear": (
    <>
      <path d="M3 17.5V9.2l3.6 1.1c1.5.5 2.8 1.6 3.6 3l.4.7 5 1.2c2.6.6 4.4 1.6 4.4 3.3V19H3z" />
      <path d="M3 19h18" />
      <path d="M13.5 6.2l2-.9 2 .9v1.9c0 1.2-.8 2.1-2 2.6-1.2-.5-2-1.4-2-2.6z" />
    </>
  ),
  // Fibre / fabric roll
  "non-woven": (
    <>
      <ellipse cx="6.5" cy="12" rx="3" ry="7" />
      <path d="M6.5 5h11a3 7 0 0 1 0 14h-11" />
      <ellipse cx="6.5" cy="12" rx="1" ry="2.6" />
      <path d="M12 8.5c2 1 3.5 1 6 0M12 15.5c2-1 3.5-1 6 0" />
    </>
  ),
  // Lab flask
  chemical: (
    <>
      <path d="M9.5 3h5" />
      <path d="M10.5 3v6.2L4.6 18.6A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.4-2.4L13.5 9.2V3" />
      <path d="M7.6 15h8.8" />
      <circle cx="10.5" cy="17.5" r=".6" />
      <circle cx="14" cy="16.8" r=".6" />
    </>
  ),
  // Network / nodes
  other: (
    <>
      <circle cx="12" cy="12" r="2.6" />
      <circle cx="5" cy="5.5" r="1.8" />
      <circle cx="19" cy="5.5" r="1.8" />
      <circle cx="5" cy="18.5" r="1.8" />
      <circle cx="19" cy="18.5" r="1.8" />
      <path d="M6.3 6.8l3.6 3.6M17.7 6.8l-3.6 3.6M6.3 17.2l3.6-3.6M17.7 17.2l-3.6-3.6" />
    </>
  ),
};

export default function GroupIcon({ groupKey, className = "h-4 w-4" }: { groupKey: string; className?: string }) {
  const shape = PATHS[groupKey] ?? PATHS.other;
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {shape}
    </svg>
  );
}
