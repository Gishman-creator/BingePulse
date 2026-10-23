import { notFound } from "next/navigation";
import { after } from "next/server";
import type { Metadata } from "next";
import { getAllMediaWithState, getDb } from "@/lib/db";
import { MediaDetailView } from "./components/media-detail-view";
import { fetchTmdbDetails } from "@/lib/tmdb";
import { MediaType } from "@/lib/types";
import { slugify } from "@/lib/date-utils";

export const revalidate = 0;

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id: slug } = await params;
  const parts = slug.split("-");

  if (parts.length < 3) return {};

  const mediaType: MediaType = parts[0] === "movie" ? "movie" : "tv";
  const mediaId = Number(parts[parts.length - 1]);
  const urlSlugTitle = parts.slice(1, parts.length - 1).join("-");

  if (isNaN(mediaId) || !urlSlugTitle) return {};

  const allMedia = await getAllMediaWithState();
  let item = allMedia.find((m) => m.id === mediaId);
  if (!item) {
    item = allMedia.find((m) => m.tmdb_id === mediaId && m.media_type === mediaType);
  }

  if (!item) {
    try {
      const details = await fetchTmdbDetails(mediaId, mediaType);
      if (details && details.title) {
        if (urlSlugTitle !== slugify(details.title)) return {};
        return {
          title: `${details.title} | BingePulse`,
        };
      }
    } catch (e) {
      console.error("Error fetching dynamic details for metadata:", e);
    }
  } else {
    if (urlSlugTitle !== slugify(item.title)) return {};
    return {
      title: `${item.title} | BingePulse`,
    };
  }

  return {
    title: "Title Details | BingePulse",
  };
}

export default async function MediaDetailPage({ params }: PageProps) {
  const { id: slug } = await params;
  const parts = slug.split("-");

  if (parts.length < 3) notFound();

  const mediaType: MediaType = parts[0] === "movie" ? "movie" : "tv";
  const mediaId = Number(parts[parts.length - 1]);
  const urlSlugTitle = parts.slice(1, parts.length - 1).join("-");

  if (isNaN(mediaId) || !urlSlugTitle) notFound();

  const allMedia = await getAllMediaWithState();
  let item = allMedia.find((m) => m.id === mediaId);

  // If not found in database by database ID, check if it's already in library by tmdb_id
  if (!item) {
    item = allMedia.find((m) => m.tmdb_id === mediaId && m.media_type === mediaType);
  }

  let isTracked = true;
  if (item) {
    try {
      // Ratings only: the episode list already lives in the database, so skip the per-season/TVMaze fetches
      const details = await fetchTmdbDetails(item.tmdb_id, item.media_type, false, true);
      if (details) {
        const original = item;
        item = {
          ...item,
          imdb_rating: details.imdb_rating || item.imdb_rating || null,
          tomatoes_rating: details.tomatoes_rating || null,
          popcorn_rating: details.popcorn_rating || null,
          tmdb_rating: details.tmdb_rating || item.tmdb_rating || null,
          anime_rating: details.anime_rating || null,
          metacritic_rating: details.metacritic_rating || null,
          certification: details.certification || item.certification || null,
          age_rating: details.age_rating || item.age_rating || null,
        };

        // Persist fresh ratings after the response is sent, and only if something changed
        const before = original;
        const changed =
          before.imdb_rating !== item.imdb_rating ||
          before.tomatoes_rating !== item.tomatoes_rating ||
          before.popcorn_rating !== item.popcorn_rating ||
          before.tmdb_rating !== item.tmdb_rating ||
          before.anime_rating !== item.anime_rating ||
          before.metacritic_rating !== item.metacritic_rating;
        if (changed) {
          const row = item;
          after(async () => {
            try {
              await getDb().execute({
                sql: `UPDATE media_items SET
                        imdb_rating = ?, tomatoes_rating = ?, popcorn_rating = ?,
                        tmdb_rating = ?, anime_rating = ?, metacritic_rating = ?
                      WHERE id = ?`,
                args: [
                  row.imdb_rating ?? null,
                  row.tomatoes_rating ?? null,
                  row.popcorn_rating ?? null,
                  row.tmdb_rating ?? null,
                  row.anime_rating ?? null,
                  row.metacritic_rating ?? null,
                  row.id,
                ],
              });
            } catch {
              // Non-blocking background sync failure
            }
          });
        }
      }
    } catch (e) {
      console.error("Error refreshing details for tracked title:", e);
    }
  } else {
    isTracked = false;
    let details: Awaited<ReturnType<typeof fetchTmdbDetails>> = null;
    try {
      details = await fetchTmdbDetails(mediaId, mediaType);
    } catch (e) {
      console.error("Error fetching dynamic details for untracked title:", e);
    }

    if (!details || !details.title) {
      notFound();
    }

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
      episodes: (details.episodes || []).map((ep) => ({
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
        updated_at: ""
      },
      watched_episodes_count: 0,
      total_episodes_count: details.episodes ? details.episodes.length : 0
    };
  }

  // Validate slugified title matches the URL slug
  const expectedSlugTitle = slugify(item.title);
  if (urlSlugTitle !== expectedSlugTitle) {
    notFound();
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <MediaDetailView item={item} isTracked={isTracked} />
    </div>
  );
}
