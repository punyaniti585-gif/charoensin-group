"use client";

import type { ReactNode } from "react";
import { AdminContext, adminSession } from "@/components/admin/session";
import { useEservice } from "./EserviceShell";

/* The back-office recruitment panels inside E-Service: same components, same
   queries, same tables. EserviceShell lets only admin / super_admin / hr in,
   and row level security decides what the account may read and change. */
export default function RecruitmentPage({ children }: { children: ReactNode }) {
  const { userId, email, role } = useEservice();
  if (!role) return null;
  return <AdminContext.Provider value={adminSession(userId, email, role)}>{children}</AdminContext.Provider>;
}
