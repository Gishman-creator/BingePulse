"use client";

import { createContext, useContext, useLayoutEffect, type RefObject } from "react";

export interface TitlePanelValue {
  /** Called by the marker so the shell knows a title is currently shown in the panel */
  setOpen: (open: boolean) => void;
  /** Close the panel (animates on small screens, then goes back in history) */
  close: () => void;
  /** The element that scrolls the title page (panel on desktop, sheet on mobile) */
  scrollRef: RefObject<HTMLDivElement | null>;
}

export const TitlePanelContext = createContext<TitlePanelValue | null>(null);

/** Non-null only when the title page is rendered inside the side panel / bottom sheet */
export function useTitlePanel() {
  return useContext(TitlePanelContext);
}

/**
 * Rendered by the intercepted title route (and its loading state). While mounted it tells the shell
 * to show the panel. The cleanup/re-mount pair when switching titles is batched, so no flicker.
 */
export function TitlePanelMarker() {
  const panel = useTitlePanel();
  const setOpen = panel?.setOpen;
  useLayoutEffect(() => {
    setOpen?.(true);
    return () => setOpen?.(false);
  }, [setOpen]);
  return null;
}

/** True while a title is open in the side panel / bottom sheet */
export function isTitlePanelOpen() {
  return typeof document !== "undefined" && document.documentElement.dataset.titlePanel === "open";
}
