"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createPortal } from "react-dom";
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
  ArrowUp,
  ArrowDown,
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
  markEpisodesUpToAction,
  deleteMediaAction,
  syncAiredEpisodesAction,
  addMediaAction,
} from "@/app/actions/media-actions";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/app/components/ui/tooltip";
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


function formatRatingWithTotal(value: string | number | null | undefined, total: number = 10): string | null {
  if (!value) return null;
  const str = String(value).trim();
  if (!str || str === "N/A" || str === "null" || str === "undefined") return null;
  if (str.includes(`/${total}`)) return str;

  let num = parseFloat(str.replace("%", ""));
  if (isNaN(num) || num <= 0) return null;

  // If score is on 100-point scale but total is 10 (e.g. 86 or 86%), convert to 8.6
  if (total === 10 && num > 10) {
    num = num / 10;
  }

  const formatted = num % 1 === 0 ? num.toFixed(0) : num.toFixed(1);
  return `${formatted}/${total}`;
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

  const handleMarkUpTo = async (seasonNum: number, epNum: number) => {
    const todayStr = new Date().toISOString().split("T")[0];
    const seasonFloor = seasonNum > 0 ? 1 : 0;
    const isTarget = (ep: EpisodeWatchHistory) =>
      ep.season_number >= seasonFloor &&
      (ep.season_number < seasonNum || (ep.season_number === seasonNum && ep.episode_number <= epNum)) &&
      !!ep.air_date &&
      ep.air_date <= todayStr;

    const previous = episodesState;
    setEpisodesState((prev) => prev.map((ep) => (isTarget(ep) ? { ...ep, is_watched: true } : ep)));

    const res = await markEpisodesUpToAction(item.id, seasonNum, epNum);
    if (!res.success) {
      setEpisodesState(previous);
      toast.error(
        res.error === "AUTH_REQUIRED"
          ? res.message || "Please log in to update watch status."
          : res.message || "Unable to update watch status."
      );
      return;
    }
    toast.success(
      res.updated
        ? `Marked ${res.updated} episode${res.updated === 1 ? "" : "s"} as watched.`
        : "Everything up to that episode is already watched."
    );
    router.refresh();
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

  // Auto-select season: first season with unwatched episodes; if everything is watched, the last season
  const defaultSeason = (() => {
    if (seasonNumbers.length === 0) return 1;
    const firstUnwatchedSeason = seasonNumbers.find((sNum) =>
      episodesBySeason[sNum]?.some((ep) => !ep.is_watched)
    );
    return firstUnwatchedSeason !== undefined
      ? firstUnwatchedSeason
      : seasonNumbers[seasonNumbers.length - 1];
  })();

  const [activeSeason, setActiveSeason] = useState(defaultSeason);

  // Keep activeSeason valid if item or seasons change
  useEffect(() => {
    if (seasonNumbers.length > 0 && !seasonNumbers.includes(activeSeason)) {
      setActiveSeason(defaultSeason);
    }
  }, [item.id, seasonNumbers, defaultSeason, activeSeason]);

  const currentSeasonEpisodes = episodesBySeason[activeSeason] || [];

  // Find the latest/last episode marked as watched in the CURRENT ACTIVE SEASON ONLY
  // Do NOT show if season has 0 watched episodes or if the entire season is already fully watched
  const lastWatchedEpisode = item.media_type === "tv"
    ? (() => {
        const seasonWatchedEps = currentSeasonEpisodes.filter((ep) => ep.is_watched);
        if (seasonWatchedEps.length === 0 || seasonWatchedEps.length === currentSeasonEpisodes.length) {
          return null;
        }
        return [...seasonWatchedEps].sort((a, b) => a.episode_number - b.episode_number)[
          seasonWatchedEps.length - 1
        ];
      })()
    : null;

  const [floatingState, setFloatingState] = useState<{
    visible: boolean;
    direction: "up" | "down";
  }>({ visible: false, direction: "down" });

  const checkLastWatchedVisibility = useCallback(() => {
    if (!lastWatchedEpisode) {
      setFloatingState((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }

    const elementId = `episode-${lastWatchedEpisode.season_number}-${lastWatchedEpisode.episode_number}`;
    const el = document.getElementById(elementId);

    if (el) {
      const rect = el.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      // In view if within visible viewport frame
      const isInView = rect.top >= 60 && rect.bottom <= windowHeight - 40;

      if (isInView) {
        setFloatingState((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      } else {
        if (rect.top < 60) {
          setFloatingState({ visible: true, direction: "up" });
        } else {
          setFloatingState({ visible: true, direction: "down" });
        }
      }
    } else {
      setFloatingState({ visible: false, direction: "down" });
    }
  }, [lastWatchedEpisode]);

  useEffect(() => {
    if (item.media_type !== "tv" || !lastWatchedEpisode) {
      setFloatingState((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }

    checkLastWatchedVisibility();
    const frameId = requestAnimationFrame(checkLastWatchedVisibility);
    const timer = setTimeout(checkLastWatchedVisibility, 50);

    window.addEventListener("scroll", checkLastWatchedVisibility, { passive: true });
    window.addEventListener("resize", checkLastWatchedVisibility);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(timer);
      window.removeEventListener("scroll", checkLastWatchedVisibility);
      window.removeEventListener("resize", checkLastWatchedVisibility);
    };
  }, [item.media_type, lastWatchedEpisode, checkLastWatchedVisibility]);

  const handleScrollToLastWatched = () => {
    if (!lastWatchedEpisode) return;
    const elementId = `episode-${lastWatchedEpisode.season_number}-${lastWatchedEpisode.episode_number}`;
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-primary", "ring-offset-2", "ring-offset-background");
      setTimeout(() => {
        el.classList.remove("ring-2", "ring-primary", "ring-offset-2", "ring-offset-background");
      }, 2200);
    }
  };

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
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => {
                    if (typeof window !== "undefined" && window.history.length > 1) {
                      router.back();
                    } else {
                      router.push("/");
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 sm:px-3.5 rounded-xl text-xs font-semibold bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/10 text-white hover:text-white transition-all shadow-lg cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Go back</TooltipContent>
            </Tooltip>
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
            <div className="space-y-3 flex-1 min-w-0">
              <h1 className="font-heading font-black text-2xl sm:text-4xl leading-tight">
                {item.title}
              </h1>

              {/* Line 1: Metadata Row (Release Year • Runtime • Genres • Certification) */}
              <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap text-xs sm:text-sm font-medium text-muted-foreground">
                {getReleaseYear(item) ? (
                  <span className="text-foreground/90 font-semibold">
                    {getReleaseYear(item)}
                  </span>
                ) : item.next_release_date ? (
                  <span className="text-foreground/90 font-semibold">
                    {formatShortDate(item.next_release_date)}
                  </span>
                ) : null}

                {item.runtime && (
                  <span className="text-foreground/90">
                    {item.runtime}
                  </span>
                )}

                {item.genres && (
                  <span className="text-foreground/90">
                    {item.genres}
                  </span>
                )}

                {isMovieUnreleased && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 border border-amber-500/20 text-amber-400">
                    Unreleased
                  </span>
                )}

                {process.env.NEXT_PUBLIC_SHOW_TMDB_ID === "true" && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-primary/10 text-primary border border-primary/20">
                    TMDb {item.tmdb_id}
                  </span>
                )}
              </div>

              {/* Line 2: Ratings Row (Below Genres, Site Logo on Left, No enclosing badge) */}
              {(() => {
                const isAnime = Boolean(
                  item.genres &&
                  (item.genres.toLowerCase().includes("anime") || item.genres.toLowerCase().includes("animation"))
                );

                const imdbDisplay = formatRatingWithTotal(item.imdb_rating, 10);
                const tomatoesDisplay =
                  item.tomatoes_rating &&
                  item.tomatoes_rating !== "0%" &&
                  item.tomatoes_rating !== "0" &&
                  item.tomatoes_rating !== "N/A"
                    ? item.tomatoes_rating
                    : null;
                const popcornDisplay =
                  item.popcorn_rating &&
                  item.popcorn_rating !== "0%" &&
                  item.popcorn_rating !== "0" &&
                  item.popcorn_rating !== "N/A"
                    ? item.popcorn_rating
                    : null;
                const tmdbDisplay = formatRatingWithTotal(item.tmdb_rating, 10);
                const malDisplay = formatRatingWithTotal(item.anime_rating, 10);
                const mcDisplay =
                  !tomatoesDisplay &&
                  item.metacritic_rating &&
                  item.metacritic_rating !== "0" &&
                  item.metacritic_rating !== "N/A"
                    ? formatRatingWithTotal(item.metacritic_rating, 100)
                    : null;

                const hasAnyRating = Boolean(
                  imdbDisplay || tomatoesDisplay || popcornDisplay || tmdbDisplay || malDisplay || mcDisplay
                );

                if (!hasAnyRating) return null;

                return (
                  <TooltipProvider delayDuration={150}>
                    <div className="flex items-center gap-4 sm:gap-5 flex-wrap pt-0.5">
                      {/* IMDb Rating */}
                      {imdbDisplay && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="inline-flex items-center gap-1.5 select-none cursor-pointer">
                              <svg className="h-3.5 sm:h-4 w-auto flex-shrink-0" viewBox="0 0 575 289.83" fill="none">
                                <rect width="575" height="289.83" rx="40" fill="#f5c518" />
                                <path d="M69.35 58.24L114.98 58.24L114.98 233.89L69.35 233.89L69.35 58.24Z" fill="#000000" />
                                <path d="M201.2 139.15C197.28 112.38 195.1 97.5 194.67 94.53C192.76 80.2 190.94 67.73 189.2 57.09C185.25 57.09 165.54 57.09 130.04 57.09L130.04 232.74L170.01 232.74L170.15 116.76L186.97 232.74L215.44 232.74L231.39 114.18L231.54 232.74L271.38 232.74L271.38 57.09L211.77 57.09L201.2 139.15Z" fill="#000000" />
                                <path d="M346.71 93.63C347.21 95.87 347.47 100.95 347.47 108.89C347.47 115.7 347.47 170.18 347.47 176.99C347.47 188.68 346.71 195.84 345.2 198.48C343.68 201.12 339.64 202.43 333.09 202.43C333.09 190.9 333.09 98.66 333.09 87.13C338.06 87.13 341.45 87.66 343.25 88.7C345.05 89.75 346.21 91.39 346.71 93.63ZM367.32 230.95C372.75 229.76 377.31 227.66 381.01 224.67C384.7 221.67 387.29 217.52 388.77 212.21C390.26 206.91 391.14 196.38 391.14 180.63C391.14 174.47 391.14 125.12 391.14 118.95C391.14 102.33 390.49 91.19 389.48 85.53C388.46 79.86 385.93 74.71 381.88 70.09C377.82 65.47 371.9 62.15 364.12 60.13C356.33 58.11 343.63 57.09 321.54 57.09C319.27 57.09 307.93 57.09 287.5 57.09L287.5 232.74L342.78 232.74C355.52 232.34 363.7 231.75 367.32 230.95Z" fill="#000000" />
                                <path d="M464.76 204.7C463.92 206.93 460.24 208.06 457.46 208.06C454.74 208.06 452.93 206.98 452.01 204.81C451.09 202.65 450.64 197.72 450.64 190C450.64 185.36 450.64 148.22 450.64 143.58C450.64 135.58 451.04 130.59 451.85 128.6C452.65 126.63 454.41 125.63 457.13 125.63C459.91 125.63 463.64 126.76 464.6 129.03C465.55 131.3 466.03 136.15 466.03 143.58C466.03 146.58 466.03 161.58 466.03 188.59C465.74 197.84 465.32 203.21 464.76 204.7ZM406.68 231.21L447.76 231.21C449.47 224.5 450.41 220.77 450.6 220.02C454.32 224.52 458.41 227.9 462.9 230.14C467.37 232.39 474.06 233.51 479.24 233.51C486.45 233.51 492.67 231.62 497.92 227.83C503.16 224.05 506.5 219.57 507.92 214.42C509.34 209.26 510.05 201.42 510.05 190.88C510.05 185.95 510.05 146.53 510.05 141.6C510.05 131 509.81 124.08 509.34 120.83C508.87 117.58 507.47 114.27 505.14 110.88C502.81 107.49 499.42 104.86 494.98 102.98C490.54 101.1 485.3 100.16 479.26 100.16C474.01 100.16 467.29 101.21 462.81 103.28C458.34 105.35 454.28 108.49 450.64 112.7C450.64 108.89 450.64 89.85 450.64 55.56L406.68 55.56L406.68 231.21Z" fill="#000000" />
                              </svg>
                              <span className="text-xs sm:text-sm font-bold text-foreground">
                                {imdbDisplay}
                              </span>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent side="top">IMDb</TooltipContent>
                        </Tooltip>
                      )}

                      {/* Rotten Tomatoes Critic Score */}
                      {tomatoesDisplay && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="inline-flex items-center gap-1.5 select-none cursor-pointer">
                              <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 32 32" fill="none">
                                <ellipse cx="16" cy="18" rx="13" ry="12" fill="#FA320A" />
                                <path d="M16 8C14 4 10 3 8 4C10 6 13 8 15 9C13 9 10 9 7 11C10 12 13 11 15 10C16 11 15 13 14 15C16 13 17 11 17 10C18 11 20 12 23 11C20 9 18 9 17 9C19 8 22 6 24 4C22 3 18 4 16 8Z" fill="#13AC2C" />
                              </svg>
                              <span className="text-xs sm:text-sm font-bold text-foreground">
                                {tomatoesDisplay}
                              </span>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent side="top">Rotten Tomatoes</TooltipContent>
                        </Tooltip>
                      )}

                      {/* Rotten Tomatoes Audience / Popcorn Score */}
                      {popcornDisplay && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="inline-flex items-center gap-1.5 select-none cursor-pointer">
                              <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 32 32" fill="none">
                                <circle cx="11" cy="9" r="3.5" fill="#FFE169" />
                                <circle cx="16" cy="7.5" r="4" fill="#FFF275" />
                                <circle cx="21" cy="9" r="3.5" fill="#FFE169" />
                                <circle cx="13.5" cy="11" r="3" fill="#FFF275" />
                                <circle cx="18.5" cy="11" r="3" fill="#FFF275" />
                                <path d="M8 13L10.5 28H21.5L24 13H8Z" fill="#E52322" />
                                <path d="M12 13L13.5 28H15L14 13H12Z" fill="#FFFFFF" />
                                <path d="M17 13L17 28H18.5L20 13H17Z" fill="#FFFFFF" />
                              </svg>
                              <span className="text-xs sm:text-sm font-bold text-foreground">
                                {popcornDisplay}
                              </span>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent side="top">Popcornmeter</TooltipContent>
                        </Tooltip>
                      )}

                      {/* TMDb Rating */}
                      {tmdbDisplay && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="inline-flex items-center gap-1.5 select-none cursor-pointer">
                              <svg className="h-3 sm:h-3.5 w-auto flex-shrink-0" viewBox="0 0 34 15" fill="none">
                                <text x="0" y="6.2" fill="#90cea1" fontSize="7" fontFamily="system-ui, -apple-system, sans-serif" fontWeight="900" letterSpacing="-0.3px">TM</text>
                                <rect x="12.5" y="1" width="19" height="5.5" rx="2.75" fill="#01b4e4" />
                                <rect x="0" y="8.5" width="19" height="5.5" rx="2.75" fill="#90cea1" />
                                <text x="21" y="13.7" fill="#01b4e4" fontSize="7" fontFamily="system-ui, -apple-system, sans-serif" fontWeight="900" letterSpacing="-0.3px">DB</text>
                              </svg>
                              <span className="text-xs sm:text-sm font-bold text-foreground">
                                {tmdbDisplay}
                              </span>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent side="top">TMDb</TooltipContent>
                        </Tooltip>
                      )}

                      {/* MyAnimeList Score */}
                      {malDisplay && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="inline-flex items-center gap-1.5 select-none cursor-pointer">
                              <svg className="w-5 sm:w-6 h-3.5 sm:h-4 flex-shrink-0" viewBox="0 0 30 18" aria-hidden="true">
                                <rect width="30" height="18" rx="3" fill="#2E51A2" />
                                <text x="15" y="13" textAnchor="middle" fontSize="10" fontWeight="800" fontFamily="Arial, sans-serif" fill="#fff">MAL</text>
                              </svg>
                              <span className="text-xs sm:text-sm font-bold text-foreground">
                                {malDisplay}
                              </span>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent side="top">MyAnimeList</TooltipContent>
                        </Tooltip>
                      )}

                      {/* Metacritic (fallback if no RT) */}
                      {mcDisplay && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="inline-flex items-center gap-1.5 select-none cursor-pointer">
                              <span className="bg-[#333333] border border-white/20 text-[#66cc33] font-mono font-bold text-[10px] px-1.5 py-0.5 rounded leading-none">
                                MC
                              </span>
                              <span className="text-xs sm:text-sm font-bold text-foreground">
                                {mcDisplay}
                              </span>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent side="top">Metacritic</TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </TooltipProvider>
                );
              })()}

              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed pt-1 max-w-2xl">
                {item.overview || "No detailed synopsis available for this title."}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* TV Series Season & Episode Tracker Section */}
      {item.media_type === "tv" && seasonNumbers.length > 0 && (
        <div id="season-episode-tracker" className="bg-card border border-border/60 rounded-3xl p-6 sm:p-8 space-y-6 shadow-md">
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
                  onMarkUpTo={handleMarkUpTo}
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

      {/* Floating Scroll to Last Watched Episode Button */}
      {item.media_type === "tv" && lastWatchedEpisode && floatingState.visible && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in zoom-in-95 duration-200">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={handleScrollToLastWatched}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs shadow-2xl shadow-primary/30 border border-primary/30 hover:scale-105 active:scale-95 transition-all cursor-pointer group backdrop-blur-md"
                aria-label={`Scroll to last watched episode S${lastWatchedEpisode.season_number}E${lastWatchedEpisode.episode_number}`}
              >
                {floatingState.direction === "up" ? (
                  <ArrowUp className="w-4 h-4 animate-bounce" />
                ) : (
                  <ArrowDown className="w-4 h-4 animate-bounce" />
                )}
                <span className="hidden sm:inline">
                  Last Watched (S{lastWatchedEpisode.season_number}E{lastWatchedEpisode.episode_number})
                </span>
                <span className="sm:hidden">
                  S{lastWatchedEpisode.season_number}E{lastWatchedEpisode.episode_number}
                </span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="left">
              Scroll to last watched episode (S{lastWatchedEpisode.season_number}E{lastWatchedEpisode.episode_number})
            </TooltipContent>
          </Tooltip>
        </div>
      )}
    </div>
  );
}

function DetailEpisodeRow({
  mediaId,
  episode,
  onToggleEpisode,
  onMarkUpTo,
  onUpdate,
  disabled = false,
}: {
  mediaId: number;
  episode: EpisodeWatchHistory;
  onToggleEpisode?: (seasonNum: number, epNum: number, newWatched: boolean) => void;
  onMarkUpTo?: (seasonNum: number, epNum: number) => void;
  onUpdate: () => void;
  disabled?: boolean;
}) {
  const [isWatched, setIsWatched] = useState(episode.is_watched);
  const [isUpdating, setIsUpdating] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);

  const openMenu = (clientX: number, clientY: number) => {
    setMenu({
      x: Math.max(8, Math.min(window.innerWidth - 8, clientX)),
      y: Math.max(8, clientY),
    });
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    cancelLongPress();
    longPressTimerRef.current = setTimeout(() => {
      longPressTimerRef.current = null;
      suppressClickRef.current = true;
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        try { navigator.vibrate(40); } catch {}
      }
      openMenu(touch.clientX, touch.clientY);
    }, 500);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    const start = touchStartRef.current;
    if (!touch || !start) return;
    if (Math.abs(touch.clientX - start.x) > 10 || Math.abs(touch.clientY - start.y) > 10) {
      cancelLongPress();
    }
  };

  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      setMenu(null);
    };
    const closeAlways = () => setMenu(null);
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    window.addEventListener("scroll", closeAlways, true);
    window.addEventListener("resize", closeAlways);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
      window.removeEventListener("scroll", closeAlways, true);
      window.removeEventListener("resize", closeAlways);
    };
  }, [menu]);

  useEffect(() => cancelLongPress, []);

  useEffect(() => {
    setIsWatched(episode.is_watched);
  }, [episode.is_watched]);

  const today = new Date().toISOString().split("T")[0];
  const isAired = episode.air_date ? episode.air_date <= today : true;

  const handleToggle = async () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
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
      id={`episode-${episode.season_number}-${episode.episode_number}`}
      onClick={handleToggle}
      onContextMenu={(e) => {
        if (disabled || !isAired || !onMarkUpTo || isWatched) return;
        e.preventDefault();
        cancelLongPress();
        openMenu(e.clientX, e.clientY);
      }}
      onTouchStart={onMarkUpTo && !disabled && isAired && !isWatched ? handleTouchStart : undefined}
      onTouchMove={handleTouchMove}
      onTouchEnd={cancelLongPress}
      onTouchCancel={cancelLongPress}
      className={`group relative rounded-2xl border transition-all flex items-stretch justify-between overflow-hidden [-webkit-touch-callout:none] ${disabled || !isAired ? "pointer-events-none select-none opacity-60" : "cursor-pointer select-none"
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

      {menu &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: `${menu.y}px`, left: `${menu.x}px` }}
            className="fixed z-[200] w-max max-w-[calc(100vw-1rem)] -translate-x-1/2 mt-2 bg-secondary border border-border shadow-2xl ring-1 ring-black/5 rounded-2xl p-1 animate-in fade-in zoom-in-95 duration-150 select-none"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            <button
              onClick={() => {
                setMenu(null);
                onMarkUpTo?.(episode.season_number, episode.episode_number);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-transparent whitespace-nowrap text-xs font-semibold text-foreground/90 [@media(hover:hover)]:hover:text-foreground [@media(hover:hover)]:hover:bg-foreground/10 [@media(hover:hover)]:hover:border-border/40 active:bg-foreground/10 transition-colors cursor-pointer outline-none [-webkit-tap-highlight-color:transparent]"
            >
              <CheckCheck className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              <span>Mark all up to S{episode.season_number}E{episode.episode_number} watched</span>
            </button>
          </div>,
          document.body
        )}
    </div>
  );
}
