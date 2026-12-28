"use client";

import { useToast } from "@/components/admin/ui";
import { libraryErrorText, libraryFileUrl } from "@/lib/eservice/library";

/** Opens a PDF of the private bucket in a new tab */
export function useOpenFile() {
  const toast = useToast();
  return async (path: string) => {
    // Opened before the request so the pop-up blocker lets it through
    const win = window.open("", "_blank");
    try {
      const url = await libraryFileUrl(path);
      if (win) {
        win.opener = null;
        win.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (err) {
      win?.close();
      toast(false, libraryErrorText(err));
    }
  };
}
