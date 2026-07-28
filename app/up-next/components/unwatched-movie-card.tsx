"use client";

import { MediaWithWatchState } from "@/lib/types";
import { MediaCard } from "@/app/components/ui/media-card";

interface UnwatchedMovieCardProps {
  movie: MediaWithWatchState;
}

export function UnwatchedMovieCard({ movie }: UnwatchedMovieCardProps) {
  return (
    <MediaCard item={movie} hoverTextClass="group-hover:text-primary" />
  );
}
