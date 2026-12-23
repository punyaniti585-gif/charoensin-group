import type { Metadata } from "next";
import PositionsPanel from "@/components/admin/PositionsPanel";
import RecruitmentPage from "@/components/eservice/RecruitmentPage";

export const metadata: Metadata = { title: "ตำแหน่งงาน" };

export default function EserviceCareersPage() {
  return (
    <RecruitmentPage>
      <PositionsPanel />
    </RecruitmentPage>
  );
}
