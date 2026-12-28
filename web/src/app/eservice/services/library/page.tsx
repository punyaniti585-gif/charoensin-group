import type { Metadata } from "next";
import LibraryPage from "@/components/eservice/LibraryPage";

export const metadata: Metadata = { title: "คลังนโยบายและคู่มือ" };

export default function Page() {
  return <LibraryPage />;
}
