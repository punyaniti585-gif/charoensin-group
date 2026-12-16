import React from "react";
import Image from "next/image";

/* Pop-out circle portrait (V.3 proportions): a beige disc behind a
   background-removed photo. The disc is the designer's circle from the V.3
   photo itself (the curve the suit is clipped by), so its top edge sits at
   about ear level, the head and hair rise above it and the shoulders end on
   its lower curve.
   Cut-outs in /img/about/pop/ come from scripts/pop-portraits.cjs:
   width = disc Ø, height = 1.38 × width, disc flush with the bottom — one
   layout fits every portrait. No blend modes or colour filters. */

/** /img/about/b1.webp → /img/about/pop/b1.webp */
export const popSrc = (src: string) => src.replace(/\/img\/about\/([^/]+)$/, "/img/about/pop/$1");

/* Clip for the figure: everything above the disc's centre (so the head and
   hair can still rise above the disc) plus the disc itself (so the suit always
   ends on the disc's lower curve). The disc's centre sits at 0.88 / 1.38 ≈ 64%
   of the box height; the disc is 1 / 1.38 ≈ 72.5% of it. */
const FIGURE_MASK =
  "linear-gradient(#000 0 0) top / 100% 64% no-repeat, radial-gradient(circle closest-side, #000 99%, transparent 100%) bottom / 100% 72.5% no-repeat";

export default function PopPortrait({
  src,
  alt,
  className = "w-32",
  sizes = "160px",
  eager = false,
  active = false,
}: {
  src: string;
  alt: string;
  /** width utility (height follows the 1 : 1.38 ratio) */
  className?: string;
  sizes?: string;
  eager?: boolean;
  /** hover / focus: the figure zooms 4% from its base inside the clip and a
      gold ring fades in around the disc (transform + opacity only) */
  active?: boolean;
}) {
  return (
    <div className={`relative shrink-0 aspect-[1/1.38] ${className}`}>
      <div aria-hidden className="absolute inset-x-0 bottom-0 aspect-square rounded-full bg-[#DDD4C4]" />
      <div className="absolute inset-0" style={{ maskImage: FIGURE_MASK, WebkitMaskImage: FIGURE_MASK }}>
        <Image
          src={popSrc(src)}
          alt={alt}
          fill
          sizes={sizes}
          loading={eager ? "eager" : "lazy"}
          className={`origin-bottom object-contain object-bottom transition-transform duration-[600ms] ease-[cubic-bezier(.33,0,0,1)] motion-reduce:scale-100 motion-reduce:transition-none ${
            active ? "scale-[1.04]" : "scale-100"
          }`}
        />
      </div>
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 bottom-0 aspect-square rounded-full shadow-[0_0_0_2px_#C8A96A,0_0_0_6px_rgba(200,169,106,0.18)] transition-opacity duration-500 ${
          active ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
