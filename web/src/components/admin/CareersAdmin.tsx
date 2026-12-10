"use client";

import { useState } from "react";
import ApplicationsPanel from "./ApplicationsPanel";
import PositionsPanel from "./PositionsPanel";
import { PageHeader, Tabs } from "./ui";

type Tab = "applications" | "positions";

/** Rendered only in the browser (after the auth check), so reading the URL here is safe. */
const initialTab = (): Tab =>
  typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "positions" ? "positions" : "applications";

/** /admin/careers — HR module: applications (job_applications) and positions (job_positions) */
export default function CareersAdmin() {
  const [tab, setTab] = useState<Tab>(initialTab);

  return (
    <>
      <PageHeader title="รับสมัครงาน" description="ตรวจใบสมัคร เปิดเรซูเม่ เปลี่ยนสถานะผู้สมัคร และจัดการตำแหน่งงานที่แสดงบนหน้าร่วมงานกับเรา" />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "applications", label: "ใบสมัคร" },
          { value: "positions", label: "ตำแหน่งงาน" },
        ]}
      />
      {tab === "applications" ? <ApplicationsPanel /> : <PositionsPanel />}
    </>
  );
}
