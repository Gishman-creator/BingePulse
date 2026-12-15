import "server-only";

import { getDb } from "./db";
import { fetchDubInfo, fetchOriginalLanguage, type DubEpisodes, type SeasonDubs } from "./dubs";

/**
 * Language and English-dub info for every TV show the app has come across, kept in the database so a title page never
 * waits on the big public datasets (see lib/dubs.ts). A row is written the first time a show is opened or searched,
 * and refreshed once it is older than a week: on access, and for everything at once by the weekly /api/dubs-refresh.
 */

export interface StoredDubInfo {
  language: string | null;
  seasons: SeasonDubs;
  episodes: DubEpisodes;
}

export const DUB_REFRESH_MS = 7 * 24 * 60 * 60 * 1000;

let tableReady: Promise<void> | null = null;

function ensureTable(): Promise<void> {
  tableReady ??= getDb()
    .execute(`
      CREATE TABLE IF NOT EXISTS title_dub_info (
        tmdb_id INTEGER PRIMARY KEY,
        original_language TEXT,
        seasons TEXT NOT NULL DEFAULT '{}',
        episodes TEXT NOT NULL DEFAULT '{}',
        updated_at INTEGER NOT NULL
      )
    `)
    .then(() => undefined)
    .catch((err) => {
      tableReady = null;
      throw err;
    });
  return tableReady;
}

function parse(row: Record<string, unknown>): { info: StoredDubInfo; updatedAt: number } {
  const json = (v: unknown) => {
    try {
      return JSON.parse(String(v ?? "{}"));
    } catch {
      return {};
    }
  };
  return {
    info: { language: (row.original_language as string | null) ?? null, seasons: json(row.seasons), episodes: json(row.episodes) },
    updatedAt: Number(row.updated_at) || 0,
  };
}

async function save(tmdbId: number, info: StoredDubInfo) {
  await getDb().execute({
    sql: `INSERT INTO title_dub_info (tmdb_id, original_language, seasons, episodes, updated_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(tmdb_id) DO UPDATE SET original_language = excluded.original_language, seasons = excluded.seasons,
            episodes = excluded.episodes, updated_at = excluded.updated_at`,
    args: [tmdbId, info.language, JSON.stringify(info.seasons), JSON.stringify(info.episodes), Date.now()],
  });
}

/** Builds the info from the TMDb language and the public dub datasets (nothing is stored when TMDb can't be reached) */
async function compute(tmdbId: number): Promise<StoredDubInfo | null> {
  const [language, dubs] = await Promise.all([fetchOriginalLanguage(tmdbId), fetchDubInfo(tmdbId)]);
  if (!language) return null;
  return { language, seasons: dubs.seasons, episodes: dubs.episodes };
}

/** Re-reads one show from the sources and stores it */
export async function refreshDubInfo(tmdbId: number): Promise<StoredDubInfo | null> {
  await ensureTable();
  const info = await compute(tmdbId);
  if (info) await save(tmdbId, info);
  return info;
}

/**
 * The stored info for a show. Unknown shows are fetched and stored right away; a stored row older than a week is returned
 * as it is and `onStale` (if given) is called so the caller can refresh it in the background.
 */
export async function getDubInfo(tmdbId: number, onStale?: (refresh: () => Promise<unknown>) => void): Promise<StoredDubInfo | null> {
  try {
    await ensureTable();
    const res = await getDb().execute({ sql: "SELECT * FROM title_dub_info WHERE tmdb_id = ?", args: [tmdbId] });
    if (res.rows[0]) {
      const { info, updatedAt } = parse(res.rows[0] as unknown as Record<string, unknown>);
      if (Date.now() - updatedAt > DUB_REFRESH_MS) onStale?.(() => refreshDubInfo(tmdbId));
      return info;
    }
    return await refreshDubInfo(tmdbId);
  } catch (err) {
    console.warn("Dub info store warning:", err);
    // The database is only a cache of public data: fall back to computing it
    return compute(tmdbId);
  }
}

/** Makes sure each of these shows has a row (used after a search, so a result is ready before it is opened) */
export async function ensureDubInfo(tmdbIds: number[]) {
  if (tmdbIds.length === 0) return;
  try {
    await ensureTable();
    const db = getDb();
    const res = await db.execute({
      sql: `SELECT tmdb_id FROM title_dub_info WHERE tmdb_id IN (${tmdbIds.map(() => "?").join(",")})`,
      args: tmdbIds,
    });
    const have = new Set(res.rows.map((r) => Number(r.tmdb_id)));
    for (const id of tmdbIds) if (!have.has(id)) await refreshDubInfo(id);
  } catch (err) {
    console.warn("Dub info prefetch warning:", err);
  }
}

/** Refreshes every stored show older than a week; returns how many were updated */
export async function refreshStaleDubInfo(limit = 200): Promise<number> {
  await ensureTable();
  const res = await getDb().execute({
    sql: "SELECT tmdb_id FROM title_dub_info WHERE updated_at < ? ORDER BY updated_at ASC LIMIT ?",
    args: [Date.now() - DUB_REFRESH_MS, limit],
  });
  let n = 0;
  for (const r of res.rows) {
    try {
      if (await refreshDubInfo(Number(r.tmdb_id))) n++;
    } catch (err) {
      console.warn("Dub refresh warning:", err);
    }
  }
  return n;
}
