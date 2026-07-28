"use client";

import { MediaWithWatchState } from "@/lib/types";
import { MediaCard } from "@/app/components/ui/media-card";

interface UpcomingReleaseCardProps {
  media: MediaWithWatchState;
}

export function UpcomingReleaseCard({ media }: UpcomingReleaseCardProps) {
  return (
    <MediaCard item={media} hoverTextClass="group-hover:text-purple-400" />
  );
}
