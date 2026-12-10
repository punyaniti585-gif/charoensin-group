"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useReducedMotion } from "framer-motion";
import type { NewsItem } from "@/data/news-data";
import { useT } from "@/i18n";

/**
 * Featured cover: the story's MP4 as a muted autoplay loop over its cover
 * image. The image is always rendered underneath, so it shows while the clip
 * buffers, if the file fails (the video unmounts on error), and for visitors
 * who prefer reduced motion (the clip is paused on its first frame).
 * Fills its positioned parent; zooms to 105% when an ancestor `.group` is hovered.
 */
export default function FeaturedMedia({ item, sizes, eager = false }: { item: NewsItem; sizes: string; eager?: boolean }) {
  const reduce = useReducedMotion();
  const { t } = useT();
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (reduce) v.pause();
    else v.play().catch(() => {});
  }, [reduce]);

  return (
    <div className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-105">
      <Image src={item.image} alt={t(item.title)} fill loading={eager ? "eager" : "lazy"} sizes={sizes} className="object-cover" />
      {item.video && !failed && (
        <video
          ref={ref}
          src={item.video}
          poster={item.image}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  );
}
