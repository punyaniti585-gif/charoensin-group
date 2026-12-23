import type { Metadata } from "next";
import ImportPage from "@/components/eservice/ImportPage";

export const metadata: Metadata = { title: "นำเข้าเวลาสแกนบัตร" };

export default function Page() {
  return <ImportPage />;
}
