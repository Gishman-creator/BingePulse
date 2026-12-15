"use client";

import { memo, useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from "react";
import { CopyableTitle } from "./copyable-title";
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

const LANG_LABELS: Record<string, string> = { ja: "JAP", en: "ENG", ko: "KOR", zh: "CHI", cn: "CHI", es: "SPA", fr: "FRE", de: "GER", it: "ITA", pt: "POR", ru: "RUS", hi: "HIN", th: "THA", tr: "TUR" };

const scrollAnimations = new WeakMap<HTMLElement, number>();

/** Stops a running glide started by animateScroll (e.g. when a finger touches the strip) */
function cancelScrollAnimation(el: HTMLElement) {
  const frame = scrollAnimations.get(el);
  if (frame === undefined) return;
  cancelAnimationFrame(frame);
  scrollAnimations.delete(el);
  el.style.scrollSnapType = "";
}

/** A short, even glide to `left` (the browser's own smooth scroll is slower and its speed cannot be set) */
function animateScroll(el: HTMLElement, left: number, ms: number) {
  cancelScrollAnimation(el);
  const from = el.scrollLeft;
  const start = performance.now();
  el.style.scrollSnapType = "none"; // snapping would fight the glide; it is switched back on when it ends
  const tick = (now: number) => {
    const p = Math.min(1, (now - start) / ms);
    el.scrollLeft = from + (left - from) * (1 - Math.pow(1 - p, 3));
    if (p < 1) scrollAnimations.set(el, requestAnimationFrame(tick));
    else {
      scrollAnimations.delete(el);
      el.style.scrollSnapType = "";
    }
  };
  scrollAnimations.set(el, requestAnimationFrame(tick));
}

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
  const [trailers, setTrailers] = useState<TmdbTrailer[]>([]);
  const [showTrailer, setShowTrailer] = useState(false);
  useEffect(() => {
    setTrailers([]);
    setShowTrailer(false);
    const controller = new AbortController();
    let retry: number | undefined;
    // Works for any title, tracked or not. One quiet retry covers a slow or failed first lookup.
    const load = (attempt: number) =>
      fetch(`/api/trailer?tmdb=${savedItem.tmdb_id}&type=${savedItem.media_type}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((t: TmdbTrailer[] | null) => {
          if (Array.isArray(t) && t.length > 0) setTrailers(t);
          else if (attempt === 0) retry = window.setTimeout(() => load(1), 1500);
        })
        .catch(() => {
          if (!controller.signal.aborted && attempt === 0) retry = window.setTimeout(() => load(1), 1500);
        });
    load(0);
    return () => {
      controller.abort();
      window.clearTimeout(retry);
    };
  }, [savedItem.tmdb_id, savedItem.media_type]);
  const [episodesState, setEpisodesState] = useState<EpisodeWatchHistory[]>(item.episodes || []);

  useEffect(() => {
    setEpisodesState(item.episodes || []);
  }, [item.episodes]);

  // Coming back to this tab/app (e.g. after using another device) pulls the latest watch state
  useEffect(() => {
    if (!isTracked) return;
    let last = Date.now();
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 5000) return;
      last = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [isTracked, router]);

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

  // Once the title shows as tracked the button is gone, so any loading state left over from tracking ends
  useEffect(() => {
    if (isTracked) setIsTracking(false);
  }, [isTracked]);

  const handleTrack = async () => {
    if (isTracking) return;
    setIsTracking(true);
    let res: Awaited<ReturnType<typeof addMediaAction>>;
    try {
      res = await addMediaAction(item.tmdb_id, item.media_type);
    } catch {
      toast.error("Unable to track this title. Check your connection and try again.");
      setIsTracking(false);
      return;
    }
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
      // The page normally swaps to the tracked view and the button disappears. If that is slow or does not
      // happen (same URL, slow refresh), do not leave the button loading forever: ask once more, then release it.
      window.setTimeout(() => {
        router.refresh();
        setIsTracking(false);
      }, 5000);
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
    const res = await toggleMovieWatchedAction(item.id, !isMovieWatched);
    if (res.error === "AUTH_REQUIRED") {
      toast.error(res.message || "Please log in to update watch status.");
      return;
    }
    if (res.error === "STATE_CONFLICT") {
      toast(res.message || "This title was already updated on another device.", { icon: "ℹ️" });
      if (typeof res.is_watched === "boolean") setIsMovieWatched(res.is_watched);
      router.refresh();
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
    if (res.success || res.error === "STATE_CONFLICT") {
      if (res.success) toast.success(`Removed "${item.title}" from library.`);
      else toast(res.message || "Already removed.", { icon: "ℹ️" });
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

  // ── Season switching ──
  // All seasons sit side by side in one strip that the browser scrolls and snaps natively (touch, trackpad, mouse
  // wheel). Nothing is driven from JavaScript while you swipe, so it cannot stall or lag; the code only follows along
  // (tab highlight, strip height) and records which season ended up selected.
  const SEASON_GAP = 28; // px between two seasons
  const stageRef = useRef<HTMLDivElement>(null);
  const panelEls = useRef<Record<number, HTMLDivElement | null>>({});
  const pillRef = useRef<HTMLSpanElement>(null);
  const activeSeasonRef = useRef(activeSeason);
  activeSeasonRef.current = activeSeason;
  const seasonNumbersRef = useRef(seasonNumbers);
  seasonNumbersRef.current = seasonNumbers;
  const userScrolling = useRef(false);
  const seasonKey = seasonNumbers.join(",");
  const episodesSectionRef = useRef<HTMLElement>(null);
  const shownSeason = activeSeason;
  const watchedSignature = seasonNumbers
    .map((n) => (episodesBySeason[n] || []).filter((e) => e.is_watched).length)
    .join(",");

  /** The strip is exactly as tall as the season being shown (the others are taller or shorter) */
  const fitHeight = useCallback((season: number) => {
    const stageEl = stageRef.current;
    const panel = panelEls.current[season];
    if (stageEl && panel) stageEl.style.height = `${panel.offsetHeight}px`;
  }, []);

  /** The highlighted pill behind the season tabs; `position` is fractional while swiping (1.5 = halfway to the next) */
  const placePill = useCallback((position: number) => {
    const pill = pillRef.current;
    const list = seasonNumbersRef.current;
    if (!pill || list.length === 0) return;
    const pos = Math.min(Math.max(position, 0), list.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(list.length - 1, lo + 1);
    const a = document.getElementById(`season-tab-${list[lo]}`);
    const b = document.getElementById(`season-tab-${list[hi]}`);
    if (!a || !b) return;
    const f = pos - lo;
    pill.style.transition = "none";
    const width = a.offsetWidth + (b.offsetWidth - a.offsetWidth) * f;
    const left = a.offsetLeft + (b.offsetLeft - a.offsetLeft) * f;
    pill.style.width = `${width}px`;
    pill.style.transform = `translateX(${left}px)`;
    // On small screens not every tab fits: the tab bar keeps the highlighted tab centred, moving in step with the pill
    const bar = pill.parentElement;
    if (bar && bar.scrollWidth > bar.clientWidth) {
      bar.scrollLeft = Math.min(Math.max(left + width / 2 - bar.clientWidth / 2, 0), bar.scrollWidth - bar.clientWidth);
    }
  }, []);

  const scrollToIndex = useCallback((index: number, smooth: boolean) => {
    const el = stageRef.current;
    if (!el) return;
    const left = index * (el.clientWidth + SEASON_GAP);
    if (smooth) animateScroll(el, left, 380);
    else {
      cancelScrollAnimation(el);
      el.scrollTo({ left, behavior: "auto" });
    }
  }, []);

  const changeSeason = useCallback(
    (next: number) => {
      const index = seasonNumbersRef.current.indexOf(next);
      if (index !== -1) scrollToIndex(index, true);
    },
    [scrollToIndex]
  );

  // Follow the strip while it scrolls, and record the season it comes to rest on
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let frame = 0;
    let timer: number | undefined;
    const nearestSeason = () => {
      const list = seasonNumbersRef.current;
      const step = el.clientWidth + SEASON_GAP;
      if (!step || list.length === 0) return undefined;
      return list[Math.min(list.length - 1, Math.max(0, Math.round(el.scrollLeft / step)))];
    };
    const follow = () => {
      frame = 0;
      const step = el.clientWidth + SEASON_GAP;
      if (!step) return;
      placePill(el.scrollLeft / step);
      const nearest = nearestSeason();
      if (nearest !== undefined) fitHeight(nearest);
    };
    const settle = () => {
      // A glide to a tapped season is still running (a slow phone can go 50ms between frames): wait for it to arrive,
      // otherwise the season it is passing through would be selected and the strip pulled back to it
      if (scrollAnimations.has(el)) {
        timer = window.setTimeout(settle, 50);
        return;
      }
      userScrolling.current = false;
      const nearest = nearestSeason();
      if (nearest !== undefined && nearest !== activeSeasonRef.current) setActiveSeason(nearest);
    };
    const onScroll = () => {
      userScrolling.current = true;
      if (!frame) frame = requestAnimationFrame(follow);
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, 50);
    };
    el.addEventListener("scroll", onScroll, { passive: true });

    // Trackpad / mouse (sideways wheel): the strip follows your fingers directly, just like a touch screen, and when
    // you let go (or have clearly swiped) it glides to the next or previous season. A swipe can move at most one season
    // from where it started, so long trackpad momentum can never carry it past that. Every deliberate swipe counts.
    const maxIndex = () => Math.max(0, seasonNumbersRef.current.length - 1);
    const stepPx = () => el.clientWidth + SEASON_GAP;
    let settled: number | null = null; // the season the strip is on (or gliding to) between gestures
    let base = 0; // the season this swipe started from
    let active = false; // fingers are on the trackpad
    let committed = false; // this swipe already chose its season; its momentum is ignored
    let movedAt = 0;
    let lastDir = 0;
    let recent = 0; // running average of the size of recent wheel events
    let endTimer: number | undefined;
    const currentIndex = () => settled ?? Math.round(el.scrollLeft / stepPx());
    const glideTo = (index: number, ms: number) => {
      settled = index;
      animateScroll(el, index * stepPx(), ms);
    };
    const commit = (dir: number) => {
      const next = Math.min(maxIndex(), Math.max(0, base + dir));
      committed = true;
      movedAt = Date.now();
      glideTo(next, 240);
    };
    const finishGesture = () => {
      active = false;
      if (committed) {
        committed = false; // the swipe is over: the next one starts fresh
        return;
      }
      // Let go before it was clearly a swipe: any real movement still counts, a tiny nudge springs back
      const moved = el.scrollLeft - base * stepPx();
      if (Math.abs(moved) >= stepPx() * 0.06) commit(moved > 0 ? 1 : -1);
      else glideTo(base, 180);
      committed = false; // the swipe is over: the next one starts fresh
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2) return; // mostly vertical: let the page scroll
      e.preventDefault();
      const now = Date.now();
      const dir = Math.sign(e.deltaX);
      const size = Math.abs(e.deltaX);

      // A mouse's tilt wheel sends one big, isolated click: one click, one season
      if (size >= 100 && !active) {
        if (now - movedAt > 220) {
          base = currentIndex();
          commit(dir);
        }
        return;
      }

      // A fresh push while the previous swipe's momentum is still arriving counts as a new swipe
      const freshPush = committed && now - movedAt > 300 && (dir !== lastDir || (size > 20 && size > recent * 3));
      recent = recent * 0.7 + size * 0.3;
      lastDir = dir;
      if (committed && !freshPush) {
        window.clearTimeout(endTimer);
        endTimer = window.setTimeout(finishGesture, 140);
        return;
      }
      if (!active || freshPush) {
        active = true;
        committed = false;
        base = currentIndex();
        cancelScrollAnimation(el);
        el.style.scrollSnapType = "none";
      }
      window.clearTimeout(endTimer);
      endTimer = window.setTimeout(finishGesture, 140);

      const step = stepPx();
      const lo = Math.max(0, base - 1) * step;
      const hi = Math.min(maxIndex(), base + 1) * step;
      el.scrollLeft = Math.min(hi, Math.max(lo, el.scrollLeft + e.deltaX));
      const moved = el.scrollLeft - base * step;
      if (Math.abs(moved) >= step * 0.18) commit(moved > 0 ? 1 : -1);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    const stopGlide = () => cancelScrollAnimation(el);
    el.addEventListener("touchstart", stopGlide, { passive: true });
    const clearTarget = window.setInterval(() => {
      if (!userScrolling.current && !active) settled = null;
    }, 100);
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", stopGlide);
      window.clearInterval(clearTarget);
      window.clearTimeout(endTimer);
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [seasonKey, placePill, fitHeight]);

  // Put the strip, its height and the pill on the selected season whenever it changes from somewhere else (first
  // paint, another title, the season list changing). After a swipe they are already there, so nothing moves.
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el || userScrolling.current || scrollAnimations.has(el)) return;
    const index = seasonNumbersRef.current.indexOf(activeSeason);
    if (index === -1) return;
    if (Math.abs(el.scrollLeft - index * (el.clientWidth + SEASON_GAP)) > 2) scrollToIndex(index, false);
    fitHeight(activeSeason);
    placePill(index);
  }, [activeSeason, seasonKey, watchedSignature, fitHeight, placePill, scrollToIndex]);

  // Sizes can change after the first paint (resizing, fonts, images): keep the strip and pill on the selected season
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const sync = () => {
      if (userScrolling.current || scrollAnimations.has(el)) return;
      const season = activeSeasonRef.current;
      const index = seasonNumbersRef.current.indexOf(season);
      if (index === -1) return;
      if (Math.abs(el.scrollLeft - index * (el.clientWidth + SEASON_GAP)) > 2) scrollToIndex(index, false);
      fitHeight(season);
      placePill(index);
    };
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    const bar = pillRef.current?.parentElement;
    if (bar) {
      observer.observe(bar);
      bar.querySelectorAll("button").forEach((b) => observer.observe(b));
    }
    Object.values(panelEls.current).forEach((p) => p && observer.observe(p));
    return () => observer.disconnect();
  }, [seasonKey, fitHeight, placePill, scrollToIndex]);

  // Desktop: double-click the sticky season bar to bring the title page back to its top, the way pulling the bar
  // down lowers the sheet on a phone
  const seasonBarRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = seasonBarRef.current;
    if (!bar) return;
    const onDouble = (e: MouseEvent) => {
      if (!window.matchMedia("(min-width: 1024px)").matches) return; // phones pull the bar down instead
      // The "mark season watched" button is not part of it
      if (e.target instanceof Element && e.target.closest("button:not([id^=season-tab-])")) return;
      window.getSelection()?.removeAllRanges();
      const scroller = panel?.scrollRef.current;
      if (scroller) scroller.scrollTo({ top: 0, behavior: "smooth" });
      else window.scrollTo({ top: 0, behavior: "smooth" });
    };
    bar.addEventListener("dblclick", onDouble);
    return () => bar.removeEventListener("dblclick", onDouble);
  }, [panel, seasonKey]);

  // ── English dubs: which seasons have one (empty for anything that isn't a dubbed anime) ──
  const [seasonDubs, setSeasonDubs] = useState<Record<number, "full" | "partial">>({});
  const [dubEpisodes, setDubEpisodes] = useState<Record<number, [number, number][]>>({});
  const inDubRange = (season: number, ep: number) => (dubEpisodes[season] ?? []).some(([a, b]) => ep >= a && ep <= b);
  // A season the data calls "partial" can still have a dub for every episode that exists; then it counts as fully dubbed
  const seasonDubStatus = (season: number): "full" | "partial" | undefined => {
    const base = seasonDubs[season];
    if (base !== "partial") return base;
    const eps = episodesBySeason[season] ?? [];
    return eps.length > 0 && eps.every((e) => inDubRange(season, e.episode_number)) ? "full" : "partial";
  };
  // Only seasons dubbed in part get per-episode badges; a fully dubbed season already says so on its tab
  const episodeIsDubbed = (ep: { season_number: number; episode_number: number }) =>
    originalLang !== "en" && seasonDubStatus(ep.season_number) === "partial" && inDubRange(ep.season_number, ep.episode_number);
  const [originalLang, setOriginalLang] = useState<string | null>(null);
  useEffect(() => {
    setSeasonDubs({});
    setOriginalLang(null);
    setDubEpisodes({});
    if (item.media_type !== "tv" || !item.tmdb_id) return;
    let cancelled = false;
    fetch(`/api/season-dubs?tmdb=${item.tmdb_id}`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((data) => {
        if (cancelled || !data || typeof data !== "object") return;
        const d = data as { language?: string | null; seasons?: Record<number, "full" | "partial">; episodes?: Record<number, [number, number][]> };
        setSeasonDubs(d.seasons ?? {});
        setOriginalLang(d.language ?? null);
        setDubEpisodes(d.episodes ?? {});
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [item.media_type, item.tmdb_id]);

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

  // Counted from the live episode list so the bar moves the instant an episode is ticked (no waiting on the server refresh)
  const totalEps = episodesState.length;
  const watchedEps = useMemo(() => episodesState.filter((e) => e.is_watched).length, [episodesState]);
  const progressPercent = totalEps > 0 ? Math.round((watchedEps / totalEps) * 100) : 0;

  const genreList = item.genres
    ? item.genres.split(",").map((g) => g.trim()).filter(Boolean)
    : [];
  const metaYear = getReleaseYear(item) || (item.next_release_date ? formatShortDate(item.next_release_date) : null);
  const stickyTop = embedded ? "top-0" : "top-16";
  const pad = "px-4 sm:px-6 lg:px-4";

  const seasonIdx = seasonNumbers.indexOf(activeSeason);
  const hugeTitle = episodesState.length > 400;

  // The earliest aired-but-unwatched episode (specials counted separately): every watched episode after it can offer
  // "mark all previous episodes watched"
  const episodeKey = (e: { season_number: number; episode_number: number }) => e.season_number * 100000 + e.episode_number;
  let firstUnwatchedMain = Infinity;
  let firstUnwatchedSpecial = Infinity;
  for (const n of seasonNumbers) {
    for (const e of episodesBySeason[n] || []) {
      if (e.is_watched || !e.air_date || e.air_date > todayStr) continue;
      if (e.season_number > 0) firstUnwatchedMain = Math.min(firstUnwatchedMain, episodeKey(e));
      else firstUnwatchedSpecial = Math.min(firstUnwatchedSpecial, episodeKey(e));
    }
  }
  const hasUnwatchedBefore = (e: { season_number: number; episode_number: number }) =>
    (e.season_number > 0 ? firstUnwatchedMain : firstUnwatchedSpecial) < episodeKey(e);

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
    if (res.error === "STATE_CONFLICT") {
      // Already done elsewhere: keep the optimistic "watched" look, tell the user and pull the latest data
      toast(res.message || "This season was already updated on another device.", { icon: "ℹ️" });
      router.refresh();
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
            className="w-full h-full object-cover object-top scale-105"
          />
          {/* The cover stays clear: the only overlay is the fade into the page at the bottom. It also reaches past the edge so no seam line is left. */}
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

              <CopyableTitle text={item.title} className="font-heading font-black text-3xl sm:text-5xl leading-[1.05] tracking-tight text-balance" />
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
              {trailers.length > 0 && (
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
                className="h-full bg-gradient-to-r from-primary to-indigo-400 rounded-full transition-[width] duration-200 ease-out"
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
              ref={seasonBarRef}
              data-sheet-drag
              className={`select-none sticky ${stickyTop} z-30 -mx-4 sm:-mx-6 lg:-mx-4 px-4 sm:px-6 lg:px-4 py-2.5 bg-background/95 border-b border-border/40`}
            >
              <div className="flex items-center gap-3">
              <div data-no-swipe className="relative flex-1 min-w-0 flex items-center gap-2 overflow-x-auto hide-scrollbar pt-2 -mt-2 pr-2">
                <span
                  ref={pillRef}
                  aria-hidden="true"
                  className="absolute left-0 top-2 h-9 rounded-full bg-primary shadow-md shadow-primary/25 pointer-events-none"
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
                      className={`relative z-10 h-9 px-4 rounded-full text-xs font-semibold flex items-center gap-2 flex-shrink-0 border transition-colors duration-150 cursor-pointer ${
                        shownSeason === sNum
                          ? "bg-transparent border-transparent text-primary-foreground"
                          : "bg-foreground/[0.06] border-border/50 text-muted-foreground hover:text-foreground hover:bg-foreground/[0.1]"
                      }`}
                    >
                      <span>{sNum === 0 ? "Specials" : `Season ${sNum}`}</span>
                      {(() => {
                        if (sNum === 0 || !originalLang) return null;
                        const english = originalLang === "en";
                        const dub = !english && seasonDubStatus(sNum);
                        const label = dub ? "DUB" : LANG_LABELS[originalLang] ?? originalLang.toUpperCase();
                        const title = dub
                          ? dub === "full"
                            ? "English dub available"
                            : "English dub available for part of this season"
                          : `Audio: ${label} (no English dub)`;
                        return (
                          <span
                            title={title}
                            className={`absolute -top-1.5 -right-1 z-20 px-1.5 py-px rounded-md text-[8px] leading-[11px] font-extrabold tracking-wide shadow-md ring-2 ring-background ${
                              dub ? "bg-amber-400 text-black" : "bg-secondary text-foreground border border-border"
                            } ${dub === "partial" ? "opacity-70" : ""}`}
                          >
                            {label}
                          </span>
                        );
                      })()}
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
              className="flex items-start overflow-x-auto overflow-y-hidden snap-x snap-mandatory overscroll-x-contain hide-scrollbar"
              style={{ gap: SEASON_GAP }}
            >
              {seasonNumbers.map((n) => {
                const eps = episodesBySeason[n] || [];
                // Huge titles only build the episode rows of the selected season and its neighbours
                const showRows = !hugeTitle || Math.abs(seasonNumbers.indexOf(n) - seasonIdx) <= 1;
                return (
                  <div
                    key={`season-${n}`}
                    ref={(el) => {
                      panelEls.current[n] = el;
                    }}
                    className="w-full flex-none snap-start snap-always"
                  >
                    <SeasonSummary seasonNumber={n} episodes={eps} runtime={item.runtime} info={seasonInfos[n] ?? null} />
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,22rem),1fr))] gap-3">
                      {showRows &&
                        eps.map((ep) => (
                          <DetailEpisodeRow
                            key={`${item.id}-${ep.season_number}-${ep.episode_number}`}
                            mediaId={item.id}
                            episode={ep}
                            onToggleEpisode={handleSingleEpisodeToggle}
                            onMarkUpTo={stableMarkUpTo}
                            onUpdate={refreshPage}
                            disabled={!isTracked}
                            canMarkPrevious={ep.is_watched && hasUnwatchedBefore(ep)}
                            dubbed={episodeIsDubbed(ep)}
                          />
                        ))}
                    </div>
                  </div>
                );
              })}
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

      {showTrailer && trailers.length > 0 && (
        <TrailerDialog trailers={trailers} title={item.title} onClose={() => setShowTrailer(false)} />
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
  inert = false,
  canMarkPrevious = false,
  dubbed = false,
}: {
  mediaId: number;
  episode: EpisodeWatchHistory;
  onToggleEpisode?: (seasonNum: number, epNum: number, newWatched: boolean) => void;
  onMarkUpTo?: (seasonNum: number, epNum: number) => void;
  onUpdate: () => void;
  disabled?: boolean;
  /** Looks exactly like a normal row but ignores taps (used for the off-screen neighbouring seasons) */
  inert?: boolean;
  /** Some earlier aired episode is still unwatched, so a watched episode can offer "mark all previous watched" */
  canMarkPrevious?: boolean;
  /** This episode has an English dub (shown as a badge; only used for seasons dubbed in part) */
  dubbed?: boolean;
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
  // Right-click / long-press menu: always on an unwatched episode; on a watched one only if earlier episodes are still unwatched
  const canMarkUpTo = Boolean(onMarkUpTo) && !disabled && isAired && (!isWatched || canMarkPrevious);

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
      res = await toggleEpisodeWatchedAction(mediaId, episode.season_number, episode.episode_number, nextWatched);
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
    if (res.error === "STATE_CONFLICT" || res.error === "NOT_FOUND") {
      // Another device changed it first: show a notice, adopt the saved state and reload fresh data
      toast(res.message || "This episode was already updated on another device.", { icon: "ℹ️" });
      const saved = "is_watched" in res && typeof res.is_watched === "boolean" ? res.is_watched : !nextWatched;
      setIsWatched(saved);
      if (onToggleEpisode) onToggleEpisode(episode.season_number, episode.episode_number, saved);
      onUpdate();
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
        if (!canMarkUpTo) return;
        e.preventDefault();
        cancelLongPress();
        openMenu(e.clientX, e.clientY);
      }}
      onTouchStart={canMarkUpTo ? handleTouchStart : undefined}
      onTouchMove={handleTouchMove}
      onTouchEnd={cancelLongPress}
      onTouchCancel={cancelLongPress}
      className={`group relative isolate min-h-[7.75rem] rounded-2xl border transition-colors flex items-stretch justify-between overflow-hidden [-webkit-touch-callout:none] ${disabled || !isAired ? "pointer-events-none select-none opacity-60" : inert ? "pointer-events-none select-none" : "cursor-pointer select-none"
        } ${isWatched
          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/15"
          : "bg-card/90 border-border/40 hover:border-primary/40 hover:bg-card-hover text-foreground shadow-sm"
        }`}
    >
      {/* White-tinted overlay for un-aired episodes */}
      {!isAired && (
        <div className="absolute inset-0 bg-white/[0.08] rounded-2xl pointer-events-none z-10" />
      )}

      {dubbed && (
        <span
          title="English dub available"
          className="absolute top-0 right-0 z-20 px-1.5 py-px rounded-bl-lg text-[8px] leading-[11px] font-extrabold tracking-wide bg-amber-400 text-black pointer-events-none"
        >
          DUB
        </span>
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
            className="fixed z-[200] w-max max-w-[calc(100vw-1rem)] -translate-x-1/2 mt-2 bg-[color-mix(in_srgb,hsl(var(--primary))_24%,hsl(var(--background)))] border border-primary/50 shadow-2xl shadow-black/50 ring-1 ring-black/10 rounded-2xl p-1 animate-in fade-in zoom-in-95 duration-150 select-none"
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
              <CheckCheck className="w-3.5 h-3.5 text-primary flex-shrink-0" />
              <span>
                {isWatched
                  ? "Mark all previous episodes watched"
                  : `Mark all up to S${episode.season_number}E${episode.episode_number} watched`}
              </span>
            </button>
          </div>,
          document.body
        )}
    </div>
  );
}

// Re-renders only when its own episode (or the handlers, which are stable) change
const DetailEpisodeRow = memo(DetailEpisodeRowBase);
