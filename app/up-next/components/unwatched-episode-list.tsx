"use client";

import { MediaWithWatchState } from "@/lib/types";
import { MediaCard } from "@/app/components/ui/media-card";

interface UnwatchedEpisodeListProps {
  series: MediaWithWatchState;
}

export function UnwatchedEpisodeList({ series }: UnwatchedEpisodeListProps) {
  const ep = series.next_unwatched_episode;
  if (!ep) return null;

  return (
    <MediaCard item={series} hoverTextClass="group-hover:text-primary" />
  );
}
