"use client";

import React from "react";
import type { BusinessPageData } from "@/data/businesses-data";
import { useBusinessGroups, useBusinessPage } from "@/lib/site-content";
import BusinessHero from "./BusinessHero";
import BusinessStats from "./BusinessStats";
import BusinessManifesto from "./BusinessManifesto";
import BusinessIndex from "./BusinessIndex";
import BusinessChapter from "./BusinessChapter";
import FloatingJumpBar from "./FloatingJumpBar";

const STATS_ID = "business-stats";

/** Rounded section card on the page background — same frame as / and /about */
function Frame({ children }: { children: React.ReactNode }) {
  return <div className="w-full overflow-clip rounded-[1.75rem] border border-[#C8A96A]/30">{children}</div>;
}

/**
 * 03. ธุรกิจของเรา — page body (Option A: Editorial Chapters)
 *
 * Hero (text + 3D cards, full first screen) → Stats → Manifesto →
 * Group index → 5 chapters.
 * Receives all content as props (see getBusinessPageData) so the source can
 * move to WordPress REST without UI changes.
 */
export default function BusinessOverview({ data }: { data: BusinessPageData }) {
  // Names, texts, logos and cover photos edited in /admin/site-content, over the built-in data
  const groups = useBusinessGroups(data.groups);
  const page = useBusinessPage(data);
  return (
    <>
      {/* Near full-width frames with an even gap, like the home page and /about */}
      <div className="flex flex-col gap-2 p-2 pt-3 sm:gap-3 sm:p-3 sm:pt-4">
        <Frame>
          <BusinessHero hero={page.hero} ctaTargetId={STATS_ID} />
        </Frame>
        <Frame>
          <BusinessStats id={STATS_ID} stats={page.stats} />
        </Frame>
        <Frame>
          <BusinessManifesto manifesto={page.manifesto} />
        </Frame>
        <Frame>
          <BusinessIndex groups={groups} />
        </Frame>
        {groups.map((group, i) => (
          <Frame key={group.id}>
            <BusinessChapter group={group} index={i} />
          </Frame>
        ))}
      </div>
      <FloatingJumpBar groups={groups} revealAfterId={STATS_ID} />
    </>
  );
}
