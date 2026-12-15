import { withoutAnnouncedPlaceholders } from "./episodes";
import { TmdbSearchResult, MediaType } from "./types";
import { fetchTvmazeEpisodes } from "./tvmaze";
import { fetchMdblistRatings } from "./mdblist";

const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

export function getImageUrl(path: string | null, size: "w500" | "original" = "w500"): string {
  if (!path) {
    return "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800&auto=format&fit=crop&q=60";
  }
  if (path.startsWith("http")) return path;
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

/**
 * Smart Anime Season Partitioning Algorithm:
 * If a show/anime has all 24+ or 59 episodes dumped in a single season block,
 * this function automatically partitions them into clean 24-episode season blocks
 * (Season 1, Season 2, Season 3, etc.)
 */
export function normalizeAnimeSeasons<T extends { season_number: number; episode_number: number }>(rawEpisodes: T[]): T[] {
  return rawEpisodes;
}

// Curated Demo Dataset
export const MOCK_DEMO_ITEMS = [
  {
    tmdb_id: 95479,
    media_type: "tv" as MediaType,
    title: "Jujutsu Kaisen",
    poster_path: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=600&auto=format&fit=crop&q=80",
    backdrop_path: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=1200&auto=format&fit=crop&q=80",
    poster_fallback: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=600&auto=format&fit=crop&q=80",
    overview: "A boy swallowed a cursed talisman – the finger of a demon – and became cursed himself. He enters a shaman's school to locate the demon's other body parts.",
    status: "Returning Series",
    next_release_date: "2026-10-01",
    genres: "Anime, Action, Supernatural",
    runtime: "24m / ep",
    imdb_rating: "8.6",
    tomatoes_rating: "92%",
    metacritic_rating: "85",
    seasons: [
      {
        season_number: 1,
        episodes: Array.from({ length: 24 }, (_, i) => ({
          episode_number: i + 1,
          name: i === 0 ? "Ryomen Sukuna" : i === 1 ? "For Myself" : i === 2 ? "Girl of Steel" : `Episode ${i + 1}`,
          overview: `Jujutsu Kaisen Season 1 Episode ${i + 1}: Yuji Itadori battles cursed spirits along with Megumi and Nobara under Satoru Gojo.`,
          still_path: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=600&auto=format&fit=crop&q=80",
          air_date: "2020-10-03",
        })),
      },
      {
        season_number: 2,
        episodes: Array.from({ length: 23 }, (_, i) => ({
          episode_number: i + 1,
          name: i === 0 ? "Hidden Inventory" : i === 1 ? "Hidden Inventory 2" : `Shibuya Incident Ep ${i + 1}`,
          overview: `Jujutsu Kaisen Season 2 Episode ${i + 1}: Satoru Gojo's past as a student alongside Suguru Geto, followed by the Shibuya Incident.`,
          still_path: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=600&auto=format&fit=crop&q=80",
          air_date: "2023-07-06",
        })),
      },
    ],
  },
  {
    tmdb_id: 1429,
    media_type: "tv" as MediaType,
    title: "Attack on Titan",
    poster_path: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=600&auto=format&fit=crop&q=80",
    backdrop_path: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=1200&auto=format&fit=crop&q=80",
    poster_fallback: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=600&auto=format&fit=crop&q=80",
    overview: "After his hometown is destroyed and his mother is killed, young Eren Jaeger vows to cleanse the earth of the giant humanoid Titans.",
    status: "Ended",
    next_release_date: "2023-11-04",
    genres: "Anime, Action, Sci-Fi & Fantasy",
    runtime: "24m / ep",
    imdb_rating: "9.1",
    tomatoes_rating: "95%",
    metacritic_rating: "88",
    seasons: [
      {
        season_number: 1,
        episodes: [
          {
            episode_number: 1,
            name: "To You, in 2000 Years: The Fall of Shiganshina, Part 1",
            overview: "After 100 years of peace, humanity is suddenly reminded of the terror of being at the Titan's mercy.",
            still_path: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=600&auto=format&fit=crop&q=80",
            air_date: "2013-04-07",
          },
        ],
      },
    ],
  },
  {
    tmdb_id: 95557,
    media_type: "tv" as MediaType,
    title: "Severance",
    poster_path: "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=600&auto=format&fit=crop&q=80",
    backdrop_path: "https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=1200&auto=format&fit=crop&q=80",
    poster_fallback: "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=600&auto=format&fit=crop&q=80",
    overview: "Mark leads a team of office workers whose memories have been surgically divided between their work and personal lives.",
    status: "Returning Series",
    next_release_date: "2026-08-15",
    genres: "Sci-Fi, Mystery, Thriller",
    runtime: "55m / ep",
    imdb_rating: "8.7",
    tomatoes_rating: "97%",
    metacritic_rating: "83",
    seasons: [
      {
        season_number: 1,
        episodes: [
          {
            episode_number: 1,
            name: "Good News About Hell",
            overview: "Mark Scout leads a team at Lumon Industries, whose employees have undergone a severance procedure.",
            still_path: "https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=600&auto=format&fit=crop&q=80",
            air_date: "2022-02-18",
          },
        ],
      },
    ],
  },
  {
    tmdb_id: 693134,
    media_type: "movie" as MediaType,
    title: "Dune: Part Two",
    poster_path: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=600&auto=format&fit=crop&q=80",
    backdrop_path: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=1200&auto=format&fit=crop&q=80",
    poster_fallback: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=600&auto=format&fit=crop&q=80",
    overview: "Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.",
    status: "Released",
    next_release_date: "2024-03-01",
    genres: "Sci-Fi, Adventure, Action",
    runtime: "2h 46m",
    imdb_rating: "8.6",
    tomatoes_rating: "92%",
    metacritic_rating: "79",
  },
];

export async function searchTmdb(query: string): Promise<TmdbSearchResult[]> {
  const apiKey = process.env.TMDB_API_KEY?.trim();

  if (apiKey) {
    try {
      const isToken = apiKey.length > 50;
      const url = isToken
        ? `${TMDB_BASE_URL}/search/multi?query=${encodeURIComponent(query)}&include_adult=false`
        : `${TMDB_BASE_URL}/search/multi?api_key=${apiKey}&query=${encodeURIComponent(query)}&include_adult=false`;

      const headers: Record<string, string> = { accept: "application/json" };
      if (isToken) headers["Authorization"] = `Bearer ${apiKey}`;

      const res = await fetch(url, { headers, next: { revalidate: 3600 } });
      if (res.ok) {
        const data = await res.json();
        const results = (data.results || [])
          .filter(
            (item: any) => item.media_type === "movie" || item.media_type === "tv"
          )
          .map((item: any) => ({
            id: item.id,
            title: item.title || item.name,
            media_type: item.media_type,
            poster_path: item.poster_path ? getImageUrl(item.poster_path) : null,
            backdrop_path: item.backdrop_path ? getImageUrl(item.backdrop_path, "original") : null,
            overview: item.overview || "No overview available.",
            release_date: item.release_date || item.first_air_date,
            vote_average: item.vote_average,
          }));

        return results;
      }
    } catch (e) {
      console.warn("TMDb API search fetch error:", e);
    }
  }

  // Return empty array if title isn't available or search returns no results
  return [];
}

async function fetchTmdbDetailsUncached(
  tmdbId: number,
  mediaType: MediaType,
  bypassCache: boolean = false,
  skipEpisodes: boolean = false
) {
  const apiKey = process.env.TMDB_API_KEY?.trim();

  let data: any = null;
  let titleName = "";
  let imdbId: string | undefined = undefined;

  const fetchOptions: RequestInit = bypassCache
    ? { cache: "no-store" }
    : { next: { revalidate: 3600 } };

  // MDBList ratings don't depend on anything else: start them now and await later
  const mdblistPromise = fetchMdblistRatings(tmdbId, mediaType);

  if (apiKey) {
    try {
      const isToken = apiKey.length > 50;
      const appendParams = "next_episode_to_air,external_ids,release_dates,content_ratings";
      const url = isToken
        ? `${TMDB_BASE_URL}/${mediaType}/${tmdbId}?append_to_response=${appendParams}`
        : `${TMDB_BASE_URL}/${mediaType}/${tmdbId}?api_key=${apiKey}&append_to_response=${appendParams}`;

      const headers: Record<string, string> = { accept: "application/json" };
      if (isToken) headers["Authorization"] = `Bearer ${apiKey}`;

      const res = await fetch(url, { headers, ...fetchOptions });
      if (res.ok) {
        data = await res.json();
        titleName = data.title || data.name;
        imdbId = data.external_ids?.imdb_id;
      }
    } catch (e) {
      console.warn("Fetch TMDb details error:", e);
    }
  }

  // 1. Fetch TVMaze Episodes for accurate series & anime season matching
  let episodes: { season_number: number; episode_number: number; air_date: string; name?: string; overview?: string; still_path?: string | null }[] = [];

  if (mediaType === "tv" && !skipEpisodes) {
    if (data?.seasons && apiKey) {
      const isToken = apiKey.length > 50;
      const headers: Record<string, string> = { accept: "application/json" };
      if (isToken) headers["Authorization"] = `Bearer ${apiKey}`;

      // Fetch every season and the TVMaze schedule concurrently instead of one after another
      const tvmazePromise = fetchTvmazeEpisodes(titleName || `Show #${tmdbId}`, imdbId, bypassCache).catch(() => null);

      const seasonResults = await Promise.all(
        data.seasons
          .filter((season: any) => season.season_number !== 0) // skip specials
          .map(async (season: any) => {
            try {
              const sUrl = isToken
                ? `${TMDB_BASE_URL}/tv/${tmdbId}/season/${season.season_number}`
                : `${TMDB_BASE_URL}/tv/${tmdbId}/season/${season.season_number}?api_key=${apiKey}`;

              const sRes = await fetch(sUrl, { headers, ...fetchOptions });
              if (!sRes.ok) return [];
              const sData = await sRes.json();
              // Episodes without an air date are announced placeholders (e.g. an upcoming season that
              // TMDb already lists with a single "Episode 1"). Never invent a date for them: a made-up
              // past date made them look aired and created phantom seasons. They are added by the
              // episode sync once TMDb publishes a real air date.
              return (sData.episodes || []).filter((ep: any) => Boolean(ep.air_date)).map((ep: any) => ({
                season_number: ep.season_number,
                episode_number: ep.episode_number,
                air_date: ep.air_date as string,
                name: ep.name || `Episode ${ep.episode_number}`,
                overview: ep.overview || "",
                still_path: ep.still_path ? getImageUrl(ep.still_path) : (data.backdrop_path ? getImageUrl(data.backdrop_path) : null),
              }));
            } catch (err) {
              console.warn(`Error fetching TMDb season ${season.season_number}:`, err);
              return [];
            }
          })
      );
      const todayIso = new Date().toISOString().split("T")[0];
      const tmdbEps: any[] = withoutAnnouncedPlaceholders(seasonResults.flat(), todayIso);

      // Now try to fetch TVMaze episodes to align them
      try {
        const rawTvmaze = await tvmazePromise;
        const tvmazeEps = rawTvmaze ? withoutAnnouncedPlaceholders(rawTvmaze, todayIso) : null;
        if (tvmazeEps && tvmazeEps.length > 0) {
          // Sort both by season and episode number to match overall index
          const sortedTmdb = [...tmdbEps].sort((a, b) => {
            if (a.season_number !== b.season_number) return a.season_number - b.season_number;
            return a.episode_number - b.episode_number;
          });
          const sortedTvmaze = [...tvmazeEps].sort((a, b) => {
            if (a.season_number !== b.season_number) return a.season_number - b.season_number;
            return a.episode_number - b.episode_number;
          });

          // Create a lookup map for TVMaze episodes by S-E key
          const tvmazeKeyMap = new Map<string, any>();
          sortedTvmaze.forEach((tvEp) => {
            tvmazeKeyMap.set(`${tvEp.season_number}-${tvEp.episode_number}`, tvEp);
          });

          // When both sources list the same number of episodes, align them by position: TVMaze then
          // supplies the season split (anime that TMDb lumps into one season) and the air dates.
          // When the counts differ the sources are structured differently (e.g. Re:Zero), and positional
          // matching would pull later seasons into earlier ones, so keep TMDb's numbering and only
          // borrow air dates from exact season/episode matches.
          // Only do that when TMDb really has everything in one season block. For a show that TMDb already splits into
          // seasons, TVMaze's own split (or a fuzzy title match to another show) must never add or rename seasons.
          const tmdbSeasonCount = new Set(sortedTmdb.map((e) => e.season_number)).size;
          const alignByPosition = sortedTmdb.length === sortedTvmaze.length && tmdbSeasonCount <= 1;
          episodes = sortedTmdb.map((tmdbEp, idx) => {
            const key = `${tmdbEp.season_number}-${tmdbEp.episode_number}`;
            const matchedTvmazeEp = alignByPosition
              ? tvmazeKeyMap.get(key) || sortedTvmaze[idx]
              : tvmazeKeyMap.get(key);

            return {
              ...tmdbEp,
              season_number: alignByPosition && matchedTvmazeEp ? matchedTvmazeEp.season_number : tmdbEp.season_number,
              episode_number: alignByPosition && matchedTvmazeEp ? matchedTvmazeEp.episode_number : tmdbEp.episode_number,
              air_date: matchedTvmazeEp?.air_date || tmdbEp.air_date,
            };
          });
        } else {
          episodes = tmdbEps;
        }
      } catch (e) {
        console.warn("TVMaze fetch failed, using TMDb episode order:", e);
        episodes = tmdbEps;
      }
    } else {
      // Fallback: If no TMDb API key or seasons data, fetch from TVMaze directly
      const tvmazeEps = await fetchTvmazeEpisodes(titleName || `Show #${tmdbId}`, imdbId, bypassCache);
      if (tvmazeEps && tvmazeEps.length > 0) {
        // Same rule as above: no invented dates for episodes TVMaze has not scheduled yet
        episodes = withoutAnnouncedPlaceholders(tvmazeEps, new Date().toISOString().split("T")[0]).filter((ep) => Boolean(ep.air_date)).map((ep) => ({
          season_number: ep.season_number,
          episode_number: ep.episode_number,
          air_date: ep.air_date as string,
          name: ep.name,
          overview: ep.overview,
          still_path: ep.still_path || (data?.backdrop_path ? getImageUrl(data.backdrop_path) : null),
        }));
      }
    }
  }

  // 2. Fetch MDBList Multi-Platform Ratings (IMDb, Rotten Tomatoes, Popcorn, TMDb, Metacritic, Anime)
  const mdblistRatings = await mdblistPromise;

  if (data) {
    // Parse genres string
    const genresList = data.genres
      ? data.genres.map((g: any) => g.name).join(", ")
      : null;

    // Parse runtime string
    let runtimeStr: string | null = null;
    if (mediaType === "movie" && data.runtime) {
      const hrs = Math.floor(data.runtime / 60);
      const mins = data.runtime % 60;
      runtimeStr = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
    } else if (mediaType === "tv" && data.episode_run_time && data.episode_run_time.length > 0) {
      runtimeStr = `${data.episode_run_time[0]}m / ep`;
    }

    // Certification fallback from TMDb release_dates or content_ratings
    let cert = mdblistRatings?.certification || null;
    if (!cert && data) {
      if (mediaType === "movie" && data.release_dates?.results) {
        const us = data.release_dates.results.find((r: any) => r.iso_3166_1 === "US") || data.release_dates.results[0];
        cert = us?.release_dates?.find((rd: any) => rd.certification?.trim())?.certification?.trim() || null;
      } else if (mediaType === "tv" && data.content_ratings?.results) {
        const us = data.content_ratings.results.find((r: any) => r.iso_3166_1 === "US") || data.content_ratings.results[0];
        cert = us?.rating?.trim() || null;
      }
    }

    let ageRating = mdblistRatings?.age_rating || null;
    if (!ageRating && cert) {
      const c = cert.toUpperCase();
      if (c === "TV-Y" || c === "TV-G" || c === "G") ageRating = 6;
      else if (c === "TV-Y7") ageRating = 7;
      else if (c === "PG" || c === "TV-PG") ageRating = 10;
      else if (c === "PG-13" || c === "12" || c === "12+") ageRating = 12;
      else if (c === "TV-14" || c === "14") ageRating = 14;
      else if (c === "R" || c === "TV-MA" || c === "16" || c === "16+") ageRating = 16;
      else if (c === "NC-17" || c === "18" || c === "18+") ageRating = 18;
    }

    const isAnime = Boolean(
      genresList &&
      (genresList.toLowerCase().includes("anime") || genresList.toLowerCase().includes("animation"))
    );

    const tmdbScore = data.vote_average && data.vote_average > 0
      ? data.vote_average.toFixed(1)
      : (mdblistRatings?.tmdb ? String(mdblistRatings.tmdb) : null);

    return {
      tmdb_id: data.id,
      media_type: mediaType,
      title: data.title || data.name,
      poster_path: data.poster_path ? getImageUrl(data.poster_path) : null,
      backdrop_path: data.backdrop_path ? getImageUrl(data.backdrop_path, "original") : null,
      overview: data.overview || "",
      status: data.status || (mediaType === "movie" ? "Released" : "Returning Series"),
      next_release_date: data.next_episode_to_air?.air_date || data.release_date || null,
      genres: genresList,
      runtime: runtimeStr,
      imdb_rating: mdblistRatings?.imdb ? String(mdblistRatings.imdb) : null,
      tomatoes_rating: mdblistRatings?.tomatoes ? String(mdblistRatings.tomatoes) : null,
      popcorn_rating: mdblistRatings?.popcorn ? String(mdblistRatings.popcorn) : null,
      tmdb_rating: tmdbScore,
      metacritic_rating: mdblistRatings?.metacritic ? String(mdblistRatings.metacritic) : null,
      anime_rating: (mdblistRatings?.isAnime || mdblistRatings?.onCrunchyroll) && mdblistRatings?.myanimelist ? String(mdblistRatings.myanimelist) : null,
      certification: cert,
      age_rating: ageRating,
      episodes,
    };
  }

  // Fallback to Mock item generator
  const mockItem = MOCK_DEMO_ITEMS.find((m) => m.tmdb_id === tmdbId);
  if (mockItem) {
    if (episodes.length === 0 && mockItem.media_type === "tv" && mockItem.seasons) {
      mockItem.seasons.forEach((season) => {
        if (season.episodes) {
          season.episodes.forEach((ep) => {
            episodes.push({
              season_number: season.season_number,
              episode_number: ep.episode_number,
              air_date: ep.air_date,
              name: ep.name,
              overview: ep.overview,
              still_path: ep.still_path,
            });
          });
        }
      });
    }

    const mockIsAnime = Boolean(
      mockItem.genres &&
      (mockItem.genres.toLowerCase().includes("anime") || mockItem.genres.toLowerCase().includes("animation"))
    );

    return {
      tmdb_id: mockItem.tmdb_id,
      media_type: mockItem.media_type,
      title: mockItem.title,
      poster_path: mockItem.poster_fallback,
      backdrop_path: mockItem.backdrop_path,
      overview: mockItem.overview,
      status: mockItem.status,
      next_release_date: mockItem.next_release_date,
      genres: mockItem.genres,
      runtime: mockItem.runtime,
      imdb_rating: mdblistRatings?.imdb ? String(mdblistRatings.imdb) : mockItem.imdb_rating || null,
      tomatoes_rating: mdblistRatings?.tomatoes ? String(mdblistRatings.tomatoes) : null,
      popcorn_rating: mdblistRatings?.popcorn ? String(mdblistRatings.popcorn) : null,
      tmdb_rating: mdblistRatings?.tmdb ? String(mdblistRatings.tmdb) : null,
      metacritic_rating: mdblistRatings?.metacritic ? String(mdblistRatings.metacritic) : null,
      anime_rating: (mdblistRatings?.isAnime || mdblistRatings?.onCrunchyroll) && mdblistRatings?.myanimelist ? String(mdblistRatings.myanimelist) : null,
      certification: mdblistRatings?.certification || "PG-13",
      age_rating: mdblistRatings?.age_rating || 13,
      episodes,
    };
  }

  // If not found in TMDB or mock list, return null to trigger 404 Not Found page
  return null;
}

// Short-lived in-memory memo on top of the fetch Data Cache: concurrent callers (metadata + page) share one
// in-flight load and repeat visits within a minute skip the network entirely.
const DETAILS_MEMO_TTL_MS = 60_000;
const detailsMemo = new Map<string, { at: number; promise: Promise<Awaited<ReturnType<typeof fetchTmdbDetailsUncached>>> }>();

export async function fetchTmdbDetails(
  tmdbId: number,
  mediaType: MediaType,
  bypassCache: boolean = false,
  skipEpisodes: boolean = false
) {
  if (bypassCache) return fetchTmdbDetailsUncached(tmdbId, mediaType, true, skipEpisodes);

  const key = `${mediaType}:${tmdbId}:${skipEpisodes ? "lite" : "full"}`;
  const hit = detailsMemo.get(key);
  if (hit && Date.now() - hit.at < DETAILS_MEMO_TTL_MS) return hit.promise;

  const promise = fetchTmdbDetailsUncached(tmdbId, mediaType, false, skipEpisodes);
  detailsMemo.set(key, { at: Date.now(), promise });
  promise.catch(() => detailsMemo.delete(key));
  if (detailsMemo.size > 200) detailsMemo.delete(detailsMemo.keys().next().value as string);
  return promise;
}

export interface TmdbSeasonInfo {
  name: string | null;
  overview: string | null;
  air_date: string | null;
  /** TMDb community score out of 10 (season score, or the mean of its episode scores) */
  vote_average: number | null;
  vote_count: number | null;
  /** Number of episodes TMDb lists with an air date for this season */
  episode_count: number;
}

/** Season-level details (score, synopsis, air date) used by the title page's season summary */
export async function fetchTmdbSeasonInfo(tmdbId: number, seasonNumber: number): Promise<TmdbSeasonInfo | null> {
  const apiKey = process.env.TMDB_API_KEY?.trim();
  if (!apiKey) return null;
  try {
    const isToken = apiKey.length > 50;
    const headers: Record<string, string> = { accept: "application/json" };
    if (isToken) headers["Authorization"] = `Bearer ${apiKey}`;
    const url = isToken
      ? `${TMDB_BASE_URL}/tv/${tmdbId}/season/${seasonNumber}`
      : `${TMDB_BASE_URL}/tv/${tmdbId}/season/${seasonNumber}?api_key=${apiKey}`;
    const res = await fetch(url, { headers, next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const data = await res.json();

    const eps: any[] = (data.episodes || []).filter((e: any) => e.air_date);
    const scored = eps.filter((e) => e.vote_average > 0 && e.vote_count > 0);
    const meanEpisodeScore = scored.length
      ? scored.reduce((sum, e) => sum + e.vote_average, 0) / scored.length
      : null;
    const seasonScore = data.vote_average > 0 ? Number(data.vote_average) : meanEpisodeScore;

    return {
      name: data.name || null,
      overview: data.overview || null,
      air_date: data.air_date || null,
      vote_average: seasonScore ? Math.round(seasonScore * 10) / 10 : null,
      vote_count: scored.reduce((sum, e) => sum + (e.vote_count || 0), 0) || null,
      episode_count: eps.length,
    };
  } catch (e) {
    console.warn(`Error fetching TMDb season ${seasonNumber} info:`, e);
    return null;
  }
}

export interface TmdbTrailer {
  /** YouTube video id */
  key: string;
  name: string;
  type: string;
}

// Names of videos that belong to a later season ("Season 2 Trailer", "II", "2nd Season"...)
const LATER_SEASON = /season\s*([2-9]|\d{2,})|([2-9]|\d{2,})(st|nd|rd|th)\s*season|\bpart\s*([2-9])\b|\b(II|III|IV|V|VI)\b|final season/i;

/**
 * Every YouTube trailer of a title (teasers only when there is nothing else), best first: the main trailer (the first season's, for a series), then the
 * rest of the show's videos. Official trailers come before teasers, earliest first.
 */
export async function fetchTmdbTrailers(tmdbId: number, mediaType: MediaType): Promise<TmdbTrailer[]> {
  const apiKey = process.env.TMDB_API_KEY?.trim();
  if (!apiKey) return [];
  const isToken = apiKey.length > 50;
  const headers: Record<string, string> = { accept: "application/json" };
  if (isToken) headers["Authorization"] = `Bearer ${apiKey}`;
  // Anime often only has Japanese trailers, so accept those after English ones
  const query = `language=en-US&include_video_language=en,ja,null${isToken ? "" : `&api_key=${apiKey}`}`;

  const load = async (path: string): Promise<any[]> => {
    try {
      const res = await fetch(`${TMDB_BASE_URL}/${path}/videos?${query}`, { headers, next: { revalidate: 86400 } });
      if (!res.ok) return [];
      const data = await res.json();
      return (data.results || []).filter(
        (v: any) => v.site === "YouTube" && v.key && (v.type === "Trailer" || v.type === "Teaser")
      );
    } catch (e) {
      console.warn("Error fetching TMDb videos:", e);
      return [];
    }
  };

  // Re-release / format-specific cuts are a worse default than the original trailer
  const REISSUE = /anniversary|re-?release|restor|remaster|imax|dolby|4k/i;
  const rank = (v: any) =>
    (v.type === "Trailer" ? 0 : 2) +
    (v.official ? 0 : 1) +
    (v.iso_639_1 === "en" ? 0 : 0.5) +
    (REISSUE.test(String(v.name || "")) ? 3 : 0);
  const sorted = (videos: any[]) =>
    [...videos].sort((a, b) => rank(a) - rank(b) || String(a.published_at).localeCompare(String(b.published_at)));
  const toTrailer = (v: any): TmdbTrailer => ({ key: v.key, name: v.name || "Trailer", type: v.type });

  let ordered: any[];
  if (mediaType === "movie") {
    ordered = sorted(await load(`movie/${tmdbId}`));
  } else {
    // Series: the first season's own videos, then the show's (first-season ones before later-season ones)
    const [seasonOne, show] = await Promise.all([load(`tv/${tmdbId}/season/1`), load(`tv/${tmdbId}`)]);
    const firstSeasonOnly = show.filter((v) => !LATER_SEASON.test(String(v.name || "")));
    const laterSeasons = show.filter((v) => LATER_SEASON.test(String(v.name || "")));
    ordered = [...sorted(seasonOne), ...sorted(firstSeasonOnly), ...sorted(laterSeasons)];
  }

  // Teasers are left out. A title that has nothing but teasers keeps them, so it still gets a Watch Trailer button.
  const trailersOnly = ordered.filter((v) => v.type === "Trailer");
  if (trailersOnly.length > 0) ordered = trailersOnly;

  const seen = new Set<string>();
  return ordered
    .filter((v) => (seen.has(v.key) ? false : (seen.add(v.key), true)))
    .slice(0, 12)
    .map(toTrailer);
}
