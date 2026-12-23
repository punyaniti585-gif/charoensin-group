import type { Metadata } from "next";
import RoomsPage from "@/components/eservice/RoomsPage";

export const metadata: Metadata = { title: "จองห้องประชุม" };

export default function Page() {
  return <RoomsPage />;
}
