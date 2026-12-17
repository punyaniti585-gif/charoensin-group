import type { ReactNode } from "react";

/**
 * Line icon per business group (replaces the 01–05 numbers in the menus).
 * Inline SVG, `currentColor` stroke so the caller sets the gold / blue tone.
 */
const PATHS: Record<string, ReactNode> = {
  // Building (lucide Building2)
  "real-estate": (
    <>
      <path d="M6 22V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v18" />
      <path d="M2 22h20" />
      <path d="M10 7h4M10 11h4M10 15h4" />
      <path d="M9 22v-3h6v3" />
    </>
  ),
  // Work boot with a sole line
  "leather-footwear": (
    <>
      <path d="M5 3h6v8l2 1.5c1.2.8 3 1.3 5 1.8 1.7.4 2 1.2 2 2.2V19a1 1 0 0 1-1 1H5z" />
      <path d="M5 16h15" />
      <path d="M5 8h6" />
    </>
  ),
  // Stacked sheets (lucide Layers) = non-woven fabric
  "non-woven": (
    <>
      <path d="m12 3 9 4.5-9 4.5-9-4.5z" />
      <path d="m3 12 9 4.5 9-4.5" />
      <path d="m3 16.5 9 4.5 9-4.5" />
    </>
  ),
  // Lab flask (lucide FlaskConical)
  chemical: (
    <>
      <path d="M10 2v7.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V2" />
      <path d="M8.5 2h7" />
      <path d="M7 16h10" />
    </>
  ),
  // Mixed businesses (lucide LayoutGrid)
  other: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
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
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {shape}
    </svg>
  );
}
