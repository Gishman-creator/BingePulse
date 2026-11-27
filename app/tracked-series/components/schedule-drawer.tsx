"use client";

import { useState } from "react";
import { X, CheckCheck, Calendar, Sparkles } from "lucide-react";
import { toast } from "react-hot-toast";
import { MediaWithWatchState, EpisodeWatchHistory } from "@/lib/types";
import { EpisodeTracker } from "./episode-tracker";
import { markSeasonWatchedAction } from "@/app/actions/media-actions";
import { normalizeAnimeSeasons } from "@/lib/tmdb";

interface ScheduleDrawerProps {
  series: MediaWithWatchState;
  isOpen: boolean;
  onClose: () => void;
}

export function ScheduleDrawer({ series, isOpen, onClose }: ScheduleDrawerProps) {
  const [activeSeason, setActiveSeason] = useState(1);
  const [isMarking, setIsMarking] = useState(false);

  if (!isOpen) return null;

  // Group episodes by normalized season number (auto-chunking 24+ episode monolithic seasons)
  const episodesBySeason: Record<number, EpisodeWatchHistory[]> = {};
  if (series.episodes) {
    const normalized = normalizeAnimeSeasons(series.episodes);
    normalized.forEach((ep) => {
      if (!episodesBySeason[ep.season_number]) {
        episodesBySeason[ep.season_number] = [];
      }
      episodesBySeason[ep.season_number].push(ep);
    });
  }

  const seasonNumbers = Object.keys(episodesBySeason)
    .map(Number)
    .sort((a, b) => a - b);

  const currentSeasonEpisodes = episodesBySeason[activeSeason] || [];

  const handleMarkSeason = async () => {
    setIsMarking(true);
    try {
      const res = await markSeasonWatchedAction(series.id, activeSeason);
      if (res.error === "STATE_CONFLICT") {
        toast(res.message || "This season was already updated on another device.", { icon: "ℹ️" });
      } else if (!res.success) {
        toast.error(
          res.error === "AUTH_REQUIRED"
            ? res.message || "Please log in to update watch status."
            : res.message || "Unable to update season watch status."
        );
      }
    } catch {
      toast.error("Unable to update season watch status. Check your connection and try again.");
    }
    setIsMarking(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-card border-l border-border/60 shadow-2xl h-full flex flex-col justify-between animate-in slide-in-from-right duration-300">
        {/* Drawer Header */}
        <div className="p-6 border-b border-border/40 bg-muted/20 flex items-start justify-between gap-4">
          <div className="flex gap-4 items-center">
            {series.poster_path && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={series.poster_path}
                alt={series.title}
                className="w-14 h-20 rounded-xl object-cover shadow-md border border-border/60"
              />
            )}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                Full Season Schedule
              </span>
              <h2 className="font-heading font-extrabold text-xl leading-tight mt-0.5">
                {series.title}
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                {series.watched_episodes_count || 0} of {series.total_episodes_count || 0} episodes watched
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Season Selector Tabs */}
        <div className="px-6 py-3 border-b border-border/30 bg-muted/10 flex items-center gap-2 overflow-x-auto custom-scrollbar">
          {seasonNumbers.map((sNum) => {
            const seasonEps = episodesBySeason[sNum];
            const watchedCount = seasonEps.filter((e) => e.is_watched).length;
            const isFullyWatched = watchedCount === seasonEps.length;

            return (
              <button
                key={sNum}
                onClick={() => setActiveSeason(sNum)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 flex-shrink-0 transition-all ${
                  activeSeason === sNum
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                    : "bg-card border border-border/40 text-muted-foreground hover:text-foreground hover:bg-card-hover"
                }`}
              >
                <span>Season {sNum}</span>
                {isFullyWatched ? (
                  <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <span className="text-[10px] opacity-80">
                    ({watchedCount}/{seasonEps.length})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Episode List */}
        <div className="p-6 flex-1 overflow-y-auto custom-scrollbar space-y-2.5">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Season {activeSeason} Episodes ({currentSeasonEpisodes.length})
            </span>
            <button
              onClick={handleMarkSeason}
              disabled={isMarking}
              className="text-xs font-semibold text-primary hover:text-primary/80 flex items-center gap-1 bg-primary/10 px-2.5 py-1 rounded-lg border border-primary/20"
            >
              <CheckCheck className="w-3.5 h-3.5" /> Mark Season {activeSeason} Watched
            </button>
          </div>

          {currentSeasonEpisodes.map((ep) => (
            <EpisodeTracker key={`${series.id}-${ep.season_number}-${ep.episode_number}`} mediaId={series.id} episode={ep} />
          ))}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border/40 bg-muted/20 flex items-center justify-between">
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-primary" /> Auto-sync with SQLite
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-card border border-border/60 hover:bg-card-hover transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
