import { MediaWithWatchState } from "@/lib/types";

/**
 * Splits the Up Next queue into:
 *  - watching: shows already started (some episodes marked watched) that still have aired, unwatched episodes,
 *    most recently watched first
 *  - remaining: every other Up Next item (unstarted shows, then released unwatched movies)
 */
export function getUpNextGroups(allMedia: MediaWithWatchState[], today: string) {
  const series = allMedia.filter((m) => m.media_type === "tv" && Boolean(m.next_unwatched_episode));
  const movies = allMedia.filter(
    (m) =>
      m.media_type === "movie" &&
      !m.watch_state?.is_movie_watched &&
      m.status === "Released" &&
      Boolean(m.next_release_date) &&
      m.next_release_date! <= today
  );

  const isStarted = (m: MediaWithWatchState) => (m.watched_episodes_count ?? 0) > 0;

  const watching = series
    .filter(isStarted)
    .sort((a, b) => (b.watch_state?.updated_at ?? "").localeCompare(a.watch_state?.updated_at ?? ""));

  const remaining = [...series.filter((m) => !isStarted(m)), ...movies];

  return { watching, remaining };
}
