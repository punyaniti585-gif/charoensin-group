import type { Metadata } from "next";
import ProfilePage from "@/components/eservice/ProfilePage";

export const metadata: Metadata = { title: "ข้อมูลส่วนตัว" };

export default function Page() {
  return <ProfilePage />;
}
