"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clapperboard, Film, Tv } from "lucide-react";
import { MediaWithWatchState } from "@/lib/types";
import { getReleaseYear, getMediaLink } from "@/lib/date-utils";
import { MediaCard } from "@/app/components/ui/media-card";

interface CompletedGridProps {
  items: MediaWithWatchState[];
}

export function CompletedGrid({ items }: CompletedGridProps) {
  const [filter, setFilter] = useState<"all" | "movie" | "tv">("all");

  const filtered = items.filter((item) => {
    if (filter === "all") return true;
    return item.media_type === filter;
  });

  return (
    <div className="space-y-6">
      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 bg-muted/20 p-1 rounded-2xl border border-border/40 w-fit">
        <button
          onClick={() => setFilter("all")}
          className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            filter === "all"
              ? "bg-card text-foreground shadow-sm border border-border/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          All Completed ({items.length})
        </button>
        <button
          onClick={() => setFilter("movie")}
          className={`px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
            filter === "movie"
              ? "bg-card text-foreground shadow-sm border border-border/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Clapperboard className="w-3.5 h-3.5 text-amber-400" /> Movies (
          {items.filter((i) => i.media_type === "movie").length})
        </button>
        <button
          onClick={() => setFilter("tv")}
          className={`px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
            filter === "tv"
              ? "bg-card text-foreground shadow-sm border border-border/40"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Tv className="w-3.5 h-3.5 text-indigo-400" /> TV Shows (
          {items.filter((i) => i.media_type === "tv").length})
        </button>
      </div>

      {/* Completed Grid */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center bg-card/40 border border-border/40 rounded-3xl space-y-3">
          <CheckCircle2 className="w-12 h-12 text-muted-foreground/40 mx-auto" />
          <h3 className="font-heading font-bold text-lg">No Completed Items Found</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Mark movies as watched or finish all show episodes to see them in your completed library!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
          {filtered.map((item) => (
            <MediaCard
              key={item.id}
              item={item}
              hoverTextClass="group-hover:text-emerald-400"
            />
          ))}
        </div>
      )}
    </div>
  );
}
