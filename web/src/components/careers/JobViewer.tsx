"use client";

import { useSearchParams } from "next/navigation";
import JobDetail from "./JobDetail";

/** Reads ?slug= and shows that position from the live Supabase list */
export default function JobViewer() {
  const slug = useSearchParams().get("slug") ?? "";
  return <JobDetail slug={slug} />;
}
