import type { Metadata } from "next";
import HelpdeskPage from "@/components/eservice/HelpdeskPage";

export const metadata: Metadata = { title: "Helpdesk" };

export default function Page() {
  return <HelpdeskPage />;
}
