import type { ActivityShot } from "@/data/foundation-data";

/** One activity photo in its crop (object-position + zoom). Fills its parent. */
export default function ShotImage({ shot, alt = "", className = "" }: { shot: ActivityShot; alt?: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={shot.src}
      alt={alt}
      draggable={false}
      decoding="async"
      style={{ objectPosition: shot.pos, transform: shot.zoom !== 1 ? `scale(${shot.zoom})` : undefined, transformOrigin: shot.pos }}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
