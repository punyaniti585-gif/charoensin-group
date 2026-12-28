"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { MotionConfig, motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowDown } from "lucide-react";
import { aboutHeroData } from "@/data/about-data";
import { useT } from "@/i18n";
import { ABOUT_HERO_IMAGE, ABOUT_HERO_IMAGE_SMALL, useAboutContent } from "@/lib/about-content";
import "./about.css";

/* ==========================================================================
   /about hero: text left, isometric Charoensin Building right
   --------------------------------------------------------------------------
   • Entrance (once): headline → sub-headline → two jump buttons slide up on
     the left; the building fades and scales in on the right, then the five
     logo cards pop up one after another.
   • After that: the building and cards float slowly (CSS, about.css) and,
     with a mouse on desktop, the building tilts a few degrees while the
     cards drift a little further than it; the card under the mouse also
     tilts and grows a little, with a softer shadow.
   • Scrolling away: the building leaves slower than the text and settles
     from 1.0 to 0.96.
   • Entrance, scroll, float, tilt and hover each sit on their own element, so no two
     of them write the same transform. Transform / opacity only.
   • Phones and tablets: one column, cards in a grid under the building.
   • prefers-reduced-motion: no float, tilt, slide or scale (plain fade).
   ========================================================================== */

const ease = [0.22, 1, 0.36, 1] as const;

const HIGHLIGHT = "90 ปี";

/** Logo cards. `size` evens out the logos by eye (wide wordmarks lower, the
    square one taller); `at` is the card's place around the building (lg+). */
const LOGOS = [
  { id: "csg", name: "กลุ่มบริษัทเจริญสิน", href: "/businesses", src: "/img/csg-logo.png", w: 1490, h: 351, size: "h-7 lg:h-8", at: "lg:left-[-3%] lg:top-[9%]" },
  { id: "tws", name: "บจก. ไทย ไวร์ริ่ง ซิสเต็ม", href: "/businesses/thai-wiring-system", src: "/img/affiliate-tws.png", w: 600, h: 223, size: "h-9 lg:h-11", at: "lg:right-[3%] lg:top-0" },
  { id: "ccap", name: "บจก. เจริญสิน แคปปิตอล", href: "/businesses/charoensin-capital", src: "/img/affiliate-ccap.png", w: 600, h: 171, size: "h-8 lg:h-9", at: "lg:right-[-3%] lg:top-[31%]" },
  { id: "smartsense", name: "สมาร์ท เซนส์", href: "/businesses/smart-sense-industrial-design", src: "/img/affiliate-smartsense.png", w: 309, h: 350, size: "h-12 lg:h-14", at: "lg:left-[2%] lg:bottom-[2%]" },
  { id: "cpl", name: "บมจ. ซีพีแอล กรุ๊ป", href: "/businesses/cpl-group", src: "/img/affiliate-cpl.png", w: 600, h: 296, size: "h-10 lg:h-12", at: "lg:right-[1%] lg:bottom-[4%]" },
];

/** Two lines: after the first comma, or at the first space in Thai */
function headlineLines(text: string): string[] {
  const m = text.match(/^(.+?[,，、])\s*(.+)$/) ?? (/[฀-๿]/.test(text) ? text.match(/^(\S+)\s+(.+)$/) : null);
  return m ? [m[1], m[2]] : [text];
}

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 28 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.85, delay, ease },
});

type Logo = (typeof LOGOS)[number];

/** Glass logo card. Under a mouse on desktop it tilts towards the pointer. */
function LogoCard({ logo, name, still }: { logo: Logo; name: string; still: boolean }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const spring = { stiffness: 180, damping: 20 };
  const rotateY = useSpring(useTransform(x, (v) => v * 12), spring);
  const rotateX = useSpring(useTransform(y, (v) => v * -10), spring);
  return (
    <div
      onPointerMove={(e) => {
        if (still || e.pointerType !== "mouse" || window.innerWidth < 1024) return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left) / r.width - 0.5);
        y.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      <motion.div style={{ rotateX, rotateY, transformPerspective: 600 }} whileHover={{ scale: 1.05 }} transition={{ duration: 0.45, ease }}>
        <Link
          href={logo.href}
          className="csg-logo-card relative flex h-[4.5rem] items-center justify-center rounded-2xl border border-[#C8A96A]/45 bg-white/75 px-3 backdrop-blur-md transition-colors duration-500 hover:border-[#a28757] hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757] lg:h-20 lg:px-5"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- fixed-height logo, natural ratio */}
          <img src={logo.src} width={logo.w} height={logo.h} alt={name} draggable={false} className={`${logo.size} w-auto max-w-full object-contain`} />
        </Link>
      </motion.div>
    </div>
  );
}

export default function AboutHero() {
  const { t } = useT();
  const reduce = useReducedMotion();
  // Headline, sub-headline and picture edited in /admin/site-content, else the built-in ones
  const about = useAboutContent();
  const headline = about.edit("hero.headline") ?? t(aboutHeroData.headline);
  const subheadline = about.edit("hero.subheadline") ?? t(aboutHeroData.subheadline);
  const uploaded = about.images.hero;
  const mark = t(HIGHLIGHT);
  const [before, after] = subheadline.split(mark);

  // Pointer position over the stage, -0.5 … 0.5 (mouse on desktop only)
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 60, damping: 18 });
  const sy = useSpring(py, { stiffness: 60, damping: 18 });
  const rotateY = useTransform(sx, (v) => v * 7);
  const rotateX = useTransform(sy, (v) => v * -5);
  const driftX = useTransform(sx, (v) => v * 16);

  // Scroll away: 0 while the hero is on screen, 1 once it has left at the top
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end start"] });
  const lag = (p: number) => (reduce || p === 0 ? 0 : p * (window.innerWidth < 1024 ? 16 : 90));
  const sceneY = useTransform(scrollYProgress, lag);
  const sceneScale = useTransform(scrollYProgress, (p) => (reduce ? 1 : 1 - 0.04 * p));
  // The cards sit between the text and the building in depth
  const driftY = useTransform([sy, scrollYProgress], ([v, p]: number[]) => v * 12 + (p > 0 && window.innerWidth >= 1024 ? lag(p) * 0.4 : 0));

  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reduce || e.pointerType !== "mouse" || window.innerWidth < 1024) return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    px.set(0);
    py.set(0);
  };

  const jump = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const el = document.getElementById(id);
    if (!el || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    window.history.replaceState(window.history.state, "", `#${id}`);
  };

  const button =
    "inline-flex min-h-12 items-center gap-2 rounded-2xl px-5 py-2.5 font-kanit text-base font-semibold leading-snug transition-[transform,background-color,border-color] duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a28757] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F3]";

  return (
    <MotionConfig reducedMotion="user">
      <section ref={sectionRef} className="csg-about-hero relative w-full overflow-hidden text-[#17295e]">
        <div className="mx-auto grid w-full max-w-[1360px] items-center gap-6 px-4 pb-8 pt-9 sm:px-6 sm:pt-12 lg:min-h-[min(calc(100svh-6.75rem),50rem)] lg:grid-cols-[45fr_55fr] lg:gap-2 lg:px-10 lg:py-8">
          <div>
            <h1 className="font-kanit text-[clamp(2.25rem,10vw,3.75rem)] font-bold leading-[1.32] tracking-tight lg:text-[clamp(2.75rem,4.5vw,4.25rem)] lg:[&:lang(en)]:text-[clamp(2.25rem,3.7vw,3.5rem)]">
              {headlineLines(headline).map((line, i) => (
                <React.Fragment key={i}>
                  {i > 0 && " "}
                  <motion.span className="block" {...rise(0.1 + i * 0.13)}>
                    {line}
                  </motion.span>
                </React.Fragment>
              ))}
            </h1>
            <motion.div
              aria-hidden="true"
              className="my-5 h-0.5 w-24 origin-left bg-[#CCA369]"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.38, ease }}
            />
            <motion.p className="max-w-[30em] font-kanit text-base leading-relaxed text-[#4A4F63] sm:text-lg xl:text-xl xl:leading-relaxed" {...rise(0.42)}>
              {after !== undefined ? (
                <>
                  {before}
                  <strong className="whitespace-nowrap font-semibold text-[#7D6532]">{mark}</strong>
                  {after}
                </>
              ) : (
                subheadline
              )}
            </motion.p>
            <div className="mt-7 flex flex-wrap gap-3">
              <motion.div {...rise(0.58)}>
                <a href="#history" onClick={(e) => jump(e, "history")} className={`${button} bg-[#17295e] text-white hover:bg-[#22387a]`}>
                  {t("สัมผัสประวัติความเป็นมา")}
                  <ArrowDown aria-hidden="true" className="h-4 w-4 shrink-0" />
                </a>
              </motion.div>
              <motion.div {...rise(0.7)}>
                <a href="#values" onClick={(e) => jump(e, "values")} className={`${button} border border-[#17295e]/25 bg-white/60 hover:border-[#a28757] hover:bg-white`}>
                  {t("ปรัชญาองค์กร")}
                </a>
              </motion.div>
            </div>
          </div>

          <div className="relative" onPointerMove={onMove} onPointerLeave={onLeave}>
            <motion.figure
              initial={{ opacity: 0, scale: 0.92, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 1.2, delay: 0.3, ease }}
            >
              <motion.div style={{ y: sceneY, scale: sceneScale }}>
              <motion.div style={{ rotateX, rotateY, transformPerspective: 1200 }}>
                <div className="csg-float">
                  {/* eslint-disable-next-line @next/next/no-img-element -- static export: own srcSet, transparent art */}
                  <img
                    src={uploaded ?? ABOUT_HERO_IMAGE}
                    srcSet={uploaded ? undefined : `${ABOUT_HERO_IMAGE_SMALL} 820w, ${ABOUT_HERO_IMAGE} 1600w`}
                    sizes="(max-width: 1023px) 100vw, 55vw"
                    width={1600}
                    height={1020}
                    alt=""
                    fetchPriority="high"
                    draggable={false}
                    className="h-auto w-full select-none"
                  />
                </div>
              </motion.div>
              </motion.div>
              <figcaption className="mt-1 font-kanit text-sm leading-relaxed text-[#7D6532] lg:text-center">{t("ภาพจำลองอาคารเจริญสิน")}</figcaption>
            </motion.figure>

            <motion.ul
              aria-label={t("บริษัทในเครือ")}
              style={{ x: driftX, y: driftY }}
              className="mt-4 grid grid-cols-6 gap-2 sm:gap-3 lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-7 lg:top-0 lg:mt-0 lg:block"
            >
              {LOGOS.map((c, i) => (
                <motion.li
                  key={c.id}
                  className={`${i < 3 ? "col-span-2" : "col-span-3"} lg:pointer-events-auto lg:absolute ${c.at}`}
                  initial={{ opacity: 0, scale: 0.8, y: 22 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ delay: 0.95 + i * 0.13, opacity: { duration: 0.45, delay: 0.95 + i * 0.13 }, type: "spring", stiffness: 170, damping: 17 }}
                >
                  <div className="csg-float-card" style={{ animationDelay: `${-i * 1.3}s` }}>
                    <LogoCard logo={c} name={t(c.name)} still={!!reduce} />
                  </div>
                </motion.li>
              ))}
            </motion.ul>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
