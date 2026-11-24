"use client";

import { Clapperboard, X } from "lucide-react";
import { useTitlePanel } from "./title-panel-context";

export function TitleNotFound() {
  const panel = useTitlePanel();
  return (
    <div className="px-6 py-24 flex flex-col items-center text-center gap-4">
      <div className="w-14 h-14 rounded-2xl bg-muted/20 border border-border/40 flex items-center justify-center">
        <Clapperboard className="w-6 h-6 text-muted-foreground" />
      </div>
      <div className="space-y-1">
        <h2 className="font-heading font-extrabold text-xl">Title not found</h2>
        <p className="text-sm text-muted-foreground max-w-sm">
          We couldn&apos;t load this title. It may have been removed, or the link is out of date.
        </p>
      </div>
      <button
        onClick={() => panel?.close()}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-card border border-border/60 hover:bg-card-hover transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" /> Close
      </button>
    </div>
  );
}
