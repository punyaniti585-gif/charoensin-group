import type { Metadata } from "next";
import ApplicationsPanel from "@/components/admin/ApplicationsPanel";
import RecruitmentPage from "@/components/eservice/RecruitmentPage";

export const metadata: Metadata = { title: "ใบสมัครงาน" };

export default function EserviceApplicationsPage() {
  return (
    <RecruitmentPage>
      <ApplicationsPanel />
    </RecruitmentPage>
  );
}
