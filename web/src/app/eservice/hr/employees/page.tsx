import type { Metadata } from "next";
import EmployeesPage from "@/components/eservice/EmployeesPage";

export const metadata: Metadata = { title: "จัดการพนักงาน" };

export default function Page() {
  return <EmployeesPage />;
}
