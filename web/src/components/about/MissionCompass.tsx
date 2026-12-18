"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useT } from "@/i18n";
import { useAboutContent } from "@/lib/about-content";
import "./mission-compass.css";

/* ==========================================================================
   02 — Mission compass (React port of charoensin-mission-section.html)
   --------------------------------------------------------------------------
   A sticky stage pins for ~4 screens. Scrolling unfolds the six segments
   from the centre, draws the dial, then turns the needle one mission at a
   time; leader lines and labels open as the needle reaches them, and the
   scroll snaps to each step. Clicking a segment or label scrolls to it.
   Below 860px the dial is shown alone with a detail card under it.
   Geometry, colours and timings follow the source file. The animation is
   imperative (refs + rAF, only while the section is near the viewport) so
   React never re-renders per frame; transform / opacity only.
   ========================================================================== */

const N = 6, CX = 800, CY = 580, RO = 300, RIN = 118, RING = 342;
/* Desktop viewBox is cropped to the dial (ring + ticks + lead dots), so the
   dial fills the box: 1600 × 800 units, top edge at CY − 400. */
const VB_CROP_H = 800, VB_Y = CY - VB_CROP_H / 2;
const DESKTOP_VB = `0 ${VB_Y} 1600 ${VB_CROP_H}`;
const FILLS = ["#E1D7C4", "#D1C3A6", "#C2AF89", "#B39B6B", "#6B5A3A", "#17295e"]; // 06 = V.1 charcoal
const INK = ["#6B5A3A", "#6B5A3A", "#1F1F1F", "#1F1F1F", "#F0EBE1", "#D9CBAA"];
const DIRS = ["N", "ENE", "ESE", "S", "WSW", "WNW"];
const ICONS = [
  "M4 20h16M7 17v-5M12 17V8M17 17V5",
  "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4",
  "M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16",
  "M7 10a5 5 0 1 0 10 0a5 5 0 1 0-10 0M9 14l-2 7 5-3 5 3-2-7",
  "M5 21V5h9v16M14 9h5v12M3 21h18M8 9h3M8 13h3M8 17h3",
  "M6 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M14.5 9a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M3 20c0-3 3-5 6-5s6 2 6 5M15 15c3 0 6 1.5 6 5",
];
/* Labels (desktop): right column 01 · 02 · 03, left column 06 · 05 · 04, on
   three shared rows that spread over the free height between the heading and
   the floating tab pill. Columns sit in the empty space beside the dial
   (gap from the ring, the middle row steps out a little to follow the curve),
   up to 320px wide so each mission reads in 2–3 lines. Positions are in stage
   pixels and recomputed on resize; leader lines (ring dot → elbow on the row →
   label edge) are redrawn in the SVG's units to match. */
const LEAD_R = 372;
const RING_OUT = RING + 26; // outer hairline
const SIDE_ROW: Record<number, { side: 1 | -1; row: number }> = {
  0: { side: 1, row: 0 },
  1: { side: 1, row: 1 },
  2: { side: 1, row: 2 },
  5: { side: -1, row: 0 },
  4: { side: -1, row: 1 },
  3: { side: -1, row: 2 },
};
const LABEL_MAX_W = 400;
const LABEL_MIN_W = 240;
const LABEL_GAP_PX = 56; // ring → label
const MID_STEP_PX = 36; // middle row steps further out
const INTRO = 0, HOLD = 0.6;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const P = (r: number, d: number): [number, number] => [CX + r * Math.sin((d * Math.PI) / 180), CY - r * Math.cos((d * Math.PI) / 180)];
const f = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
const pad = (k: number) => String(k + 1).padStart(2, "0");

const segPath = (k: number) => {
  const c = k * 60, g = 30;
  const ho = 30 - (Math.asin(g / 2 / RO) * 180) / Math.PI, hi = 30 - (Math.asin(g / 2 / RIN) * 180) / Math.PI;
  return `M${f(P(RO, c - ho))} A${RO} ${RO} 0 0 1 ${f(P(RO, c + ho))} L${f(P(RIN, c + hi))} A${RIN} ${RIN} 0 0 0 ${f(P(RIN, c - hi))} Z`;
};

/* static geometry (computed once) */
const LEADS = Array.from({ length: N }, (_, k) => {
  const { side, row } = SIDE_ROW[k];
  return { dot: P(LEAD_R, k * 60), side, row, cls: side > 0 ? "r" : "l" };
});
const HUB_RAYS = Array.from({ length: 16 }, (_, i) => P(76, i * 22.5));
const HUB_POINTS = Array.from({ length: 4 }, (_, i) => {
  const d = i * 90 + 45, t = P(52, d), a = P(9, d - 90), b = P(9, d + 90);
  return [`M${CX} ${CY} L${f(t)} L${f(a)} Z`, `M${CX} ${CY} L${f(t)} L${f(b)} Z`];
});
const CARDINALS: [string, number][] = [["E", 90], ["S", 180], ["W", 270]];

export default function MissionCompass() {
  const { copy } = useAboutContent();
  const { t, tf } = useT();
  const items = copy.mission.items;

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const cRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const dirRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const detRef = useRef<HTMLDivElement>(null);
  const dnoRef = useRef<HTMLSpanElement>(null);
  const dtxRef = useRef<HTMLSpanElement>(null);

  /* latest copy for the imperative loop */
  const textRef = useRef({ items, dir: (d: string) => tf("ทิศ {d}", { d }) });
  useEffect(() => {
    textRef.current = { items, dir: (d: string) => tf("ทิศ {d}", { d }) };
  }, [items, tf]);
  const activeRef = useRef(-1);
  const goToRef = useRef<(k: number) => void>(() => {});

  /* language switch: refresh the texts the loop writes */
  useEffect(() => {
    const k = activeRef.current;
    if (k < 0) return;
    if (dirRef.current) dirRef.current.textContent = textRef.current.dir(DIRS[k]);
    if (dtxRef.current) dtxRef.current.textContent = items[k];
  }, [items, tf]);

  useEffect(() => {
    const section = sectionRef.current, stage = stageRef.current, svg = svgRef.current, labelsEl = labelsRef.current;
    if (!section || !stage || !svg || !labelsEl) return;
    const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const segs = Array.from(svg.querySelectorAll<SVGGElement>(".vw-seg"));
    const leadG = Array.from(svg.querySelectorAll<SVGGElement>(".vw-lab-g"));
    const leads = leadG.map((g) => g.querySelector<SVGPathElement>(".vw-lead")!);
    const labs = Array.from(labelsEl.querySelectorAll<HTMLElement>(".vw-lab"));
    const needle = svg.querySelector<SVGGElement>(".vw-needle")!;
    const hub = svg.querySelector<SVGGElement>(".csg-hub")!;
    const draws = Array.from(svg.querySelectorAll<SVGCircleElement>(".vw-draw"));
    const ticks = Array.from(svg.querySelectorAll<SVGElement>(".vw-tick"));
    draws.forEach((c) => {
      const L = 2 * Math.PI * c.r.baseVal.value;
      c.setAttribute("stroke-dasharray", L.toFixed(1));
      c.dataset.len = String(L);
    });

    /* smooth scroll tween (stops on any user input) */
    let tw = 0;
    const stopTween = () => cancelAnimationFrame(tw);
    const inputs = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    inputs.forEach((ev) => window.addEventListener(ev, stopTween, { passive: true }));
    const scrollToY = (y: number, d = 1.1) => {
      stopTween();
      const y0 = window.scrollY, dy = y - y0;
      if (RM || Math.abs(dy) < 1) { window.scrollTo(0, y); return; }
      const t0 = performance.now(), dur = d * 1000;
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
        window.scrollTo(0, y0 + dy * e);
        if (p < 1) tw = requestAnimationFrame(step);
      };
      tw = requestAnimationFrame(step);
    };

    let SEG = 1, uS = RM ? 5 : -1, lastU = NaN;

    /* Desktop label layout in stage pixels (see the note above LEAD_R) */
    const placeLabels = () => {
      const box = boxRef.current, head = headRef.current;
      if (!box || !head) return;
      const st = stage.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      const scale = b.width / 1600; // px per viewBox unit
      const cx = b.left - st.left + CX * scale;
      const ringPx = RING_OUT * scale;
      const pill = parseFloat(getComputedStyle(section).getPropertyValue("--pill-clear")) * 16 || 112;
      const top = head.getBoundingClientRect().bottom - st.top + 24;
      const bottom = st.height - pill;
      const rowsY = [1, 3, 5].map((i) => top + ((bottom - top) * i) / 6);
      LEADS.forEach((L, k) => {
        const lab = labs[k];
        const y = rowsY[L.row];
        const edge = cx + L.side * (ringPx + LABEL_GAP_PX + (L.row === 1 ? MID_STEP_PX : 0));
        const room = L.side > 0 ? st.width - edge - 32 : edge - 32;
        const w = Math.max(LABEL_MIN_W, Math.min(LABEL_MAX_W, room));
        lab.style.left = `${edge.toFixed(1)}px`;
        lab.style.top = `${y.toFixed(1)}px`;
        lab.style.width = `${w.toFixed(0)}px`;
        // leader in viewBox units: dot → elbow on the row → just short of the label
        const toU = (px: number) => (px - (b.left - st.left)) / scale;
        const toV = (py: number) => (py - (b.top - st.top)) / scale + VB_Y;
        const ey = toV(y), endX = toU(edge - L.side * 10), elbowX = toU(edge - L.side * 40);
        const d = `M${f(L.dot)} L${elbowX.toFixed(1)} ${ey.toFixed(1)} L${endX.toFixed(1)} ${ey.toFixed(1)}`;
        const len = Math.hypot(elbowX - L.dot[0], ey - L.dot[1]) + Math.abs(endX - elbowX);
        const path = leads[k];
        path.setAttribute("d", d);
        path.setAttribute("stroke-dasharray", len.toFixed(1));
        path.dataset.len = len.toFixed(1);
        path.setAttribute("stroke-dashoffset", lab.classList.contains("vw-is-on") ? "0" : len.toFixed(1));
      });
    };
    const stageTop = () => parseFloat(getComputedStyle(stage).top) || 0;
    const startY = () => section.getBoundingClientRect().top + window.scrollY - stageTop();
    const layout = () => {
      const mobile = window.innerWidth < 860;
      svg.setAttribute("viewBox", mobile ? `${CX - 385} ${CY - 385} 770 770` : DESKTOP_VB);
      if (!mobile) placeLabels();
      SEG = 0.7 * window.innerHeight;
      const h = stage.getBoundingClientRect().height;
      const nh = `${h + (INTRO + (N - 1) + HOLD) * SEG}px`;
      if (section.style.height !== nh) section.style.height = nh;
      lastU = NaN;
    };
    const rawU = () => (window.scrollY - startY()) / SEG - INTRO;

    const setActive = (k: number) => {
      if (k === activeRef.current) return;
      activeRef.current = k;
      const no = pad(k), txt = textRef.current;
      if (cRef.current) cRef.current.textContent = no;
      if (barRef.current) barRef.current.style.transform = `scaleX(${(k + 1) / N})`;
      if (dirRef.current) dirRef.current.textContent = txt.dir(DIRS[k]);
      segs.forEach((s, i) => { s.classList.toggle("vw-is-active", i === k); s.classList.toggle("vw-is-dim", i !== k); });
      labs.forEach((l, i) => l.classList.toggle("vw-is-active", i === k));
      leadG.forEach((g, i) => g.classList.toggle("vw-is-active", i === k));
      const det = detRef.current, dno = dnoRef.current, dtx = dtxRef.current;
      if (!det || !dno || !dtx) return;
      if (RM) { dno.textContent = no; dtx.textContent = txt.items[k]; return; }
      det.classList.add("vw-is-out");
      window.clearTimeout(swapT);
      swapT = window.setTimeout(() => {
        dno.textContent = no; dtx.textContent = textRef.current.items[k]; det.classList.remove("vw-is-out");
      }, 260);
    };
    let swapT = 0;

    const paint = (u: number) => {
      const intro = ease(clamp(u + 1, 0, 1));
      const step = clamp(u, 0, N - 1);
      draws.forEach((c) => c.setAttribute("stroke-dashoffset", ((1 - intro) * Number(c.dataset.len)).toFixed(1)));
      ticks.forEach((tk) => (tk.style.opacity = clamp(intro * 1.4 - 0.4, 0, 1).toFixed(3)));
      segs.forEach((s, k) => {
        const e = ease(clamp((u + 1) * 1.5 - k * 0.1, 0, 1));
        const dist = Math.abs(step - k), lift = Math.max(0, 1 - dist) * 16 * intro;
        const dx = lift * Math.sin((k * Math.PI) / 3), dy = -lift * Math.cos((k * Math.PI) / 3);
        s.style.transform = `translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px) rotate(${((1 - e) * -24).toFixed(2)}deg) scale(${(0.55 + 0.45 * e).toFixed(4)})`;
        s.style.opacity = e.toFixed(3);
      });
      hub.style.opacity = intro.toFixed(3);
      const ang = u < 0 ? -120 * (1 - intro) : step * 60;
      needle.style.transform = `rotate(${ang.toFixed(2)}deg)`;
      labs.forEach((l, k) => {
        const on = RM || (intro >= 0.98 && u >= k - 0.5);
        if (l.classList.contains("vw-is-on") !== on) {
          l.classList.toggle("vw-is-on", on);
          leadG[k].classList.toggle("vw-is-on", on);
          leads[k].setAttribute("stroke-dashoffset", on ? "0" : String(leads[k].dataset.len));
        }
      });
      if (intro > 0.5) setActive(Math.round(step));
    };

    goToRef.current = (k: number) => {
      hintRef.current?.classList.add("vw-is-gone");
      scrollToY(startY() + (INTRO + k) * SEG, 1.1);
    };

    /* snap to the nearest mission when scrolling stops */
    let snapT = 0;
    const onScroll = () => {
      window.clearTimeout(snapT);
      snapT = window.setTimeout(() => {
        const u = rawU();
        if (u > 0 && u < N - 1) {
          const tgt = Math.round(u);
          if (Math.abs(u - tgt) > 0.01) scrollToY(startY() + (INTRO + tgt) * SEG, 0.9);
        }
      }, 170);
      if (rawU() > 0.3) hintRef.current?.classList.add("vw-is-gone");
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    /* loop: runs only while the section is near the viewport */
    let near = true;
    const io = new IntersectionObserver((es) => es.forEach((e) => (near = e.isIntersecting)), { rootMargin: "300px 0px" });
    io.observe(section);
    let tp = performance.now(), raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - tp) / 1000);
      tp = now;
      if (near) {
        const u = clamp(rawU(), -1, N - 1 + HOLD);
        uS = RM ? Math.max(u, 0) : uS + (u - uS) * (1 - Math.exp(-dt * 9));
        if (Math.abs(uS - u) < 1e-4) uS = u;
        if (lastU !== lastU || Math.abs(uS - lastU) > 1e-4) { paint(uS); lastU = uS; }
      }
      raf = requestAnimationFrame(frame);
    };

    let rz = 0;
    const onResize = () => { window.clearTimeout(rz); rz = window.setTimeout(layout, 120); };
    window.addEventListener("resize", onResize);
    const ro = new ResizeObserver(() => { window.clearTimeout(rz); rz = window.setTimeout(layout, 60); });
    ro.observe(document.body);
    layout();
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      stopTween();
      inputs.forEach((ev) => window.removeEventListener(ev, stopTween));
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.clearTimeout(snapT); window.clearTimeout(rz); window.clearTimeout(swapT);
      io.disconnect();
      ro.disconnect();
      activeRef.current = -1;
    };
  }, []);

  const svgContent = useMemo(
    () => (
      <>
        <defs>
          <linearGradient id="csgNeedleN" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#D9CBAA" /><stop offset=".5" stopColor="#B39B6B" /><stop offset=".5" stopColor="#6B5A3A" /><stop offset="1" stopColor="#B39B6B" />
          </linearGradient>
          <linearGradient id="csgNeedleS" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#1F1F1F" stopOpacity=".85" /><stop offset=".5" stopColor="#1F1F1F" stopOpacity=".85" /><stop offset=".5" stopColor="#6B5A3A" /><stop offset="1" stopColor="#6B5A3A" />
          </linearGradient>
          <radialGradient id="csgHubFill" cx=".5" cy=".4" r=".65">
            <stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#F0EBE1" />
          </radialGradient>
        </defs>

        {/* Dial ring */}
        <g>
          <circle className="vw-draw" cx={CX} cy={CY} r={RING + 26} fill="none" stroke="#B39B6B" strokeOpacity=".35" strokeWidth="1" />
          <circle className="vw-draw" cx={CX} cy={CY} r={RING} fill="none" stroke="#6B5A3A" strokeOpacity=".75" strokeWidth="1" />
          <circle className="vw-tick" cx={CX} cy={CY} r={RING + 9} fill="none" stroke="#6B5A3A" strokeOpacity=".55" strokeWidth="10"
            strokeDasharray={`1 ${((2 * Math.PI * (RING + 9)) / 180 - 1).toFixed(3)}`} transform={`rotate(-90.3 ${CX} ${CY})`} />
          <circle className="vw-tick" cx={CX} cy={CY} r={RING + 12} fill="none" stroke="#6B5A3A" strokeOpacity=".8" strokeWidth="16"
            strokeDasharray={`1.4 ${((2 * Math.PI * (RING + 12)) / 36 - 1.4).toFixed(3)}`} transform={`rotate(-90.2 ${CX} ${CY})`} />
          {CARDINALS.map(([txt, d]) => {
            const p = P(RING - 16, d), y = p[1] + 6;
            return (
              <text key={txt} className="vw-tick" x={p[0].toFixed(1)} y={y.toFixed(1)} textAnchor="middle" fontSize="19" fill="#6B5A3A"
                transform={`rotate(${d} ${p[0].toFixed(1)} ${y.toFixed(1)})`}>{txt}</text>
            );
          })}
          <g className="vw-tick" transform={`translate(${CX} ${CY - RING + 4}) scale(.62)`} fill="#B39B6B">
            <path d="M0 0 C-3 -10 -3 -22 0 -32 C3 -22 3 -10 0 0 Z M-2 -8 C-10 -6 -16 -14 -12 -22 C-9 -16 -5 -14 -2 -14 Z M2 -8 C10 -6 16 -14 12 -22 C9 -16 5 -14 2 -14 Z M-8 -6 H8 V-3 H-8 Z" />
          </g>
        </g>

        {/* Six mission segments */}
        <g>
          {ICONS.map((ic, k) => {
            const c = P(214, k * 60);
            return (
              <g
                key={k}
                className="vw-seg"
                tabIndex={0}
                role="button"
                aria-label={`${tf("พันธกิจข้อ {n}", { n: k + 1 })}: ${items[k]}`}
                onClick={() => goToRef.current(k)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goToRef.current(k); } }}
              >
                <g className="vw-seg-in">
                  <path d={segPath(k)} fill={FILLS[k]} stroke={FILLS[k]} strokeWidth="16" strokeLinejoin="round" />
                  <path d={segPath(k)} fill="none" stroke="#FFFFFF" strokeOpacity=".35" strokeWidth="1" strokeLinejoin="round" />
                  <g transform={`translate(${c[0].toFixed(1)} ${c[1].toFixed(1)})`}>
                    <text y="-10" textAnchor="middle" fontSize="40" fill="#413017" stroke="#FAF3E5" strokeWidth="2.5" paintOrder="stroke fill">{pad(k)}</text>
                    <g transform="translate(-17 6) scale(1.42)" fill="none" stroke={INK[k]} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
                      <path d={ic} />
                    </g>
                  </g>
                </g>
                <path className="vw-hl" d={segPath(k)} fill="none" stroke="#B5924C" strokeWidth="4" strokeLinejoin="round" />
              </g>
            );
          })}
        </g>

        {/* Hub + needle */}
        <g className="csg-hub">
          <circle cx={CX} cy={CY} r="98" fill="url(#csgHubFill)" stroke="#B39B6B" strokeWidth="1.2" />
          <circle cx={CX} cy={CY} r="90" fill="none" stroke="#B39B6B" strokeOpacity=".45" strokeWidth=".8" />
          <circle cx={CX} cy={CY} r="84" fill="none" stroke="#6B5A3A" strokeOpacity=".5" strokeWidth="6" strokeDasharray={`0.8 ${((2 * Math.PI * 84) / 72 - 0.8).toFixed(3)}`} />
          <g stroke="#B39B6B" strokeOpacity=".28" strokeWidth=".8">
            {HUB_RAYS.map((p, i) => <line key={i} x1={CX} y1={CY} x2={p[0].toFixed(1)} y2={p[1].toFixed(1)} />)}
          </g>
          {HUB_POINTS.map(([a, b], i) => (
            <g key={i}><path d={a} fill="#D9CBAA" /><path d={b} fill="#C2AF89" /></g>
          ))}
          <g className="vw-needle">
            <path d={`M${CX} ${CY - 80} L${CX + 11} ${CY} L${CX - 11} ${CY} Z`} fill="url(#csgNeedleN)" />
            <path d={`M${CX} ${CY + 62} L${CX + 11} ${CY} L${CX - 11} ${CY} Z`} fill="url(#csgNeedleS)" />
          </g>
          <circle cx={CX} cy={CY} r="10" fill="#F7F5F0" stroke="#6B5A3A" strokeWidth="1.5" />
          <circle cx={CX} cy={CY} r="3.5" fill="#6B5A3A" />
        </g>

        {/* Leader lines + dots */}
        <g className="vw-leads">
          {LEADS.map((L, k) => (
            <g key={k} className="vw-lab-g">
              <path className="vw-lead" />
              <circle className="vw-lead-dot" cx={L.dot[0].toFixed(1)} cy={L.dot[1].toFixed(1)} r="6" />
            </g>
          ))}
        </g>
      </>
    ),
    [items, tf],
  );

  return (
    <section ref={sectionRef} id="mission" className="csg-mission" aria-labelledby="vw-m-title">
      <div ref={stageRef} className="vw-m-stage vw-card">
        <div ref={headRef} className="vw-m-head">
          <div className="vw-eyebrow"><i /><span>{copy.mission.kicker}</span><i className="vw-eyebrow-end" /></div>
          <h2 className="vw-m-title" id="vw-m-title">{copy.mission.title}</h2>
          <div className="vw-m-count" aria-hidden="true">
            <span ref={dirRef}>{tf("ทิศ {d}", { d: "N" })}</span>
          </div>
        </div>
        <div ref={boxRef} className="vw-m-box">
          <svg ref={svgRef} viewBox={DESKTOP_VB} role="group" aria-label={t("วงล้อพันธกิจ 6 ข้อ")}>
            {svgContent}
          </svg>
        </div>
        {/* labels live in the stage (not the dial box) so they can use the free width */}
        <div ref={labelsRef} className="vw-m-labels">
          {LEADS.map((L, k) => (
            <button
              key={k}
              type="button"
              className={`vw-lab vw-${L.cls}`}
              onClick={() => goToRef.current(k)}
              tabIndex={-1}
            >
              <span className="vw-no">{pad(k)}</span>
              <span className="vw-tx whitespace-pre-line">{items[k]}</span>
            </button>
          ))}
        </div>
        <div ref={detRef} className="vw-m-detail" aria-live="polite">
          <span ref={dnoRef} className="vw-no vw-sw">01</span>
          <span ref={dtxRef} className="vw-tx vw-sw whitespace-pre-line">{items[0]}</span>
        </div>
        <div ref={hintRef} className="vw-m-hint">{t("↓ เลื่อนลงเพื่อหมุนเข็มทิศไปทีละพันธกิจ")}</div>
      </div>
    </section>
  );
}
