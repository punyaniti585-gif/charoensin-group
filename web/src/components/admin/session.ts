"use client";

import { createContext, useContext } from "react";
import { canAccess, isReadOnlyRole, isTopRole, type AdminArea, type AppRole } from "@/lib/admin/types";

/* Who is using a back-office page. Provided by AdminShell (/admin) and by
   RecruitmentPage (/eservice/hr/…), so one panel component serves both. */

export interface AdminSession {
  userId: string;
  email: string;
  role: AppRole;
  /** Super admin: complaint_submissions, deletes, staff and the audit log are admin-only in the database */
  isAdmin: boolean;
  /** The "viewer" role (015): pages hide their add / save / delete controls. The database refuses the writes either way. */
  readOnly: boolean;
  /** May this role open that part of the back office? */
  can: (area: AdminArea) => boolean;
}

export const AdminContext = createContext<AdminSession | null>(null);

export const adminSession = (userId: string, email: string, role: AppRole): AdminSession => ({
  userId,
  email,
  role,
  isAdmin: isTopRole(role),
  readOnly: isReadOnlyRole(role),
  can: (area) => canAccess(role, area),
});

/** The signed-in staff member. Only available inside the guarded pages. */
export function useAdmin(): AdminSession {
  const session = useContext(AdminContext);
  if (!session) throw new Error("useAdmin() used outside the admin shell");
  return session;
}

/** Tells the sidebar to count the "new" items again (after a status was saved) */
export const BADGE_EVENT = "csg-admin-badges";
export const refreshBadges = () => window.dispatchEvent(new Event(BADGE_EVENT));
