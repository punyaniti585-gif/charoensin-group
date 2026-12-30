"use client";

import { useToast } from "@/components/admin/ui";
import { libraryErrorText, libraryFileUrl } from "@/lib/eservice/library";

/** Opens a file of a private bucket in a new tab (the library, unless told otherwise) */
export function useOpenFile(getUrl: (path: string) => Promise<string> = libraryFileUrl) {
  const toast = useToast();
  return async (path: string) => {
    // Opened before the request so the pop-up blocker lets it through
    const win = window.open("", "_blank");
    try {
      const url = await getUrl(path);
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
