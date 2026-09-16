"use client";

import { useState, useEffect } from "react";
import { MediaWithWatchState } from "@/lib/types";
import { MediaCard } from "@/app/components/ui/media-card";

interface FeaturedUpNextProps {
  initialItems: MediaWithWatchState[];
}

export function FeaturedUpNext({ initialItems }: FeaturedUpNextProps) {
  const [items, setItems] = useState<MediaWithWatchState[]>(initialItems);

  // Synchronize and respect custom ordering from the Up Next page
  useEffect(() => {
    try {
      const storageKey = "bingepulse_order_up_next";
      const savedRaw = localStorage.getItem(storageKey);
      if (savedRaw) {
        const savedIds: number[] = JSON.parse(savedRaw);
        const itemMap = new Map(initialItems.map((item) => [item.id, item]));
        const sorted: MediaWithWatchState[] = [];

        for (const id of savedIds) {
          const it = itemMap.get(id);
          if (it) {
            sorted.push(it);
            itemMap.delete(id);
          }
        }
        itemMap.forEach((it) => sorted.push(it));
        setItems(sorted);
      } else {
        setItems(initialItems);
      }
    } catch {
      setItems(initialItems);
    }
  }, [initialItems]);

  const displayTitles = items.slice(0, 8);

  if (displayTitles.length === 0) {
    return (
      <div className="p-8 text-center bg-card/40 border border-border/40 rounded-2xl text-xs text-muted-foreground">
        No pending items in your Up Next queue right now. Use the search bar above to track new titles or seed the demo library!
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
      {displayTitles.map((item, index) => {
        // Index 0..4 (1st-5th): Always visible on all screen sizes
        // Index 5 (6th): Visible on 2 cols (mobile), 3 cols (sm), and 4 cols (md). Hidden on 5 cols (lg).
        // Index 6..7 (7th-8th): Visible ONLY on 4 cols (md). Hidden on 2 cols (mobile), 3 cols (sm), and 5 cols (lg).
        let visibilityClass = "block";
        if (index === 5) {
          visibilityClass = "block lg:hidden";
        } else if (index >= 6) {
          visibilityClass = "hidden md:block lg:hidden";
        }

        return (
          <div key={item.id} className={visibilityClass}>
            <MediaCard item={item} hoverTextClass="group-hover:text-primary" />
          </div>
        );
      })}
    </div>
  );
}
