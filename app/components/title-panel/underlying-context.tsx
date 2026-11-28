"use client";

import { createContext, useContext } from "react";

/** Set while the page behind a title was rendered because a title URL was opened directly (reload, shared link) */
export interface UnderlyingView {
  path: string;
  search: string;
}

const UnderlyingViewContext = createContext<UnderlyingView | null>(null);

export function UnderlyingViewProvider({ value, children }: { value: UnderlyingView; children: React.ReactNode }) {
  return <UnderlyingViewContext.Provider value={value}>{children}</UnderlyingViewContext.Provider>;
}

export function useUnderlyingView() {
  return useContext(UnderlyingViewContext);
}
