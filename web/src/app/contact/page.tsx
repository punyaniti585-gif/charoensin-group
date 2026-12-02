import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { ComplaintBanner, ContactChannels, ContactHero } from "@/components/contact/ContactSections";
import ContactLocations from "@/components/contact/ContactLocations";
import ContactForm from "@/components/contact/ContactForm";

export const metadata: Metadata = {
  title: "ติดต่อเรา | Charoensin Group",
  description:
    "ช่องทางติดต่อกลุ่มบริษัทเจริญสิน โทรศัพท์ อีเมล LINE Official แบบฟอร์มส่งข้อความ และสถานที่ตั้งของบริษัทในเครือ",
};

/** /contact — hero, contact cards, locations (search + map), message form, complaint banner */
export default function ContactPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#111e46] selection:bg-[#C8A96A]/25">
      <Navbar />
      <main className="flex-1 py-3 sm:py-5">
        <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-3 px-3 sm:gap-5 sm:px-5 lg:px-6">
          <ContactHero />
          <ContactChannels />
          <ContactLocations />
          <ContactForm />
          <ComplaintBanner />
        </div>
      </main>
      <Footer />
    </div>
  );
}
