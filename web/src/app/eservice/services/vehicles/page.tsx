import type { Metadata } from "next";
import VehiclesPage from "@/components/eservice/VehiclesPage";

export const metadata: Metadata = { title: "จองรถยนต์" };

export default function Page() {
  return <VehiclesPage />;
}
