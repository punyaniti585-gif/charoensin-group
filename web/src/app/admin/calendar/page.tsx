import type { Metadata } from "next";
import CalendarAdmin from "@/components/admin/CalendarAdmin";

export const metadata: Metadata = { title: "ปฏิทินประกาศ" };

export default function AdminCalendarPage() {
  return <CalendarAdmin />;
}
