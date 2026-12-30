import type { Metadata } from "next";
import FilingsPage from "@/components/eservice/FilingsPage";

export const metadata: Metadata = { title: "ปฏิทินยื่นแบบราชการ" };

export default function Page() {
  return <FilingsPage />;
}
