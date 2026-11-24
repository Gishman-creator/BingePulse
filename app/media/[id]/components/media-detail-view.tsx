"use client";

import { memo, useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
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
  X,
  Tv,
  Clapperboard,
  Star,
} from "lucide-react";
import { MediaWithWatchState, EpisodeWatchHistory } from "@/lib/types";
import type { TmdbSeasonInfo, TmdbTrailer } from "@/lib/tmdb";
import { TrailerDialog, YouTubeLogo } from "./trailer-dialog";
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
import { useTitlePanel } from "@/app/components/title-panel/title-panel-context";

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

type LiveRatings = Partial<
  Pick<
    MediaWithWatchState,
    | "imdb_rating"
    | "tomatoes_rating"
    | "popcorn_rating"
    | "tmdb_rating"
    | "anime_rating"
    | "metacritic_rating"
    | "certification"
    | "age_rating"
  >
>;

export function MediaDetailView({ item: savedItem, isTracked = true }: MediaDetailViewProps) {
  const router = useRouter();

  // The page shows what is saved in the database straight away. Fresh ratings are fetched in the background
  // and swapped in only if something actually changed.
  const [live, setLive] = useState<{ id: number; values: LiveRatings } | null>(null);
  useEffect(() => {
    if (!isTracked) return;
    const controller = new AbortController();
    fetch(`/api/title-refresh?id=${savedItem.id}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { changed?: boolean; values?: LiveRatings } | null) => {
        if (data?.changed && data.values) setLive({ id: savedItem.id, values: data.values });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [savedItem.id, isTracked]);
  const item = useMemo(
    () => (live && live.id === savedItem.id ? { ...savedItem, ...live.values } : savedItem),
    [savedItem, live]
  );
  // Non-null when shown in the side panel / bottom sheet instead of as a full page
  const panel = useTitlePanel();
  const embedded = panel !== null;
  const [isMovieWatched, setIsMovieWatched] = useState(
    item.watch_state?.is_movie_watched || false
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const [isMarkingSeason, setIsMarkingSeason] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Trailer (YouTube, via TMDb): looked up quietly in the background; the button only appears if there is one
  const [trailer, setTrailer] = useState<TmdbTrailer | null>(null);
  const [showTrailer, setShowTrailer] = useState(false);
  useEffect(() => {
    setTrailer(null);
    setShowTrailer(false);
    const controller = new AbortController();
    fetch(`/api/trailer?tmdb=${savedItem.tmdb_id}&type=${savedItem.media_type}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((t: TmdbTrailer | null) => setTrailer(t && t.key ? t : null))
      .catch(() => {});
    return () => controller.abort();
  }, [savedItem.tmdb_id, savedItem.media_type]);
  const [episodesState, setEpisodesState] = useState<EpisodeWatchHistory[]>(item.episodes || []);

  useEffect(() => {
    setEpisodesState(item.episodes || []);
  }, [item.episodes]);

  useEffect(() => {
    panel?.scrollRef.current?.scrollTo({ top: 0 });
  }, [item.id, panel]);

  const handleSingleEpisodeToggle = useCallback((seasonNum: number, epNum: number, newWatched: boolean) => {
    setEpisodesState((prev) =>
      prev.map((ep) => {
        if (ep.season_number === seasonNum && ep.episode_number === epNum) {
          return { ...ep, is_watched: newWatched };
        }
        return ep;
      })
    );
  }, []);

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

  const markUpToRef = useRef(handleMarkUpTo);
  markUpToRef.current = handleMarkUpTo;
  const stableMarkUpTo = useCallback((seasonNum: number, epNum: number) => markUpToRef.current(seasonNum, epNum), []);
  const refreshPage = useCallback(() => router.refresh(), [router]);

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
      const href = `/media/${item.media_type}-${slugify(item.title)}-${res.id}`;
      // Inside the panel the URL is swapped in place; as a full page it is a normal navigation
      if (embedded) router.replace(href);
      else router.push(href);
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
      if (panel) {
        // Close the panel (back to the page underneath), then refresh its data
        panel.close();
        window.setTimeout(() => router.refresh(), 450);
      } else {
        router.push("/");
        router.refresh();
      }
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

  // ── Season switching: tabs, swipe, horizontal scroll ──
  // The episode list of the selected season is shown in a "stage" together with its neighbours. While you swipe, the
  // lists follow your finger; on release (or when a tab is tapped) they glide the rest of the way, and the new season
  // becomes the selected one when they arrive.
  const SEASON_GAP = 28; // px of space between two seasons' episode lists while they slide
  const [stage, setStage] = useState<{
    width: number;
    minHeight: number;
    neighbors: { season: number; side: -1 | 1 }[];
  } | null>(null);
  const [settlingTo, setSettlingTo] = useState<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const neighborEls = useRef<Record<string, HTMLDivElement | null>>({});
  const stageWidth = useRef(0);
  const stageBusy = useRef(false);
  const pendingSettle = useRef<{ side: -1 | 0 | 1; target: number | null; ms: number } | null>(null);
  const activeSeasonRef = useRef(activeSeason);
  activeSeasonRef.current = activeSeason;
  const seasonNumbersRef = useRef(seasonNumbers);
  seasonNumbersRef.current = seasonNumbers;

  const placePillRef = useRef<(season: number, ms: number) => void>(() => {});

  const applyStageOffset = useCallback((offset: number, ms: number) => {
    const step = stageWidth.current + SEASON_GAP;
    const transition = ms ? `transform ${ms}ms cubic-bezier(0.22, 1, 0.36, 1)` : "none";
    const place = (el: HTMLElement | null | undefined, x: number) => {
      if (!el) return;
      el.style.transition = transition;
      el.style.transform = `translate3d(${x}px, 0, 0)`;
    };
    place(gridRef.current, offset);
    for (const [side, el] of Object.entries(neighborEls.current)) place(el, Number(side) * step + offset);
  }, []);

  const beginStage = useCallback((neighbors: { season: number; side: -1 | 1 }[]) => {
    if (stageBusy.current) return false;
    const width = stageRef.current?.clientWidth ?? 0;
    if (!width) return false;
    stageWidth.current = width;
    stageBusy.current = true;
    setStage({ width, minHeight: gridRef.current?.offsetHeight ?? 0, neighbors });
    return true;
  }, []);

  /** Glide to rest: side +1 = next season, -1 = previous season, 0 = stay on the current one */
  const settleStage = useCallback(
    (side: -1 | 0 | 1, target: number | null, ms: number) => {
      setSettlingTo(target);
      if (target === null) placePillRef.current(activeSeasonRef.current, ms);
      applyStageOffset(-side * (stageWidth.current + SEASON_GAP), ms);
      window.setTimeout(() => {
        if (gridRef.current) {
          gridRef.current.style.transition = "";
          gridRef.current.style.transform = "";
        }
        if (target !== null) setActiveSeason(target);
        setSettlingTo(null);
        setStage(null);
        stageBusy.current = false;
      }, ms + 40);
    },
    [applyStageOffset]
  );

  // Keep the neighbouring seasons mounted (off screen) once the page has settled. Building them in the middle of a
  // swipe is what makes the first swipe stutter.
  const [warm, setWarm] = useState(false);
  const [restWidth, setRestWidth] = useState(0);
  useEffect(() => {
    setWarm(false);
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const wake = () => setWarm(true);
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(wake, { timeout: 900 });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(wake, 500);
    return () => window.clearTimeout(id);
  }, [activeSeason]);
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setRestWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [seasonNumbers.length]);

  // A neighbour that mounts in the middle of a drag must start where the finger already is, not at rest
  const dragOffset = useRef(0);
  useLayoutEffect(() => {
    if (stage) applyStageOffset(dragOffset.current, 0);
  }, [stage, applyStageOffset]);

  // Once the neighbouring list is mounted at its starting position, start the glide
  useLayoutEffect(() => {
    const pending = pendingSettle.current;
    if (!stage || !pending) return;
    pendingSettle.current = null;
    gridRef.current?.getBoundingClientRect(); // make sure the start position is painted first
    settleStage(pending.side, pending.target, pending.ms);
  }, [stage, settleStage]);

  const changeSeason = useCallback(
    (next: number) => {
      const current = activeSeasonRef.current;
      if (next === current || !seasonNumbersRef.current.includes(next)) return;
      const side = next > current ? 1 : -1;
      if (beginStage([{ season: next, side }])) pendingSettle.current = { side, target: next, ms: 700 };
    },
    [beginStage]
  );
  const goToSeason = useCallback(
    (delta: number) => {
      const idx = seasonNumbersRef.current.indexOf(activeSeasonRef.current);
      const next = seasonNumbersRef.current[idx + delta];
      if (idx === -1 || next === undefined) return;
      changeSeason(next);
    },
    [changeSeason]
  );
  const goToSeasonRef = useRef(goToSeason);
  goToSeasonRef.current = goToSeason;

  const episodesSectionRef = useRef<HTMLElement>(null);

  // The highlighted pill behind the selected season tab glides to the new tab, and follows the finger while swiping
  const pillRef = useRef<HTMLSpanElement>(null);
  const placePill = useCallback((season: number, ms: number) => {
    const pill = pillRef.current;
    const tab = document.getElementById(`season-tab-${season}`);
    if (!pill || !tab) return;
    const ease = `${ms}ms cubic-bezier(0.22, 1, 0.36, 1)`;
    pill.style.transition = ms ? `transform ${ease}, width ${ease}` : "none";
    pill.style.width = `${tab.offsetWidth}px`;
    pill.style.transform = `translateX(${tab.offsetLeft}px)`;
  }, []);
  placePillRef.current = placePill;
  const shownSeason = settlingTo ?? activeSeason;
  const watchedSignature = seasonNumbers
    .map((n) => (episodesBySeason[n] || []).filter((e) => e.is_watched).length)
    .join(",");
  const pillPlaced = useRef(false);
  useLayoutEffect(() => {
    placePill(shownSeason, pillPlaced.current ? 520 : 0);
    pillPlaced.current = true;
  }, [shownSeason, watchedSignature, placePill]);

  // Tab sizes can change after the first paint (fonts loading, the screen being resized): keep the pill on its tab
  const shownSeasonRef = useRef(shownSeason);
  shownSeasonRef.current = shownSeason;
  useEffect(() => {
    const bar = pillRef.current?.parentElement;
    if (!bar) return;
    const sync = () => {
      if (!stageBusy.current) placePill(shownSeasonRef.current, 0);
    };
    const observer = new ResizeObserver(sync);
    observer.observe(bar);
    bar.querySelectorAll("button").forEach((b) => observer.observe(b));
    const frame = requestAnimationFrame(sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [placePill, seasonNumbers.length]);

  const seasonTabsMounted = useRef(false);
  useEffect(() => {
    // Keep the selected season's tab visible in the tab bar. Only the tab bar itself scrolls, sideways:
    // scrollIntoView would also scroll the whole page / sheet vertically.
    if (!seasonTabsMounted.current) {
      seasonTabsMounted.current = true;
      return;
    }
    const tab = document.getElementById(`season-tab-${shownSeason}`);
    const bar = tab?.parentElement;
    if (!tab || !bar) return;
    bar.scrollTo({ left: tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
  }, [shownSeason]);

  useEffect(() => {
    // Sideways wheel / trackpad scrolling over the episode list moves between seasons
    const el = episodesSectionRef.current;
    if (!el) return;
    let accumulated = 0;
    let lockedUntil = 0;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2) return;
      if ((e.target as Element | null)?.closest("[data-no-swipe]")) return;
      e.preventDefault(); // also stops the browser's swipe-to-go-back
      const now = Date.now();
      if (now < lockedUntil) return;
      accumulated += e.deltaX;
      if (Math.abs(accumulated) >= 80) {
        goToSeasonRef.current(accumulated > 0 ? 1 : -1);
        accumulated = 0;
        lockedUntil = now + 450;
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [seasonNumbers.length]);

  // Swiping left / right over the episodes: the lists follow the finger, then settle on release
  useEffect(() => {
    const el = episodesSectionRef.current;
    if (!el) return;
    const g = { mode: "idle" as "idle" | "undecided" | "drag" | "ignore", x0: 0, y0: 0, x: 0, lastX: 0, lastT: 0, v: 0 };
    const adjacent = () => {
      const list = seasonNumbersRef.current;
      const idx = list.indexOf(activeSeasonRef.current);
      return { prev: idx > 0 ? list[idx - 1] : null, next: idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null };
    };
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t || stageBusy.current || (e.target as Element).closest("[data-no-swipe]")) {
        g.mode = "ignore";
        return;
      }
      g.mode = "undecided";
      g.x0 = t.clientX;
      g.y0 = t.clientY;
      g.lastX = t.clientX;
      g.lastT = performance.now();
      g.v = 0;
    };
    const onMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t || g.mode === "idle" || g.mode === "ignore") return;
      if (g.mode === "undecided") {
        const dx = t.clientX - g.x0;
        const dy = t.clientY - g.y0;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        const { prev, next } = adjacent();
        const neighbors: { season: number; side: -1 | 1 }[] = [];
        if (prev !== null) neighbors.push({ season: prev, side: -1 });
        if (next !== null) neighbors.push({ season: next, side: 1 });
        if (Math.abs(dx) > Math.abs(dy) * 1.2 && neighbors.length > 0 && beginStage(neighbors)) {
          g.mode = "drag";
          g.x0 = t.clientX; // start from zero so the lists do not jump
          dragOffset.current = 0;
        } else {
          g.mode = "ignore";
          return;
        }
      }
      if (e.cancelable) e.preventDefault();
      const { prev, next } = adjacent();
      let x = t.clientX - g.x0;
      if ((x > 0 && prev === null) || (x < 0 && next === null)) x *= 0.25; // nothing there: resist
      g.x = x;
      dragOffset.current = x;
      const now = performance.now();
      g.v = 0.7 * g.v + 0.3 * ((t.clientX - g.lastX) / Math.max(1, now - g.lastT));
      g.lastX = t.clientX;
      g.lastT = now;
      applyStageOffset(x, 0);
      // Slide the tab highlight between the two tabs in step with the swipe
      const pill = pillRef.current;
      const from = document.getElementById(`season-tab-${activeSeasonRef.current}`);
      const toSeason = x < 0 ? next : prev;
      const to = toSeason !== null ? document.getElementById(`season-tab-${toSeason}`) : null;
      if (pill && from) {
        const progress = Math.min(1, Math.abs(x) / (stageWidth.current + SEASON_GAP));
        const left = to ? from.offsetLeft + (to.offsetLeft - from.offsetLeft) * progress : from.offsetLeft;
        const width = to ? from.offsetWidth + (to.offsetWidth - from.offsetWidth) * progress : from.offsetWidth;
        pill.style.transition = "none";
        pill.style.width = `${width}px`;
        pill.style.transform = `translateX(${left}px)`;
      }
    };
    const onEnd = () => {
      if (g.mode !== "drag") {
        g.mode = "idle";
        return;
      }
      g.mode = "idle";
      dragOffset.current = 0;
      const { prev, next } = adjacent();
      const width = stageWidth.current;
      const far = width * 0.25;
      let side: -1 | 0 | 1 = 0;
      if ((g.x < -far || (g.v < -0.45 && g.x < -20)) && next !== null) side = 1;
      else if ((g.x > far || (g.v > 0.45 && g.x > 20)) && prev !== null) side = -1;
      // Finish at roughly the speed of the swipe
      const remaining = side === 0 ? Math.abs(g.x) : width + SEASON_GAP - Math.abs(g.x);
      const ms = Math.round(Math.min(700, Math.max(260, remaining / Math.max(Math.abs(g.v), 0.45))));
      settleStage(side, side === 1 ? next : side === -1 ? prev : null, ms);
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [seasonNumbers.length, beginStage, applyStageOffset, settleStage]);

  // ── Season summary (year, dates, runtime + TMDb score / synopsis) ──
  // Loaded for the selected season and the ones next to it, so a neighbour can slide in with its details already there.
  const [seasonInfos, setSeasonInfos] = useState<Record<number, TmdbSeasonInfo | null>>({});
  const seasonInfoRequested = useRef(new Set<string>());
  useEffect(() => {
    if (item.media_type !== "tv" || seasonNumbers.length === 0) return;
    const idx = seasonNumbers.indexOf(activeSeason);
    const wanted = [activeSeason, seasonNumbers[idx - 1], seasonNumbers[idx + 1]].filter(
      (n): n is number => typeof n === "number"
    );
    for (const sn of wanted) {
      const key = `${item.tmdb_id}:${sn}`;
      if (seasonInfoRequested.current.has(key)) continue;
      seasonInfoRequested.current.add(key);
      fetch(`/api/season-info?tmdb=${item.tmdb_id}&season=${sn}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((info: TmdbSeasonInfo | null) => setSeasonInfos((prev) => ({ ...prev, [sn]: info })))
        .catch(() => {});
    }
  }, [item.tmdb_id, item.media_type, activeSeason, seasonNumbers]);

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
      // Visible frame: the panel's scroll area, or the window (below the sticky site header) for a full page
      const frame = panel?.scrollRef.current?.getBoundingClientRect();
      const frameTop = (frame ? frame.top : 0) + (embedded ? 56 : 120);
      const frameBottom = (frame ? frame.bottom : window.innerHeight) - 40;
      const isInView = rect.top >= frameTop && rect.bottom <= frameBottom;

      // Return the previous state object when nothing changed so scrolling never re-renders the whole page
      if (isInView) {
        setFloatingState((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      } else {
        const direction = rect.top < frameTop ? "up" : "down";
        setFloatingState((prev) => (prev.visible && prev.direction === direction ? prev : { visible: true, direction }));
      }
    } else {
      setFloatingState((prev) => (!prev.visible && prev.direction === "down" ? prev : { visible: false, direction: "down" }));
    }
  }, [lastWatchedEpisode, panel, embedded]);

  useEffect(() => {
    if (item.media_type !== "tv" || !lastWatchedEpisode) {
      setFloatingState((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }

    checkLastWatchedVisibility();
    const frameId = requestAnimationFrame(checkLastWatchedVisibility);
    const timer = setTimeout(checkLastWatchedVisibility, 50);

    // Measure at most once per animation frame (reading layout on every raw scroll event causes jank)
    let pending = 0;
    const onScroll = () => {
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        checkLastWatchedVisibility();
      });
    };
    const scrollTarget: HTMLElement | Window = panel?.scrollRef.current ?? window;
    scrollTarget.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(pending);
      clearTimeout(timer);
      scrollTarget.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [item.media_type, lastWatchedEpisode, checkLastWatchedVisibility, panel]);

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

  const genreList = item.genres
    ? item.genres.split(",").map((g) => g.trim()).filter(Boolean)
    : [];
  const metaYear = getReleaseYear(item) || (item.next_release_date ? formatShortDate(item.next_release_date) : null);
  const stickyTop = embedded ? "top-0" : "top-16";
  const pad = "px-4 sm:px-6 lg:px-4";

  const seasonIdx = seasonNumbers.indexOf(activeSeason);
  const adjacentNeighbors: { season: number; side: -1 | 1 }[] = [];
  if (seasonIdx > 0) adjacentNeighbors.push({ season: seasonNumbers[seasonIdx - 1], side: -1 });
  if (seasonIdx >= 0 && seasonIdx < seasonNumbers.length - 1) {
    adjacentNeighbors.push({ season: seasonNumbers[seasonIdx + 1], side: 1 });
  }
  const renderNeighbors = stage ? stage.neighbors : warm && restWidth > 0 ? adjacentNeighbors : [];
  const neighborWidth = stage?.width ?? restWidth;

  const markSeasonWatched = async () => {
    if (isMarkingSeason) return;
    setIsMarkingSeason(true);
    // Optimistic update, rolled back if the server does not accept it (not logged in, error, network failure)
    const previousEpisodes = episodesState;
    const today = new Date().toISOString().split("T")[0];
    setEpisodesState((prev) =>
      prev.map((ep) => {
        if (ep.season_number === activeSeason) {
          const isAired = ep.air_date ? ep.air_date <= today : true;
          if (isAired) return { ...ep, is_watched: true };
        }
        return ep;
      })
    );
    let res: Awaited<ReturnType<typeof markSeasonWatchedAction>>;
    try {
      res = await markSeasonWatchedAction(item.id, activeSeason);
    } catch {
      setIsMarkingSeason(false);
      setEpisodesState(previousEpisodes);
      toast.error("Unable to update season watch status. Check your connection and try again.");
      return;
    }
    setIsMarkingSeason(false);
    if (res.error === "AUTH_REQUIRED") {
      setEpisodesState(previousEpisodes);
      toast.error(res.message || "Please log in to update watch status.");
      return;
    }
    if (!res.success) {
      setEpisodesState(previousEpisodes);
      toast.error(res.message || "Unable to update season watch status.");
      return;
    }
    if (res.message) {
      if (res.warning) toast(res.message, { icon: "⚠️" });
      else toast.success(res.message);
    }
    router.refresh();
  };

  return (
    <div className="relative pb-12">
      {/* ───────────── Hero ───────────── */}
      <section className="relative isolate">
        {/* Blurred backdrop that melts into the page background */}
        <div
          className={`absolute inset-x-0 top-0 h-[calc(26rem+2px)] -z-10 overflow-hidden ${
            embedded ? "" : "rounded-3xl"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.backdrop_path || item.poster_path || ""}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="w-full h-full object-cover object-top scale-105 opacity-100 dark:opacity-70"
          />
          {/* Light mode keeps the cover vivid; dark mode dims it more */}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/10 to-background/30 dark:from-background/10 dark:via-background/55 dark:to-background" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/45 via-transparent to-background/5 dark:from-background/60 dark:to-background/20" />
          {/* Strong fade into the page at the bottom. It also reaches past the edge so no seam line is left. */}
          <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-background from-15% via-background/85 to-transparent" />
        </div>

        {/* Top bar: close / back + type badge */}
        <div className={`${pad} pt-4 flex items-center justify-between gap-3`}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => {
                  if (embedded) {
                    panel?.close();
                  } else if (typeof window !== "undefined" && window.history.length > 1) {
                    router.back();
                  } else {
                    router.push("/");
                  }
                }}
                aria-label={embedded ? "Close title" : "Go back"}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-xs font-semibold bg-black/60 hover:bg-black/75 border border-white/10 text-white transition-all shadow-lg cursor-pointer"
              >
                {embedded ? <X className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                <span>{embedded ? "Close" : "Back"}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{embedded ? "Close (Esc)" : "Go back"}</TooltipContent>
          </Tooltip>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-xs font-semibold bg-black/60 border border-white/10 text-white shadow-lg">
              {item.media_type === "movie" ? (
                <Clapperboard className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Tv className="w-3.5 h-3.5 text-indigo-300" />
              )}
              {item.media_type === "movie" ? "Movie" : "TV Series"}
            </div>
            {isTracked && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={handleDeleteClick}
                    aria-label="Remove title"
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-xs font-semibold bg-black/60 hover:bg-destructive hover:border-destructive border border-white/10 text-white shadow-lg transition-all cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Remove</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Remove from library</TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>

        {/* Poster + headline info */}
        <div className={`${pad} pt-10 sm:pt-16 flex flex-col sm:flex-row gap-6 sm:gap-8 sm:items-end`}>
          <div className="w-36 sm:w-52 flex-shrink-0 aspect-[2/3] rounded-2xl overflow-hidden bg-muted shadow-2xl shadow-black/50 ring-1 ring-white/15">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.poster_path || item.backdrop_path || ""}
              alt={item.title}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 min-w-0 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap text-xs font-semibold">
                {metaYear && <span className="text-foreground">{metaYear}</span>}
                {item.runtime && (
                  <>
                    <span className="text-muted-foreground/50">•</span>
                    <span className="text-foreground/90">{item.runtime}</span>
                  </>
                )}
                {(item.certification || item.age_rating) && (
                  <span className="px-1.5 py-0.5 rounded-md bg-foreground/10 text-[10px] font-bold text-foreground/90">
                    {item.certification || item.age_rating}
                  </span>
                )}
                {isMovieUnreleased && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 border border-amber-500/20 text-amber-400">
                    Unreleased
                  </span>
                )}
                {process.env.NEXT_PUBLIC_SHOW_TMDB_ID === "true" && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-primary/10 text-primary">
                    TMDb {item.tmdb_id}
                  </span>
                )}
              </div>

              <h1 className="font-heading font-black text-3xl sm:text-5xl leading-[1.05] tracking-tight text-balance">
                {item.title}
              </h1>
            </div>

            {genreList.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {genreList.map((genre) => (
                  <span
                    key={genre}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-foreground/[0.06] border border-border/60 text-foreground/80"
                  >
                    {genre}
                  </span>
                ))}
              </div>
            )}

            <RatingsRow item={item} />

            {/* Actions */}
            <div className="flex items-center gap-2.5 flex-wrap pt-1">
              {trailer && (
                <button
                  onClick={() => setShowTrailer(true)}
                  className="group h-11 pl-3.5 pr-5 rounded-xl text-sm font-bold flex items-center gap-2.5 bg-card hover:bg-card-hover border border-border/70 text-foreground shadow-[0_6px_16px_-4px_rgb(0_0_0/0.4),inset_0_1px_0_rgb(255_255_255/0.1)] hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-6px_rgb(0_0_0/0.5),inset_0_1px_0_rgb(255_255_255/0.12)] active:translate-y-0 active:shadow-[0_2px_6px_-2px_rgb(0_0_0/0.45),inset_0_1px_0_rgb(255_255_255/0.08)] transition-all duration-200 cursor-pointer"
                >
                  <YouTubeLogo className="w-7 h-5 drop-shadow-sm transition-transform duration-200 group-hover:scale-110" />
                  Watch Trailer
                </button>
              )}
              {!isTracked ? (
                <button
                  onClick={handleTrack}
                  disabled={isTracking}
                  className="h-11 px-5 rounded-xl text-sm font-bold bg-primary hover:bg-primary/90 text-primary-foreground transition-all flex items-center gap-2 shadow-lg shadow-primary/25 cursor-pointer disabled:opacity-60"
                >
                  {isTracking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  {isTracking ? "Tracking..." : "Track Title"}
                </button>
              ) : (
                <>
                  {item.media_type === "movie" && !isMovieUnreleased && (
                    <button
                      onClick={handleToggleMovie}
                      className={`h-11 px-5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                        isMovieWatched
                          ? "bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25"
                          : "bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/25"
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {isMovieWatched ? "Watched" : "Mark as Watched"}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ───────────── Body ───────────── */}
      <div className={`${pad} mt-8 space-y-6`}>
        {/* Synopsis */}
        <section>
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
            Synopsis
          </h2>
          <p className="text-sm sm:text-[15px] text-foreground/90 leading-relaxed">
            {item.overview || "No detailed synopsis available for this title."}
          </p>
        </section>

        {/* TV progress */}
        {isTracked && item.media_type === "tv" && totalEps > 0 && (
          <section>
            <div className="flex items-end justify-between gap-4 mb-3">
              <div>
                <h2 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                  Your progress
                </h2>
                <p className="font-heading font-extrabold text-2xl mt-1">
                  {watchedEps}
                  <span className="text-muted-foreground font-bold text-base"> / {totalEps} episodes</span>
                </p>
              </div>
              <span className="font-heading font-black text-3xl text-primary tabular-nums">
                {progressPercent}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-muted/20 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-indigo-400 rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </section>
        )}

        {/* Episodes */}
        {item.media_type === "tv" && seasonNumbers.length > 0 && (
          <section
            id="season-episode-tracker"
            ref={episodesSectionRef}
            className="space-y-4 pt-10 sm:pt-14"
          >
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="font-heading font-extrabold text-xl sm:text-2xl">Episodes</h2>
                <p className="text-xs text-muted-foreground">
                  {isTracked ? "Tap an episode to mark it watched" : "Track this title to start marking episodes"}
                </p>
              </div>
            </div>

            {/* Season tabs (stay in view while scrolling the list) */}
            <div
              className={`sticky ${stickyTop} z-30 -mx-4 sm:-mx-6 lg:-mx-4 px-4 sm:px-6 lg:px-4 py-2.5 bg-background/95 border-b border-border/40`}
            >
              <div className="flex items-center gap-3">
              <div data-no-swipe className="relative flex-1 min-w-0 flex items-center gap-2 overflow-x-auto hide-scrollbar">
                <span
                  ref={pillRef}
                  aria-hidden="true"
                  className="absolute left-0 top-0 h-9 rounded-full bg-primary shadow-md shadow-primary/25 pointer-events-none"
                />
                {seasonNumbers.map((sNum) => {
                  const seasonEps = episodesBySeason[sNum];
                  const watchedCount = seasonEps.filter((e) => e.is_watched).length;
                  const isFullyWatched = watchedCount === seasonEps.length;

                  return (
                    <button
                      key={sNum}
                      id={`season-tab-${sNum}`}
                      onClick={() => changeSeason(sNum)}
                      className={`relative z-10 h-9 px-4 rounded-full text-xs font-semibold flex items-center gap-2 flex-shrink-0 border transition-colors duration-500 cursor-pointer ${
                        shownSeason === sNum
                          ? "bg-transparent border-transparent text-primary-foreground"
                          : "bg-foreground/[0.06] border-border/50 text-muted-foreground hover:text-foreground hover:bg-card-hover"
                      }`}
                    >
                      <span>{sNum === 0 ? "Specials" : `Season ${sNum}`}</span>
                      {isFullyWatched ? (
                        <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <span className="text-[10px] opacity-80">
                          {watchedCount}/{seasonEps.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Mark the selected season watched: an icon on small screens, a full button from sm up */}
              {isTracked &&
                currentSeasonEpisodes.length > 0 &&
                (currentSeasonEpisodes.every((e) => e.is_watched) ? (
                  <button
                    type="button"
                    disabled
                    aria-label={`${activeSeason === 0 ? "Specials" : `Season ${activeSeason}`} already watched`}
                    title={`${activeSeason === 0 ? "Specials" : `Season ${activeSeason}`} already watched`}
                    className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:px-3.5 rounded-full text-xs font-bold text-emerald-400 bg-emerald-500/10 opacity-70 cursor-not-allowed flex-shrink-0"
                  >
                    <CheckCheck className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    <span className="hidden sm:inline">
                      {activeSeason === 0 ? "Specials" : `Season ${activeSeason}`} watched
                    </span>
                  </button>
                ) : (
                  <button
                    onClick={markSeasonWatched}
                    disabled={isMarkingSeason}
                    aria-label={activeSeason === 0 ? "Mark specials watched" : `Mark Season ${activeSeason} watched`}
                    title={activeSeason === 0 ? "Mark specials watched" : `Mark Season ${activeSeason} watched`}
                    className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:px-3.5 rounded-full text-xs font-bold text-primary-foreground bg-primary hover:bg-primary/90 shadow-md shadow-primary/25 transition-colors disabled:opacity-60 cursor-pointer flex-shrink-0"
                  >
                    {isMarkingSeason ? (
                      <Loader2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 animate-spin" />
                    ) : (
                      <CheckCheck className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    )}
                    <span className="hidden sm:inline">
                      {isMarkingSeason
                        ? "Marking..."
                        : activeSeason === 0
                          ? "Mark specials watched"
                          : `Mark Season ${activeSeason} watched`}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Season details + episode list: the selected season plus its neighbours while sliding between seasons */}
            <div
              ref={stageRef}
              className="relative"
              style={{ overflowX: "clip", touchAction: "pan-y", minHeight: stage ? stage.minHeight : undefined }}
            >
              {renderNeighbors.map((n) => (
                <div
                  key={`neighbor-${n.season}-${n.side}`}
                  ref={(el) => {
                    neighborEls.current[String(n.side)] = el;
                  }}
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 pointer-events-none select-none will-change-transform"
                  style={{ transform: `translate3d(${n.side * (neighborWidth + SEASON_GAP)}px, 0, 0)` }}
                >
                  <SeasonSummary
                    seasonNumber={n.season}
                    episodes={episodesBySeason[n.season] || []}
                    runtime={item.runtime}
                    info={seasonInfos[n.season] ?? null}
                  />
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,22rem),1fr))] gap-3">
                    {(episodesBySeason[n.season] || []).map((ep) => (
                      <DetailEpisodeRow
                        key={`neighbor-${item.id}-${ep.season_number}-${ep.episode_number}`}
                        mediaId={item.id}
                        episode={ep}
                        onToggleEpisode={handleSingleEpisodeToggle}
                        onMarkUpTo={stableMarkUpTo}
                        onUpdate={refreshPage}
                        disabled
                      />
                    ))}
                  </div>
                </div>
              ))}
              <div key={activeSeason} ref={gridRef} className="will-change-transform">
                <SeasonSummary
                  seasonNumber={activeSeason}
                  episodes={currentSeasonEpisodes}
                  runtime={item.runtime}
                  info={seasonInfos[activeSeason] ?? null}
                />
                <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,22rem),1fr))] gap-3">
                  {currentSeasonEpisodes.map((ep) => (
                    <DetailEpisodeRow
                      key={`${item.id}-${ep.season_number}-${ep.episode_number}`}
                      mediaId={item.id}
                      episode={ep}
                      onToggleEpisode={handleSingleEpisodeToggle}
                      onMarkUpTo={stableMarkUpTo}
                      onUpdate={refreshPage}
                      disabled={!isTracked}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Floating shortcut back to the last watched episode (sticks to the bottom of the scroll area) */}
        {item.media_type === "tv" && lastWatchedEpisode && floatingState.visible && (
          <div className="sticky bottom-5 z-30 h-0 pointer-events-none">
            <div className="absolute bottom-0 right-0 pointer-events-auto animate-in fade-in zoom-in-95 duration-200">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={handleScrollToLastWatched}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs shadow-2xl shadow-primary/30 border border-primary/30 active:scale-95 transition-transform cursor-pointer"
                    aria-label={`Scroll to last watched episode S${lastWatchedEpisode.season_number}E${lastWatchedEpisode.episode_number}`}
                  >
                    {floatingState.direction === "up" ? (
                      <ArrowUp className="w-4 h-4" />
                    ) : (
                      <ArrowDown className="w-4 h-4" />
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
          </div>
        )}
      </div>

      {showTrailer && trailer && (
        <TrailerDialog videoKey={trailer.key} title={item.title} onClose={() => setShowTrailer(false)} />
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

function parseRuntimeMinutes(runtime: string | null | undefined): number | null {
  if (!runtime) return null;
  const h = /(\d+)\s*h/.exec(runtime);
  const m = /(\d+)\s*m/.exec(runtime);
  const total = (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0);
  return total > 0 ? total : null;
}

function formatDuration(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

function SeasonSummary({
  seasonNumber,
  episodes,
  runtime,
  info,
}: {
  seasonNumber: number;
  episodes: EpisodeWatchHistory[];
  runtime: string | null | undefined;
  info: TmdbSeasonInfo | null;
}) {
  const today = new Date().toISOString().split("T")[0];
  const dates = episodes.map((e) => e.air_date).filter((d): d is string => Boolean(d)).sort();
  const first = dates[0] ?? null;
  const last = dates[dates.length - 1] ?? null;
  const airedCount = episodes.filter((e) => !e.air_date || e.air_date <= today).length;
  const watchedCount = episodes.filter((e) => e.is_watched).length;
  const upcoming = dates.find((d) => d > today) ?? null;
  const perEpisode = parseRuntimeMinutes(runtime);
  const firstYear = first?.slice(0, 4);
  const lastYear = last?.slice(0, 4);
  const years = firstYear ? (lastYear && lastYear !== firstYear ? `${firstYear} – ${lastYear}` : firstYear) : null;

  // The TMDb score only belongs to this season when TMDb splits seasons the same way we do
  const infoMatches = Boolean(info && Math.abs(info.episode_count - episodes.length) <= 2);
  const score = infoMatches ? info?.vote_average ?? null : null;
  const synopsis = infoMatches ? info?.overview ?? null : null;
  const customName =
    infoMatches && info?.name && !/^season\s+\d+$/i.test(info.name) && !/^specials$/i.test(info.name)
      ? info.name
      : null;

  const status = upcoming
    ? { label: "Next episode", value: formatShortDate(upcoming), tone: "text-amber-400" }
    : airedCount === episodes.length && last
      ? { label: "Finished", value: formatShortDate(last), tone: "text-emerald-400" }
      : null;

  const total = episodes.length;
  const complete = total > 0 && watchedCount === total;

  const facts: { icon: React.ReactNode; text: string; tone?: string }[] = [
    { icon: <Tv className="w-3.5 h-3.5" />, text: `${total} episode${total === 1 ? "" : "s"}` },
  ];
  facts.push({
    icon: <CheckCheck className="w-3.5 h-3.5" />,
    text: `${watchedCount}/${total} watched`,
    tone: complete ? "text-emerald-400" : undefined,
  });
  if (perEpisode) facts.push({ icon: <Clock className="w-3.5 h-3.5" />, text: formatDuration(perEpisode * total) });
  if (first) facts.push({ icon: <Calendar className="w-3.5 h-3.5" />, text: `Premiered ${formatShortDate(first)}` });
  if (status) facts.push({ icon: <Calendar className="w-3.5 h-3.5" />, text: `${status.label} ${status.value}`, tone: status.tone });

  return (
    <div className="space-y-5 pt-3 pb-6 sm:pb-8">
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
          {seasonNumber === 0 ? "Specials" : `Season ${seasonNumber}`}
          {years && <span className="text-muted-foreground"> · {years}</span>}
        </p>
        <h3 className="font-heading font-extrabold text-2xl sm:text-[1.7rem] leading-tight tracking-tight">
          {customName ?? (seasonNumber === 0 ? "Specials" : `Season ${seasonNumber}`)}
        </h3>
      </div>

      {score ? (
        <div className="flex items-center gap-4" title={info?.vote_count ? `${info.vote_count.toLocaleString()} votes on TMDb` : undefined}>
          <div className="flex items-baseline gap-1">
            <Star className="w-5 h-5 text-amber-400 fill-amber-400 self-center" />
            <span className="font-heading font-black text-4xl leading-none tabular-nums">{score.toFixed(1)}</span>
            <span className="text-sm font-semibold text-muted-foreground">/10</span>
          </div>
          <div className="flex-1 max-w-[14rem] space-y-1.5">
            <p className="text-[11px] font-semibold text-muted-foreground">
              TMDb{info?.vote_count ? ` · ${info.vote_count.toLocaleString()} votes` : ""}
            </p>
            <div className="h-1.5 rounded-full bg-foreground/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300"
                style={{ width: `${Math.min(100, Math.max(0, score * 10))}%` }}
              />
            </div>
          </div>
        </div>
      ) : null}

      {synopsis && <p className="text-sm text-foreground/75 leading-relaxed line-clamp-4">{synopsis}</p>}

      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-muted-foreground">
        {facts.map((f) => (
          <li key={f.text} className={`inline-flex items-center gap-1.5 ${f.tone ?? ""}`}>
            {f.icon}
            {f.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RatingsRow({ item }: { item: MediaWithWatchState }) {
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
}

function DetailEpisodeRowBase({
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

    let res: Awaited<ReturnType<typeof toggleEpisodeWatchedAction>>;
    try {
      res = await toggleEpisodeWatchedAction(mediaId, episode.season_number, episode.episode_number);
    } catch {
      setIsUpdating(false);
      toast.error("Unable to update episode watch status. Check your connection and try again.");
      setIsWatched(!nextWatched);
      if (onToggleEpisode) onToggleEpisode(episode.season_number, episode.episode_number, !nextWatched);
      return;
    }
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
      className={`group relative isolate min-h-[7.75rem] rounded-2xl border transition-colors flex items-stretch justify-between overflow-hidden [-webkit-touch-callout:none] ${disabled || !isAired ? "pointer-events-none select-none opacity-60" : "cursor-pointer select-none"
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
        <div className="relative w-28 sm:w-36 flex-shrink-0 bg-muted overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={episode.still_path}
            alt={episode.name || `Episode ${episode.episode_number}`}
            loading="lazy"
            className="w-full h-full object-cover"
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

            {/* Round watch toggle (only for aired episodes) */}
            {!disabled && isAired && (
              <div className="flex-shrink-0">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggle();
                      }}
                      disabled={isUpdating}
                      aria-label={isWatched ? "Mark unwatched" : "Mark watched"}
                      className={`w-7 h-7 rounded-full border flex items-center justify-center transition-all ${isWatched
                        ? "bg-emerald-500 border-emerald-500 text-white"
                        : "border-border text-transparent hover:border-primary hover:text-primary/60"
                        } ${isUpdating ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
                    >
                      {isUpdating ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                      ) : (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      )}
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

// Re-renders only when its own episode (or the handlers, which are stable) change
const DetailEpisodeRow = memo(DetailEpisodeRowBase);
