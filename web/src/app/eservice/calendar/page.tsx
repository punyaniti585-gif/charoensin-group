import type { Metadata } from "next";
import CalendarPage from "@/components/eservice/CalendarPage";

export const metadata: Metadata = { title: "ปฏิทิน" };

export default function Page() {
  return <CalendarPage />;
}
