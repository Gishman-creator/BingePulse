const MDBLIST_BASE_URL = "https://mdblist.com/api";

export interface MdblistRatings {
  imdb?: number | string | null;
  tomatoes?: number | string | null;
  metacritic?: number | string | null;
  trakt?: number | string | null;
  score?: number | null;
}

/**
 * Fetches multi-platform ratings (IMDb, Rotten Tomatoes, Metacritic, Trakt) from MDBList API.
 */
export async function fetchMdblistRatings(tmdbId: number): Promise<MdblistRatings | null> {
  const apiKey = process.env.MDBLIST_API_KEY?.trim();
  if (!apiKey || apiKey === "") return null;

  try {
    const url = `${MDBLIST_BASE_URL}/?apikey=${apiKey}&tmdb=${tmdbId}`;
    const res = await fetch(url, {
      headers: { accept: "application/json" },
      next: { revalidate: 86400 }, // Cache for 24 hours
    });

    if (!res.ok) return null;
    const data = await res.json();

    const ratings: MdblistRatings = {};

    if (Array.isArray(data.ratings)) {
      data.ratings.forEach((r: any) => {
        const source = String(r.source || "").toLowerCase();
        if (source.includes("imdb") && r.value) ratings.imdb = r.value;
        if (source.includes("tomatoes") && r.value) ratings.tomatoes = r.value;
        if (source.includes("metacritic") && r.value) ratings.metacritic = r.value;
        if (source.includes("trakt") && r.value) ratings.trakt = r.value;
      });
    }

    if (data.score && !ratings.score) ratings.score = data.score;
    if (data.imdb_rating && !ratings.imdb) ratings.imdb = data.imdb_rating;

    if (Object.keys(ratings).length > 0) return ratings;
  } catch (err) {
    console.warn("MDBList ratings fetch warning:", err);
  }

  return null;
}
