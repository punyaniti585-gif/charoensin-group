import { Hammer } from "lucide-react";
import { Card, PageHeader } from "@/components/admin/ui";

/* Placeholder for the menu groups of phases 2–3: says what is planned, does nothing */
export default function ComingSoon({ title, description, planned }: { title: string; description: string; planned: string[] }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <Card className="p-6 sm:p-8">
        <p className="flex items-center gap-2 font-kanit text-lg text-[#17295e]">
          <Hammer className="h-5 w-5 text-[#C8A96A]" aria-hidden /> อยู่ระหว่างพัฒนา
        </p>
        <p className="mt-1 text-[15px] text-[#0F172A]/65">ส่วนนี้จะเปิดใช้งานในเฟสถัดไป ระบบที่วางแผนไว้:</p>
        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {planned.map((name) => (
            <li key={name} className="rounded-xl border border-dashed border-[#C8A96A]/50 bg-[#FCFBF9] px-4 py-2.5 text-[15px] text-[#0F172A]/75">
              {name}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
