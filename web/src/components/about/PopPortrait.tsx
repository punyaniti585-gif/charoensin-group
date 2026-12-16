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
  zoom = false,
}: {
  src: string;
  alt: string;
  /** width utility (height follows the 1 : 1.38 ratio) */
  className?: string;
  sizes?: string;
  eager?: boolean;
  /** inside a `group` card: on hover / keyboard focus the whole portrait
      (disc + figure together) zooms 5% in place — no translate, no clip, no
      ring, so nothing moves relative to anything else */
  zoom?: boolean;
}) {
  return (
    <div
      className={`relative shrink-0 aspect-[1/1.38] ${
        zoom
          ? "origin-bottom transition-transform duration-300 ease-out group-hover:scale-105 group-focus-visible:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-focus-visible:scale-100"
          : ""
      } ${className}`}
    >
      <div aria-hidden className="absolute inset-x-0 bottom-0 aspect-square rounded-full bg-[#DDD4C4]" />
      <Image
        src={popSrc(src)}
        alt={alt}
        fill
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        className="h-full w-full object-contain object-bottom"
      />
    </div>
  );
}
