/**
 * Which seasons of an anime have an English dub.
 *
 * None of the APIs the app already uses say anything about dubs, so this joins two open datasets:
 *  - MAL-Dubs (github.com/MAL-Dubs/MAL-Dubs): the MyAnimeList ids of every English-dubbed title
 *  - Fribb/anime-lists: maps each MyAnimeList entry to its TMDb show and TMDb season number
 * Both files are downloaded at most once a day and only the small lookup built from them is kept in memory.
 */

const DUBS_URL = "https://raw.githubusercontent.com/MAL-Dubs/MAL-Dubs/main/data/dubInfo.json";
const MAPPING_URL = "https://raw.githubusercontent.com/Fribb/anime-lists/master/anime-list-full.json";
const TTL_MS = 24 * 60 * 60 * 1000;
const RETRY_MS = 10 * 60 * 1000;

export type DubStatus = "full" | "partial";
/** season number → how much of it is dubbed (seasons that are not dubbed are left out) */
export type SeasonDubs = Record<number, DubStatus>;

interface Entry {
  mal: number;
  season: number;
  /** Episodes of the TMDb season that come before this entry (0 when it starts the season or is unknown) */
  offset: number;
  offsetKnown: boolean;
}

interface Lookup {
  /** TMDb show id → the MyAnimeList entries (with their TMDb season) that make it up */
  byShow: Map<number, Entry[]>;
  dubbed: Set<number>;
}

let cache: { at: number; ok: boolean; lookup: Lookup } | null = null;
let inflight: Promise<Lookup> | null = null;

async function getJson(url: string) {
  // The mapping file is several MB, more than Next's fetch cache stores, so caching is done here in memory instead
  const res = await fetch(url, { cache: "no-store", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.json();
}

async function load(): Promise<Lookup> {
  const [dubInfo, mapping] = await Promise.all([getJson(DUBS_URL), getJson(MAPPING_URL)]);
  const dubbed = new Set<number>(Array.isArray(dubInfo?.dubbed) ? dubInfo.dubbed : []);
  const byShow = new Map<number, Entry[]>();
  if (Array.isArray(mapping)) {
    for (const e of mapping) {
      const show = e?.themoviedb_id?.tv;
      const mal = e?.mal_id;
      const season = e?.season?.tmdb;
      // Season 0 / missing season numbers are specials, movies and OVAs: they don't make a TMDb season
      if (typeof show !== "number" || typeof mal !== "number" || typeof season !== "number" || season < 1) continue;
      if (e.type && !/^(TV|ONA)$/i.test(String(e.type))) continue;
      const off = e?.episode_offset?.tmdb;
      const entry: Entry = { mal, season, offset: typeof off === "number" ? off : 0, offsetKnown: typeof off === "number" };
      const list = byShow.get(show);
      if (list) list.push(entry);
      else byShow.set(show, [entry]);
    }
  }
  return { byShow, dubbed };
}

async function getLookup(): Promise<Lookup | null> {
  const now = Date.now();
  if (cache && now - cache.at < (cache.ok ? TTL_MS : RETRY_MS)) return cache.ok ? cache.lookup : null;
  inflight ??= load().finally(() => {
    inflight = null;
  });
  try {
    const lookup = await inflight;
    cache = { at: Date.now(), ok: true, lookup };
    return lookup;
  } catch (err) {
    console.warn("Dub lookup warning:", err);
    // Keep serving the last good copy if there is one; otherwise try again in a few minutes
    if (cache?.ok) {
      cache = { ...cache, at: Date.now() - TTL_MS + RETRY_MS };
      return cache.lookup;
    }
    cache = { at: Date.now(), ok: false, lookup: { byShow: new Map(), dubbed: new Set() } };
    return null;
  }
}

/** season number → the episode ranges [first, last] that are dubbed (only for seasons that are dubbed in part, and only when the ranges are known) */
export type DubEpisodes = Record<number, [number, number][]>;

/** Dubbed seasons of a TMDb show (empty when none, or when the datasets can't be reached) */
export async function fetchSeasonDubs(tmdbId: number): Promise<SeasonDubs> {
  return (await fetchDubInfo(tmdbId)).seasons;
}

/** Dubbed seasons of a TMDb show, and for part-dubbed seasons which episodes have the dub */
export async function fetchDubInfo(tmdbId: number): Promise<{ seasons: SeasonDubs; episodes: DubEpisodes }> {
  const lookup = await getLookup();
  const entries = lookup?.byShow.get(tmdbId);
  if (!lookup || !entries) return { seasons: {}, episodes: {} };
  const perSeason = new Map<number, { total: number; dubbed: number }>();
  for (const { mal, season } of entries) {
    const s = perSeason.get(season) ?? { total: 0, dubbed: 0 };
    s.total++;
    if (lookup.dubbed.has(mal)) s.dubbed++;
    perSeason.set(season, s);
  }
  const result: SeasonDubs = {};
  perSeason.forEach((s, season) => {
    if (s.dubbed > 0) result[season] = s.dubbed === s.total ? "full" : "partial";
  });
  // Each entry covers the episodes from its offset up to where the next entry of that season begins
  const episodes: DubEpisodes = {};
  for (const season of Object.keys(result).map(Number)) {
    if (result[season] !== "partial") continue;
    const list = entries.filter((e) => e.season === season).sort((a, b) => a.offset - b.offset);
    // Several entries with no offsets can't be told apart
    if (list.filter((e) => !e.offsetKnown).length > 1) continue;
    const ranges: [number, number][] = [];
    list.forEach((e, i) => {
      if (!lookup.dubbed.has(e.mal)) return;
      const start = e.offset + 1;
      const end = i + 1 < list.length ? list[i + 1].offset : Number.MAX_SAFE_INTEGER;
      const last = ranges[ranges.length - 1];
      if (last && last[1] + 1 >= start) last[1] = end;
      else ranges.push([start, end]);
    });
    if (ranges.length) episodes[season] = ranges;
  }
  return { seasons: result, episodes };
}

/** The language a TMDb show was originally made in (a two-letter code like "ja" or "en"), or null if unknown */
export async function fetchOriginalLanguage(tmdbId: number): Promise<string | null> {
  const key = process.env.TMDB_API_KEY?.trim();
  if (!key) return null;
  try {
    const isToken = key.length > 50;
    const url = `https://api.themoviedb.org/3/tv/${tmdbId}${isToken ? "" : `?api_key=${key}`}`;
    const res = await fetch(url, {
      headers: { accept: "application/json", ...(isToken ? { Authorization: `Bearer ${key}` } : {}) },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const lang = (await res.json())?.original_language;
    return typeof lang === "string" && lang ? lang : null;
  } catch {
    return null;
  }
}
