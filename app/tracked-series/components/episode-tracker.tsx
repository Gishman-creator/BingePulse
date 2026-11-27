"use client";

import { useState } from "react";
import { Check, Calendar } from "lucide-react";
import { toast } from "react-hot-toast";
import { EpisodeWatchHistory } from "@/lib/types";
import { toggleEpisodeWatchedAction } from "@/app/actions/media-actions";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/app/components/ui/tooltip";
import { formatShortDate } from "@/lib/date-utils";

interface EpisodeTrackerProps {
  mediaId: number;
  episode: EpisodeWatchHistory;
}

export function EpisodeTracker({ mediaId, episode }: EpisodeTrackerProps) {
  const [isWatched, setIsWatched] = useState(episode.is_watched);
  const [isUpdating, setIsUpdating] = useState(false);

  const handleToggle = async () => {
    if (!isAired) return;
    setIsUpdating(true);
    const newStatus = !isWatched;
    setIsWatched(newStatus);
    // Roll the checkmark back if the server does not accept the change (not logged in, error, network failure)
    try {
      const res = await toggleEpisodeWatchedAction(mediaId, episode.season_number, episode.episode_number, newStatus);
      if (res.error === "STATE_CONFLICT" || res.error === "NOT_FOUND") {
        toast(res.message || "This episode was already updated on another device.", { icon: "ℹ️" });
        setIsWatched("is_watched" in res && typeof res.is_watched === "boolean" ? res.is_watched : !newStatus);
      } else if (!res.success) {
        setIsWatched(!newStatus);
        toast.error(
          res.error === "AUTH_REQUIRED"
            ? res.message || "Please log in to update watch status."
            : res.message || "Unable to update episode watch status."
        );
      }
    } catch {
      setIsWatched(!newStatus);
      toast.error("Unable to update episode watch status. Check your connection and try again.");
    }
    setIsUpdating(false);
  };

  const today = new Date().toISOString().split("T")[0];
  const isAired = episode.air_date ? episode.air_date <= today : true;

  return (
    <div
      onClick={handleToggle}
      className={`group relative rounded-2xl border transition-all flex items-stretch justify-between overflow-hidden ${
        !isAired ? "pointer-events-none select-none opacity-60" : "cursor-pointer"
      } ${
        isWatched
          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/15"
          : "bg-card border-border/40 hover:border-primary/40 hover:bg-card-hover text-foreground shadow-sm"
      }`}
    >
      {/* White-tinted overlay for un-aired episodes */}
      {!isAired && (
        <div className="absolute inset-0 bg-white/[0.08] rounded-2xl pointer-events-none z-10" />
      )}

      {/* Full Height Thumbnail Image Flushing Left Edge */}
      {episode.still_path ? (
        <div className="relative w-24 flex-shrink-0 bg-muted overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={episode.still_path}
            alt={episode.name || `Episode ${episode.episode_number}`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      ) : (
        <div className="w-10 flex-shrink-0 bg-muted/40 border-r border-border/40 flex items-center justify-center text-xs font-bold text-muted-foreground">
          E{episode.episode_number}
        </div>
      )}

      {/* Info Body */}
      <div className="flex-1 p-3 min-w-0">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center justify-between gap-3 min-w-0 w-full">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <span className="font-heading font-semibold text-xs text-foreground group-hover:text-primary transition-colors line-clamp-1 truncate">
                {episode.episode_number}. {episode.name || `Episode ${episode.episode_number}`}
              </span>
              {!isAired && (
                <span className="text-[9px] font-semibold uppercase tracking-wider text-amber-400 flex-shrink-0">
                  Upcoming
                </span>
              )}
            </div>

            {/* Watch Checkbox Tooltip Button */}
            <div className="flex-shrink-0 z-20">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggle();
                    }}
                    disabled={!isAired}
                    className={`flex items-center gap-1 bg-transparent border-0 text-xs font-semibold p-0 transition-colors ${
                      isWatched
                        ? "text-emerald-400 hover:text-emerald-300"
                        : "text-muted-foreground hover:text-foreground"
                    } ${!isAired ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span className="hidden lg:inline">{isWatched ? "Watched" : "Mark Watched"}</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {isWatched ? "Mark Unwatched" : isAired ? "Mark Watched" : "Un-aired"}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>

          {episode.overview && (
            <Tooltip>
              <TooltipTrigger asChild>
                <p className="text-[11px] text-muted-foreground line-clamp-1 leading-normal w-full cursor-help text-left">
                  {episode.overview}
                </p>
              </TooltipTrigger>
              <TooltipContent className="max-w-sm p-3 whitespace-normal">
                {episode.overview}
              </TooltipContent>
            </Tooltip>
          )}

          {episode.air_date && (
            <span className="text-[10px] text-muted-foreground/80 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-primary" />
              <span className="hidden sm:inline">Air Date:</span>
              <span>{formatShortDate(episode.air_date)}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
