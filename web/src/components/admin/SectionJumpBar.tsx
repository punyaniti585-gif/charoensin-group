"use client";

import { useEffect, useRef, useState } from "react";

/* Jump-to-section bar of /admin/site-content: one sticky row of pills that
   scrolls sideways, with the section now under the bar highlighted (scroll
   spy). On small screens it sits below the back office's own top bar (60px). */

export interface JumpTarget {
  /** id of the section card on the page */
  id: string;
  label: string;
}

export default function SectionJumpBar({ targets }: { targets: JumpTarget[] }) {
  const [active, setActive] = useState(targets[0]?.id ?? "");
  const [more, setMore] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const row = useRef<HTMLDivElement>(null);
  /** While a click's smooth scroll is running, the clicked pill stays active */
  const locked = useRef(false);
  const unlock = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(unlock.current), []);

  // Scroll spy: the last section whose top has passed under the bar
  useEffect(() => {
    let frame = 0;
    const spy = () => {
      frame = 0;
      if (locked.current) return;
      const line = (bar.current?.getBoundingClientRect().bottom ?? 0) + 24;
      let current = targets[0]?.id ?? "";
      for (const t of targets) {
        const el = document.getElementById(t.id);
        if (el && el.getBoundingClientRect().top <= line) current = t.id;
      }
      // At the very bottom the last section may be too short to reach the bar
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = targets[targets.length - 1]?.id ?? current;
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(spy);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [targets]);

  // Right-edge fade while there are more pills to the right
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    queue();
    el.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [targets]);

  // Keep the active pill in view inside the row (never scrolls the page)
  useEffect(() => {
    const el = row.current;
    const pill = el?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!el || !pill) return;
    const left = pill.offsetLeft - 16;
    const right = pill.offsetLeft + pill.offsetWidth + 56;
    if (left < el.scrollLeft) el.scrollTo({ left, behavior: "smooth" });
    else if (right > el.scrollLeft + el.clientWidth) el.scrollTo({ left: right - el.clientWidth, behavior: "smooth" });
  }, [active]);

  const go = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    locked.current = true;
    clearTimeout(unlock.current);
    unlock.current = setTimeout(() => {
      locked.current = false;
    }, 900);
    setActive(id);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  return (
    <nav ref={bar} aria-label="ไปยังหมวด" className="sticky top-[60px] z-20 -mx-4 border-b border-[#D4AF37]/25 bg-[#FAF8F5]/95 py-3 backdrop-blur-md sm:-mx-8 lg:top-0">
      <div ref={row} className="admin-no-scrollbar flex flex-nowrap gap-2 overflow-x-auto px-4 sm:px-8">
        {targets.map((t) => {
          const on = t.id === active;
          return (
            <a
              key={t.id}
              href={`#${t.id}`}
              aria-current={on ? "true" : undefined}
              onClick={(e) => {
                e.preventDefault();
                go(t.id);
              }}
              className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                on ? "border-[#C8A96A] bg-[#F6EFE0] font-semibold text-[#1b3170]" : "border-[#0F172A]/12 bg-white text-[#0F172A]/70 hover:border-[#D4AF37] hover:text-[#0F172A]"
              }`}
            >
              {t.label}
            </a>
          );
        })}
      </div>
      <span aria-hidden className={`pointer-events-none absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-[#FAF8F5] to-transparent transition-opacity duration-200 ${more ? "opacity-100" : "opacity-0"}`} />
    </nav>
  );
}
