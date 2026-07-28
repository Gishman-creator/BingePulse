export interface TvmazeEpisode {
  season_number: number;
  episode_number: number;
  name: string;
  overview: string;
  still_path: string | null;
  air_date: string | null;
}

const TVMAZE_BASE_URL = "https://api.tvmaze.com";

/**
 * Fetches accurate episode schedules and season structures from TVMaze API.
 * Note: TVMaze REST API is 100% free and public without requiring an API key.
 * If TVMAZE_API_KEY is configured in .env.local, it is passed optionally.
 */
export async function fetchTvmazeEpisodes(title: string, imdbId?: string, bypassCache: boolean = false): Promise<TvmazeEpisode[] | null> {
  const apiKey = process.env.TVMAZE_API_KEY?.trim();
  const apiKeyParam = apiKey && apiKey !== "" ? `&apikey=${apiKey}` : "";

  const fetchOptions: RequestInit = bypassCache
    ? { cache: "no-store" }
    : { next: { revalidate: 3600 } };

  try {
    let showId: number | null = null;

    // Try lookup by IMDb ID if available
    if (imdbId && imdbId.startsWith("tt")) {
      try {
        const lookupRes = await fetch(`${TVMAZE_BASE_URL}/lookup/shows?imdb=${imdbId}${apiKeyParam}`, fetchOptions);
        if (lookupRes.ok) {
          const lookupData = await lookupRes.json();
          if (lookupData?.id) showId = lookupData.id;
        }
      } catch (e) {}
    }

    // Fallback to title single search with embedded episodes
    if (!showId) {
      const searchRes = await fetch(
        `${TVMAZE_BASE_URL}/singlesearch/shows?q=${encodeURIComponent(title)}&embed=episodes${apiKeyParam}`,
        fetchOptions
      );
      if (searchRes.ok) {
        const searchData = await searchRes.json();
        const rawEps = searchData?._embedded?.episodes;
        if (rawEps && Array.isArray(rawEps) && rawEps.length > 0) {
          return mapTvmazeEpisodes(rawEps);
        }
        if (searchData?.id) showId = searchData.id;
      }
    }

    // If showId was found via lookup, fetch episodes endpoint
    if (showId) {
      const epRes = await fetch(`${TVMAZE_BASE_URL}/shows/${showId}/episodes?${apiKeyParam.replace(/^&/, "")}`, fetchOptions);
      if (epRes.ok) {
        const rawEps = await epRes.json();
        if (Array.isArray(rawEps) && rawEps.length > 0) {
          return mapTvmazeEpisodes(rawEps);
        }
      }
    }
  } catch (err) {
    console.warn("TVMaze fetch warning (falling back to TMDb/smart normalizer):", err);
  }

  return null;
}

function mapTvmazeEpisodes(rawEps: any[]): TvmazeEpisode[] {
  return rawEps
    .filter((ep: any) => ep.season > 0 && ep.number > 0)
    .map((ep: any) => {
      // Strip HTML tags from TVMaze summary string
      const cleanSummary = ep.summary
        ? ep.summary.replace(/<[^>]*>?/gm, "").trim()
        : "";

      return {
        season_number: Number(ep.season),
        episode_number: Number(ep.number),
        name: String(ep.name || `Episode ${ep.number}`),
        overview: cleanSummary,
        still_path: ep.image?.original || ep.image?.medium || null,
        air_date: ep.airdate || null,
      };
    });
}
