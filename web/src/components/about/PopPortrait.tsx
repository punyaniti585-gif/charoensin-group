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

export default function PopPortrait({
  src,
  alt,
  className = "w-32",
  sizes = "160px",
  eager = false,
  lift = false,
}: {
  src: string;
  alt: string;
  /** width utility (height follows the 1 : 1.38 ratio) */
  className?: string;
  sizes?: string;
  eager?: boolean;
  /** hover / active: the figure rises 6px (transform only), as on V.3 */
  lift?: boolean;
}) {
  return (
    <div className={`relative shrink-0 aspect-[1/1.38] ${className}`}>
      <div aria-hidden className="absolute inset-x-0 bottom-0 aspect-square rounded-full bg-[#DDD4C4]" />
      <Image
        src={popSrc(src)}
        alt={alt}
        fill
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        className={`object-contain object-bottom transition-transform duration-[600ms] ease-[cubic-bezier(.33,0,0,1)] motion-reduce:transition-none ${
          lift ? "-translate-y-1.5" : "translate-y-0"
        }`}
      />
    </div>
  );
}
