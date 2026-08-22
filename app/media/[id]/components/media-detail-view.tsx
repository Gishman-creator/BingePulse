"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Trash2,
  CheckCheck,
  Check,
  Sparkles,
  Tag,
  ArrowLeft,
  Plus,
  LibraryBig,
  Loader2,
} from "lucide-react";
import { MediaWithWatchState, EpisodeWatchHistory } from "@/lib/types";
import { normalizeAnimeSeasons } from "@/lib/tmdb";
import {
  toggleMovieWatchedAction,
  toggleEpisodeWatchedAction,
  markSeasonWatchedAction,
  deleteMediaAction,
  syncAiredEpisodesAction,
  addMediaAction,
} from "@/app/actions/media-actions";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/app/components/ui/tooltip";
import { formatShortDate, getReleaseYear, slugify } from "@/lib/date-utils";
import { ConfirmDialog } from "@/app/components/ui/confirm-dialog";
import { toast } from "react-hot-toast";

function TruncatedTooltip({
  content,
  children,
  className = "",
}: {
  content: string;
  children: React.ReactNode;
  className?: string;
}) {
  const triggerRef = useRef<HTMLDivElement>(null);
  const [isTruncated, setIsTruncated] = useState(false);

  const checkTruncation = () => {
    if (!triggerRef.current) return;
    const element = triggerRef.current.firstElementChild || triggerRef.current;
    const isHorizontalTruncated = element.scrollWidth > element.clientWidth;
    const isVerticalTruncated = element.scrollHeight > element.clientHeight;
    setIsTruncated(isHorizontalTruncated || isVerticalTruncated);
  };

  useEffect(() => {
    checkTruncation();
    window.addEventListener("resize", checkTruncation);
    return () => window.removeEventListener("resize", checkTruncation);
  }, [content]);

  if (!isTruncated) {
    return <div ref={triggerRef} className={className}>{children}</div>;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div ref={triggerRef} className={className}>
          {children}
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-sm p-3 whitespace-normal">
        {content}
      </TooltipContent>
    </Tooltip>
  );
}


interface MediaDetailViewProps {
  item: MediaWithWatchState;
  isTracked?: boolean;
}

export function MediaDetailView({ item, isTracked = true }: MediaDetailViewProps) {
  const router = useRouter();
  const [isMovieWatched, setIsMovieWatched] = useState(
    item.watch_state?.is_movie_watched || false
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const [isMarkingSeason, setIsMarkingSeason] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [episodesState, setEpisodesState] = useState<EpisodeWatchHistory[]>(item.episodes || []);

  useEffect(() => {
    setEpisodesState(item.episodes || []);
  }, [item.episodes]);

  const handleSingleEpisodeToggle = (seasonNum: number, epNum: number, newWatched: boolean) => {
    setEpisodesState((prev) =>
      prev.map((ep) => {
        if (ep.season_number === seasonNum && ep.episode_number === epNum) {
          return { ...ep, is_watched: newWatched };
        }
        return ep;
      })
    );
  };

  const handleTrack = async () => {
    if (isTracking) return;
    setIsTracking(true);
    const res = await addMediaAction(item.tmdb_id, item.media_type);
    if (res.error === "AUTH_REQUIRED") {
      toast.error(res.message || "Please log in to track titles.");
      setIsTracking(false);
      return;
    }
    if (res.success && res.id) {
      toast.success(`Tracked "${item.title}"!`);
      router.push(`/media/${item.media_type}-${slugify(item.title)}-${res.id}`);
      router.refresh();
    } else {
      toast.error(res.message || "Failed to track title.");
      setIsTracking(false);
    }
  };

  useEffect(() => {
    const checkAndSync = async () => {
      if (!isTracked || item.media_type !== "tv" || !item.episodes || item.episodes.length === 0) return;
      const key = `synced_episodes_${item.id}`;
      const lastSync = localStorage.getItem(key);
      const now = Date.now();
      if (!lastSync || now - Number(lastSync) > 3600000) {
        localStorage.setItem(key, String(now));
        const res = await syncAiredEpisodesAction(item.id);
        if (res.success) {
          router.refresh();
        }
      }
    };
    checkAndSync();
  }, [item.id, item.media_type, item.episodes, router, isTracked]);

  const todayStr = new Date().toISOString().split("T")[0];
  const isMovieUnreleased =
    item.media_type === "movie" &&
    Boolean(item.next_release_date && item.next_release_date > todayStr);

  const handleToggleMovie = async () => {
    if (isMovieUnreleased) {
      toast.error(
        `"${item.title}" has not released yet (${formatShortDate(item.next_release_date)}). You cannot mark unreleased movies as watched.`
      );
      return;
    }
    const res = await toggleMovieWatchedAction(item.id);
    if (res.error === "AUTH_REQUIRED") {
      toast.error(res.message || "Please log in to update watch status.");
      return;
    }
    if (res.error || !res.success) {
      toast.error(res.message || "Unable to update watch status.");
      return;
    }
    if (res.success) {
      setIsMovieWatched(res.is_watched ?? false);
    }
  };

  const handleDeleteClick = () => {
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    const res = await deleteMediaAction(item.id);
    if (res.error === "AUTH_REQUIRED") {
      toast.error(res.message || "Please log in to delete titles.");
      setIsDeleting(false);
      setShowDeleteConfirm(false);
      return;
    }
    if (res.success) {
      toast.success(`Removed "${item.title}" from library.`);
      setShowDeleteConfirm(false);
      setIsDeleting(false);
      router.push("/");
      router.refresh();
    } else {
      toast.error(res.message || "Failed to remove title from library.");
      setIsDeleting(false);
    }
  };

  // Group TV episodes by normalized season number (auto-chunking 24+ episode monolithic seasons)
  const episodesBySeason: Record<number, EpisodeWatchHistory[]> = {};
  if (episodesState && episodesState.length > 0) {
    const normalized = normalizeAnimeSeasons(episodesState);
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

  // Auto-select season: Default to the first season with unwatched episodes, or the lowest available season
  const defaultSeason = (() => {
    if (seasonNumbers.length === 0) return 1;
    const firstUnwatchedSeason = seasonNumbers.find((sNum) =>
      episodesBySeason[sNum]?.some((ep) => !ep.is_watched)
    );
    return firstUnwatchedSeason !== undefined ? firstUnwatchedSeason : seasonNumbers[0];
  })();

  const [activeSeason, setActiveSeason] = useState(defaultSeason);

  // Keep activeSeason valid if item or seasons change
  useEffect(() => {
    if (seasonNumbers.length > 0 && !seasonNumbers.includes(activeSeason)) {
      setActiveSeason(defaultSeason);
    }
  }, [item.id, seasonNumbers, defaultSeason, activeSeason]);

  const currentSeasonEpisodes = episodesBySeason[activeSeason] || [];

  const totalEps = item.total_episodes_count || 0;
  const watchedEps = item.watched_episodes_count || 0;
  const progressPercent = totalEps > 0 ? Math.round((watchedEps / totalEps) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Backdrop Hero & Header */}
      <div className="relative rounded-3xl overflow-hidden bg-card border border-border/60 shadow-md">
        {/* Backdrop Image */}
        <div className="relative h-64 sm:h-80 w-full overflow-hidden bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.backdrop_path || item.poster_path || ""}
            alt={item.title}
            className="w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-card via-card/30 to-transparent" />

          {/* Top-Left: Back Button */}
          <div className="absolute top-4 left-4 z-20">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-3 py-2 sm:px-3.5 rounded-xl text-xs font-semibold bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/10 text-white hover:text-white transition-all shadow-lg"
              title="Back to Hub"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back to Hub</span>
            </Link>
          </div>

          {/* Top-Right: Actions */}
          <div className="absolute top-4 right-4 z-20 flex items-center gap-2.5">
            {!isTracked ? (
              <button
                onClick={handleTrack}
                disabled={isTracking}
                className="px-3 py-2 sm:px-4 rounded-xl text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground transition-all flex items-center gap-1.5 shadow-lg border border-primary/20 cursor-pointer disabled:opacity-60"
                title="Track Title"
              >
                {isTracking ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">{isTracking ? "Tracking..." : "Track Title"}</span>
              </button>
            ) : (
              <>
                {item.media_type === "movie" && !isMovieUnreleased && (
                  <button
                    onClick={handleToggleMovie}
                    className={`px-3 py-2 sm:px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md bg-black/60 hover:bg-black/85 border backdrop-blur-md cursor-pointer ${
                      isMovieWatched
                        ? "border-emerald-500/30 text-emerald-400"
                        : "border-white/10 text-white"
                    }`}
                    title={isMovieWatched ? "Movie Watched" : "Mark Movie Watched"}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      {isMovieWatched ? "Movie Watched" : "Mark Movie Watched"}
                    </span>
                  </button>
                )}

                {item.media_type === "tv" && (
                  <div className="text-xs font-semibold text-white flex items-center gap-1.5 bg-black/60 backdrop-blur-md px-3.5 py-2 rounded-xl border border-white/10">
                    <LibraryBig className="w-4 h-4 text-primary" />
                    <span>
                      <strong className="text-white">{watchedEps}</strong> /{" "}
                      <strong className="text-white">{totalEps}</strong> eps ({progressPercent}%)
                    </span>
                  </div>
                )}

                <button
                  onClick={handleDeleteClick}
                  className="px-3 py-2 sm:px-4 rounded-xl text-xs font-semibold bg-black/60 border border-white/10 hover:bg-destructive hover:border-destructive text-white transition-all flex items-center gap-1.5 backdrop-blur-md shadow-lg cursor-pointer"
                  title="Remove Title"
                >
                  <Trash2 className="w-4 h-4" />
                  <span className="hidden sm:inline">Remove Title</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Content Container (Lowered cover image so its top is always visible: mt-4 on mobile, sm:-mt-6 on desktop) */}
        <div className="relative z-10 p-6 sm:p-8 mt-4 sm:-mt-6 flex flex-col sm:flex-row gap-6 sm:items-end justify-between">
          {/* Left: Poster + Info */}
          <div className="flex flex-col sm:flex-row gap-6 sm:items-end flex-1 min-w-0">
            {/* Portrait Poster Image */}
            <div className="w-36 sm:w-48 aspect-[2/3] rounded-2xl overflow-hidden shadow-2xl border-2 border-border/80 bg-muted flex-shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.poster_path || item.backdrop_path || ""}
                alt={item.title}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Title & Metadata Under Title */}
            <div className="space-y-2.5 flex-1 min-w-0">
              <h1 className="font-heading font-black text-2xl sm:text-4xl leading-tight">
                {item.title}
                {getReleaseYear(item) ? ` (${getReleaseYear(item)})` : ""}
              </h1>

              {/* Metadata Row under Title: Release Date • Genres • Duration */}
              <div className="flex items-center gap-3 flex-wrap text-xs font-medium text-muted-foreground">
                {item.next_release_date && item.media_type !== "tv" && (
                  <span className="flex items-center gap-1 text-foreground">
                    <Calendar className="w-3.5 h-3.5 text-primary" /> {formatShortDate(item.next_release_date)}
                  </span>
                )}

                {item.genres && (
                  <span className="flex items-center gap-1 text-foreground/90">
                    <Tag className="w-3.5 h-3.5 text-indigo-400" /> {item.genres}
                  </span>
                )}

                {item.runtime && (
                  <span className="flex items-center gap-1 text-foreground/90">
                    <Clock className="w-3.5 h-3.5 text-purple-400" /> {item.runtime}
                  </span>
                )}

                {isMovieUnreleased ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 border border-amber-500/20 text-amber-400">
                    Unreleased
                  </span>
                ) : item.status && item.status !== "Returning Series" && item.status !== "Released" ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-muted/40 border border-border/60 text-muted-foreground">
                    {item.status}
                  </span>
                ) : null}

                {item.imdb_rating && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                    <span className="font-black text-amber-400">IMDb</span> {item.imdb_rating}
                  </span>
                )}

                {item.tomatoes_rating && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-red-500/15 text-red-300 border border-red-500/30 flex items-center gap-1">
                    <span>🍅</span> {item.tomatoes_rating}
                  </span>
                )}

                {item.metacritic_rating && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                    <span className="font-mono text-emerald-400">MC</span> {item.metacritic_rating}
                  </span>
                )}

                {process.env.NEXT_PUBLIC_SHOW_TMDB_ID === "true" && (
                  <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-mono font-bold bg-primary/10 text-primary border border-primary/20">
                    TMDb ID: {item.tmdb_id}
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed pt-1 max-w-2xl">
                {item.overview || "No detailed synopsis available for this title."}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* TV Series Season & Episode Tracker Section */}
      {item.media_type === "tv" && seasonNumbers.length > 0 && (
        <div className="bg-card border border-border/60 rounded-3xl p-6 sm:p-8 space-y-6 shadow-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
            <div>
              <h2 className="font-heading font-extrabold text-xl">Season & Episode Schedule</h2>
              <p className="text-xs text-muted-foreground">
                Track your episode watch state and air dates
              </p>
            </div>

            {/* Progress Bar */}
            <div className="w-full sm:w-64 space-y-1">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-muted-foreground">Overall Progress</span>
                <span className="text-primary">{progressPercent}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary to-indigo-400 rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Season Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-2">
            {seasonNumbers.map((sNum) => {
              const seasonEps = episodesBySeason[sNum];
              const watchedCount = seasonEps.filter((e) => e.is_watched).length;
              const isFullyWatched = watchedCount === seasonEps.length;

              return (
                <button
                  key={sNum}
                  onClick={() => setActiveSeason(sNum)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 flex-shrink-0 transition-all ${activeSeason === sNum
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                    : "bg-muted/30 border border-border/40 text-muted-foreground hover:text-foreground hover:bg-card-hover"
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

          {/* Season Episode List */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Season {activeSeason} Episodes ({currentSeasonEpisodes.length})
              </span>
              {isTracked && (
                <button
                  onClick={async () => {
                    if (isMarkingSeason) return;
                    setIsMarkingSeason(true);
                    // Optimistic update
                    const todayStr = new Date().toISOString().split("T")[0];
                    setEpisodesState((prev) =>
                      prev.map((ep) => {
                        if (ep.season_number === activeSeason) {
                          const isAired = ep.air_date ? ep.air_date <= todayStr : true;
                          if (isAired) return { ...ep, is_watched: true };
                        }
                        return ep;
                      })
                    );
                    const res = await markSeasonWatchedAction(item.id, activeSeason);
                    setIsMarkingSeason(false);
                    if (res.error === "AUTH_REQUIRED") {
                      toast.error(res.message || "Please log in to update watch status.");
                      return;
                    }
                    if (!res.success) {
                      toast.error(res.message || "Unable to update season watch status.");
                      return;
                    }
                    if (res.message) {
                      if (res.warning) toast(res.message, { icon: "⚠️" });
                      else toast.success(res.message);
                    }
                    router.refresh();
                  }}
                  disabled={isMarkingSeason}
                  className="text-xs font-semibold text-primary hover:text-primary/80 flex items-center gap-1.5 bg-transparent p-0 border-0 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isMarkingSeason ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                  ) : (
                    <CheckCheck className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isMarkingSeason ? "Marking..." : `Mark Season ${activeSeason}`}
                    <span className="hidden sm:inline"> Watched</span>
                  </span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {currentSeasonEpisodes.map((ep) => (
                <DetailEpisodeRow
                  key={`${item.id}-${ep.season_number}-${ep.episode_number}`}
                  mediaId={item.id}
                  episode={ep}
                  onToggleEpisode={handleSingleEpisodeToggle}
                  onUpdate={() => router.refresh()}
                  disabled={!isTracked}
                />
              ))}
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => !isDeleting && setShowDeleteConfirm(false)}
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
        title="Remove Tracked Title"
        message={`Are you sure you want to remove "${item.title}" from your library? All watch history data for this show will be permanently deleted.`}
      />
    </div>
  );
}

function DetailEpisodeRow({
  mediaId,
  episode,
  onToggleEpisode,
  onUpdate,
  disabled = false,
}: {
  mediaId: number;
  episode: EpisodeWatchHistory;
  onToggleEpisode?: (seasonNum: number, epNum: number, newWatched: boolean) => void;
  onUpdate: () => void;
  disabled?: boolean;
}) {
  const [isWatched, setIsWatched] = useState(episode.is_watched);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    setIsWatched(episode.is_watched);
  }, [episode.is_watched]);

  const today = new Date().toISOString().split("T")[0];
  const isAired = episode.air_date ? episode.air_date <= today : true;

  const handleToggle = async () => {
    if (disabled || isUpdating) return;
    if (!isAired) {
      toast.error(
        `Episode ${episode.episode_number} has not aired yet (${episode.air_date}). You cannot mark un-aired episodes as watched.`
      );
      return;
    }

    const nextWatched = !isWatched;
    setIsWatched(nextWatched);
    if (onToggleEpisode) {
      onToggleEpisode(episode.season_number, episode.episode_number, nextWatched);
    }
    setIsUpdating(true);

    const res = await toggleEpisodeWatchedAction(mediaId, episode.season_number, episode.episode_number);
    setIsUpdating(false);

    if (res.error === "AUTH_REQUIRED") {
      toast.error(res.message || "Please log in to update watch status.");
      setIsWatched(!nextWatched);
      if (onToggleEpisode) onToggleEpisode(episode.season_number, episode.episode_number, !nextWatched);
      return;
    }
    if (res.error || !res.success) {
      toast.error(res.message || "Unable to update episode watch status.");
      setIsWatched(!nextWatched);
      if (onToggleEpisode) onToggleEpisode(episode.season_number, episode.episode_number, !nextWatched);
      return;
    }
    setIsWatched(res.is_watched ?? false);
    onUpdate();
  };

  return (
    <div
      onClick={handleToggle}
      className={`group relative rounded-2xl border transition-all flex items-stretch justify-between overflow-hidden ${disabled || !isAired ? "pointer-events-none select-none opacity-60" : "cursor-pointer"
        } ${isWatched
          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/15"
          : "bg-card/90 border-border/40 hover:border-primary/40 hover:bg-card-hover text-foreground shadow-sm"
        }`}
    >
      {/* White-tinted overlay for un-aired episodes */}
      {!isAired && (
        <div className="absolute inset-0 bg-white/[0.08] rounded-2xl pointer-events-none z-10" />
      )}

      {/* Full-Height Image Flushing Left Edge */}
      {episode.still_path ? (
        <div className="relative w-28 sm:w-36 md:w-44 flex-shrink-0 bg-muted overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={episode.still_path}
            alt={episode.name || `Episode ${episode.episode_number}`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      ) : (
        <div className="w-12 sm:w-16 flex-shrink-0 bg-muted/40 border-r border-border/40 flex items-center justify-center font-bold text-xs text-muted-foreground">
          E{episode.episode_number}
        </div>
      )}

      {/* Middle & Right Content */}
      <div className="flex-1 p-3.5 sm:p-4 min-w-0">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-3 min-w-0 w-full">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <TruncatedTooltip
                className="min-w-0 flex-1"
                content={`${episode.episode_number}. ${episode.name || `Episode ${episode.episode_number}`}`}
              >
                <span className="font-heading font-bold text-sm text-foreground group-hover:text-primary transition-colors truncate block">
                  {episode.episode_number}. {episode.name || `Episode ${episode.episode_number}`}
                </span>
              </TruncatedTooltip>
              {!isAired && (
                <span className="text-[9px] font-semibold uppercase tracking-wider text-amber-400 flex-shrink-0">
                  Upcoming
                </span>
              )}
            </div>

            {/* Watch Checkbox Tooltip Button (Only for aired episodes) */}
            {!disabled && isAired && (
              <div className="flex-shrink-0 z-20">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggle();
                      }}
                      disabled={isUpdating}
                      className={`flex items-center gap-1 bg-transparent border-0 text-xs font-semibold p-0 transition-colors ${isWatched
                        ? "text-emerald-400 hover:text-emerald-300"
                        : "text-muted-foreground hover:text-foreground"
                        } ${isUpdating ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
                    >
                      {isUpdating ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                      ) : (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      )}
                      <span className="hidden lg:inline">
                        {isUpdating ? "Updating..." : isWatched ? "Watched" : "Mark Watched"}
                      </span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {isWatched ? "Mark Unwatched" : "Mark Watched"}
                  </TooltipContent>
                </Tooltip>
              </div>
            )}
          </div>

          {episode.overview && (
            <TruncatedTooltip content={episode.overview}>
              <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed w-full cursor-help text-left">
                {episode.overview}
              </p>
            </TruncatedTooltip>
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
