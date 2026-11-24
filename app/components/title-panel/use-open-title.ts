"use client";

import { useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isTitlePanelOpen } from "./title-panel-context";

/**
 * Navigate to a title. When a title is already open in the panel the URL is replaced, so closing
 * the panel returns to the page underneath instead of stepping through every title you opened.
 */
export function useOpenTitle() {
  const router = useRouter();
  const pathname = usePathname();

  return useCallback(
    (href: string) => {
      if (isTitlePanelOpen()) {
        router.replace(href);
      } else if (pathname.startsWith("/media/")) {
        // Full-page title (opened directly by URL): there is no page underneath, so do a normal load
        window.location.assign(href);
      } else {
        router.push(href);
      }
    },
    [router, pathname]
  );
}
