"use client";

import { MediaWithWatchState } from "@/lib/types";
import { MediaCard } from "@/app/components/ui/media-card";

interface SeriesCardProps {
  series: MediaWithWatchState;
}

export function SeriesCard({ series }: SeriesCardProps) {
  return (
    <MediaCard item={series} hoverTextClass="group-hover:text-primary" />
  );
}
