import { getSupabase } from "./supabase";

/* ==========================================================================
   Back office — access log (migration 016)
   --------------------------------------------------------------------------
   admin_audit_logs records every change by itself (database triggers, 009).
   Reading is different: a SELECT fires no trigger, so the pages report the
   three sensitive read events here — a whistleblowing report was opened, a
   resume was viewed / downloaded, a CSV was exported.

   The database writes the log line (who, what, the wording); this file only
   names the event and the record. It is a record of normal use, not a
   control: row level security still decides what a user can read.

   Fire-and-forget on purpose: a failed log line never blocks the user. Until
   migration 016 has been run the function does not exist and the call fails
   quietly (a console warning).
   ========================================================================== */

export type AccessEvent = "complaint_view" | "resume_view" | "resume_download" | "applications_export" | "contacts_export";

export function logAccess(event: AccessEvent, about: { ref?: string; count?: number } = {}): void {
  void getSupabase()
    .rpc("admin_log_access", { p_event: event, p_ref: about.ref ?? null, p_count: about.count ?? null })
    .then(
      ({ error }) => {
        if (error) console.warn("[admin] access log not written:", error.code ?? "", error.message);
      },
      () => {},
    );
}
