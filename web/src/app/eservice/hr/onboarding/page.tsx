import type { Metadata } from "next";
import OnboardingPage from "@/components/eservice/OnboardingPage";

export const metadata: Metadata = { title: "เช็กลิสต์พนักงานใหม่" };

export default function Page() {
  return <OnboardingPage />;
}
