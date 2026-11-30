"use client";

import { useEffect, useState } from "react";
import FoundationRibbonHero from "./FoundationRibbonHero";
import FoundationAbout from "./FoundationAbout";
import FoundationDeck from "./FoundationDeck";
import FoundationImpact from "./FoundationImpact";
import FoundationCurvedWall from "./FoundationCurvedWall";
import FoundationPanoramaStrip from "./FoundationPanoramaStrip";
import FoundationPolaroidBoard from "./FoundationPolaroidBoard";
import FoundationContact from "./FoundationContact";

/* --------------------------------------------------------------------------
   Temporary review switcher: compare the design concepts on /foundation.
   Remove CONCEPTS / ConceptSwitcher (and keep the chosen layout) once the
   design is signed off.
   -------------------------------------------------------------------------- */
type ConceptId = "1" | "2" | "3" | "4";
const CONCEPTS: { id: ConceptId; label: string }[] = [
  { id: "1", label: "Curved Gallery" },
  { id: "2", label: "Stacked Editorial" },
  { id: "3", label: "3D Tunnel Hybrid" },
  { id: "4", label: "Hybrid" },
];
const STORAGE_KEY = "foundation-concept";

/** Same framed card shell as the home page (rounded 28px) */
function Frame({ children }: { children: React.ReactNode }) {
  return <div className="w-full overflow-clip rounded-[1.75rem] border border-[#a28757]/20">{children}</div>;
}

/**
 * Section order per concept:
 *  V.1 ribbon hero → about → pillars → curved wall → polaroid board → contact
 *  V.2 trail hero → about → deck → pillars → panoramic strip → contact
 *  V.3 tunnel hero → about → deck → pillars → polaroid board → contact
 *  V.4 ribbon hero → about → deck → pillars → tunnel→wall → polaroid board → contact
 */
export default function FoundationConcepts() {
  const [concept, setConcept] = useState<ConceptId>("4");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) as ConceptId | null;
    if (saved && CONCEPTS.some((x) => x.id === saved)) setConcept(saved);
  }, []);

  const choose = (id: ConceptId) => {
    setConcept(id);
    window.localStorage.setItem(STORAGE_KEY, id);
    window.scrollTo({ top: 0 });
  };

  const hero = concept === "2" ? "trail" : concept === "3" ? "tunnel" : "ribbon";
  const deck = concept !== "1";
  const wall = concept === "1" || concept === "4";
  const board = concept !== "2";

  return (
    <>
      <div key={concept} className="flex flex-col gap-2 sm:gap-3">
        <FoundationRibbonHero variant={hero} />
        <Frame>
          <FoundationAbout />
        </Frame>
        {deck && (
          <Frame>
            <FoundationDeck />
          </Frame>
        )}
        <Frame>
          <FoundationImpact />
        </Frame>
        {wall && (
          <Frame>
            <FoundationCurvedWall tunnel={concept === "4"} />
          </Frame>
        )}
        {concept === "2" && (
          <Frame>
            <FoundationPanoramaStrip />
          </Frame>
        )}
        {board && (
          <Frame>
            <FoundationPolaroidBoard />
          </Frame>
        )}
        <Frame>
          <FoundationContact />
        </Frame>
      </div>

      {/* Floating concept switcher (review only) */}
      <div
        role="radiogroup"
        aria-label="Design concept"
        className="fixed bottom-4 right-4 z-[60] flex flex-col items-end gap-1"
      >
        {CONCEPTS.map((x) => {
          const on = x.id === concept;
          return (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={on}
              title={`V.${x.id} ${x.label}`}
              onClick={() => choose(x.id)}
              className={`group inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-inter text-xs shadow-[0_8px_24px_-12px_rgba(17,30,70,0.45)] transition-colors ${
                on ? "border-[#111e46] bg-[#111e46] text-white" : "border-[#111e46]/10 bg-white/95 text-[#111e46] hover:text-[#a28757]"
              }`}
            >
              <span className={`whitespace-nowrap ${on ? "hidden sm:inline" : "hidden sm:group-hover:inline"}`}>{x.label}</span>
              <span className={on ? "text-[#C8A96A]" : ""}>V.{x.id}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
