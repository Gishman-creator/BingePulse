import { getAllMediaWithState } from "@/lib/db";
import { fetchTmdbDetails } from "@/lib/tmdb";
import { MediaType, MediaWithWatchState } from "@/lib/types";
import { slugify } from "@/lib/date-utils";

export interface MediaDetailData {
  item: MediaWithWatchState;
  isTracked: boolean;
}

/**
 * Loads everything the title page needs for a `/media/<type>-<slug>-<id>` URL.
 * Shared by the full page and the intercepted side-panel / bottom-sheet route.
 * Returns null when the URL does not point at a real title.
 */
export async function loadMediaDetail(slug: string): Promise<MediaDetailData | null> {
  const parts = slug.split("-");
  if (parts.length < 3) return null;

  const mediaType: MediaType = parts[0] === "movie" ? "movie" : "tv";
  const mediaId = Number(parts[parts.length - 1]);
  const urlSlugTitle = parts.slice(1, parts.length - 1).join("-");
  if (isNaN(mediaId) || !urlSlugTitle) return null;

  const allMedia = await getAllMediaWithState();
  let item = allMedia.find((m) => m.id === mediaId);

  // If not found by database ID, check if it's already in the library by tmdb_id
  if (!item) {
    item = allMedia.find((m) => m.tmdb_id === mediaId && m.media_type === mediaType);
  }

  // A tracked title is served straight from the database. Fresh ratings are fetched afterwards by the page
  // itself (see /api/title-refresh) so opening a title never waits on TMDb or the ratings providers.
  let isTracked = true;
  if (!item) {
    isTracked = false;
    let details: Awaited<ReturnType<typeof fetchTmdbDetails>> = null;
    try {
      details = await fetchTmdbDetails(mediaId, mediaType);
    } catch (e) {
      console.error("Error fetching dynamic details for untracked title:", e);
    }

    if (!details || !details.title) return null;

    item = {
      id: mediaId, // Use TMDb ID as temporary ID
      tmdb_id: mediaId,
      media_type: mediaType,
      title: details.title,
      poster_path: details.poster_path,
      backdrop_path: details.backdrop_path,
      overview: details.overview,
      status: details.status,
      next_release_date: details.next_release_date,
      genres: details.genres || null,
      runtime: details.runtime || null,
      imdb_rating: details.imdb_rating || null,
      tomatoes_rating: details.tomatoes_rating || null,
      popcorn_rating: details.popcorn_rating || null,
      tmdb_rating: details.tmdb_rating || null,
      anime_rating: details.anime_rating || null,
      metacritic_rating: details.metacritic_rating || null,
      certification: details.certification || null,
      age_rating: details.age_rating || null,
      // Episodes TMDb/TVMaze have not given an air date yet are placeholders: never list them (they created phantom seasons)
      episodes: (details.episodes || []).filter((ep) => Boolean(ep.air_date)).map((ep) => ({
        ...ep,
        id: 0,
        media_id: mediaId,
        is_watched: false,
      })),
      watch_state: {
        id: 0,
        media_id: mediaId,
        is_movie_watched: false,
        last_watched_season: 0,
        last_watched_episode: 0,
        updated_at: "",
      },
      watched_episodes_count: 0,
      total_episodes_count: details.episodes ? details.episodes.filter((ep) => Boolean(ep.air_date)).length : 0,
    };
  }

  // Validate slugified title matches the URL slug
  if (urlSlugTitle !== slugify(item.title)) return null;

  return { item, isTracked };
}
