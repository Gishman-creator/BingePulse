const MDBLIST_API_URL = "https://api.mdblist.com";

export interface MdblistRatings {
  imdb?: number | string | null;
  tomatoes?: number | string | null;
  popcorn?: number | string | null;
  tmdb?: number | string | null;
  metacritic?: number | string | null;
  trakt?: number | string | null;
  myanimelist?: number | string | null;
  certification?: string | null;
  age_rating?: number | string | null;
  score?: number | null;
  isAnime?: boolean;
  onCrunchyroll?: boolean;
}

/**
 * Fetches multi-platform ratings (IMDb, Rotten Tomatoes, Popcorn, TMDb, Metacritic, Anime) from MDBList API.
 */
export async function fetchMdblistRatings(
  tmdbId: number,
  mediaType: "movie" | "tv" = "movie"
): Promise<MdblistRatings | null> {
  const apiKey = process.env.MDBLIST_API_KEY?.replace(/^["']|["']$/g, "").trim();
  if (!apiKey || apiKey === "") return null;

  try {
    const providerType = mediaType === "movie" ? "movie" : "show";
    const url = `${MDBLIST_API_URL}/tmdb/${providerType}/${tmdbId}/?apikey=${apiKey}`;
    const res = await fetch(url, {
      headers: { accept: "application/json" },
      next: { revalidate: 86400 }, // Cache for 24 hours
    });

    if (!res.ok) return null;
    const data = await res.json();
    if (!data || data.response === false) return null;

    const ratings: MdblistRatings = {};

    if (Array.isArray(data.ratings)) {
      data.ratings.forEach((r: any) => {
        const source = String(r.source || "").toLowerCase();
        const numVal = Number(r.value);
        if (source === "imdb" && r.value && numVal > 0) {
          ratings.imdb = r.value;
        } else if (source === "tomatoes" && r.value != null && numVal > 0) {
          ratings.tomatoes = `${r.value}%`;
        } else if (source === "popcorn" && r.value != null && numVal > 0) {
          ratings.popcorn = `${r.value}%`;
        } else if (source === "tmdb" && r.value != null && numVal > 0) {
          ratings.tmdb = numVal > 10 ? (numVal / 10).toFixed(1) : String(r.value);
        } else if (source === "metacritic" && r.value != null && numVal > 0) {
          ratings.metacritic = r.value;
        } else if (source === "trakt" && r.value != null && numVal > 0) {
          ratings.trakt = r.value;
        } else if (source === "myanimelist" && r.value != null && numVal > 0) {
          ratings.myanimelist = r.value;
        }
      });
    }

    // Only genuine anime (MDBList "Anime" genre) or titles streaming on Crunchyroll should get a Crunchyroll score
    ratings.isAnime = Array.isArray(data.genres)
      && data.genres.some((g: any) => String(g?.title || "").toLowerCase() === "anime");
    ratings.onCrunchyroll = Array.isArray(data.watch_providers)
      && data.watch_providers.some((p: any) => /crunchyroll/i.test(String(p?.name || "")));

    if (data.score && !ratings.score) ratings.score = data.score;
    if (data.certification) ratings.certification = String(data.certification).trim();
    if (data.age_rating) ratings.age_rating = data.age_rating;

    if (Object.keys(ratings).length > 0) return ratings;
  } catch (err) {
    console.warn("MDBList ratings fetch warning:", err);
  }

  return null;
}
