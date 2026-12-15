import "server-only";

import { cache } from "react";
import { createClient, Client } from "@libsql/client";
import { withoutAnnouncedPlaceholders } from "./episodes";
import path from "path";
import fs from "fs";
import {
  MediaItem,
  UserWatchState,
  EpisodeWatchHistory,
  UserSettings,
  MediaWithWatchState,
  NotificationItem,
  User,
} from "./types";
import { formatNotificationMessage } from "./date-utils";

const isProd =
  process.env.IS_PROD === "true" ||
  process.env.NEXT_PUBLIC_IS_PROD === "true" ||
  process.env.NODE_ENV === "production";

const isVercel = Boolean(process.env.VERCEL || process.env.NEXT_PUBLIC_VERCEL_ENV);
const targetDir = isVercel ? "/tmp" : path.join(process.cwd(), "lib");

if (!fs.existsSync(targetDir)) {
  try {
    fs.mkdirSync(targetDir, { recursive: true });
  } catch (e) {}
}

const devDbPath = path.join(targetDir, "bingepulse_dev.db");
const legacyDbPath = path.join(process.cwd(), "lib", "bingepulse.db");

// Preserve legacy dev data if dev db missing
if (!isVercel && !fs.existsSync(devDbPath) && fs.existsSync(legacyDbPath)) {
  try {
    fs.copyFileSync(legacyDbPath, devDbPath);
  } catch (e) {}
}

const dbFileName = isProd ? "bingepulse_prod.db" : "bingepulse_dev.db";
const DB_FILE = path.join(targetDir, dbFileName);
const bundledDbPath = path.join(process.cwd(), "lib", dbFileName);

// On Vercel serverless, copy bundled database from read-only project root to writable /tmp
if (isVercel && fs.existsSync(bundledDbPath) && !fs.existsSync(DB_FILE)) {
  try {
    fs.copyFileSync(bundledDbPath, DB_FILE);
  } catch (e) {
    console.error("Failed to copy DB file to /tmp on Vercel:", e);
  }
}

const CURRENT_SCHEMA_VERSION = 5;

const globalForDb = globalThis as unknown as {
  libsqlClient?: Client;
  schemaVersion?: number;
};

export function getDb(): Client {
  if (!globalForDb.libsqlClient) {
    const remoteUrl = process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL;
    const authToken = process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN;

    if (isProd || remoteUrl) {
      if (!remoteUrl) {
        console.warn(
          "WARNING: Production mode (IS_PROD=true) is active but TURSO_DATABASE_URL environment variable is missing."
        );
      }
      globalForDb.libsqlClient = createClient({
        url: remoteUrl || `file:${DB_FILE.replace(/\\/g, "/")}`,
        authToken: authToken || undefined,
      });
    } else {
      globalForDb.libsqlClient = createClient({
        url: `file:${DB_FILE.replace(/\\/g, "/")}`,
      });
    }
  }
  return globalForDb.libsqlClient;
}

let schemaPromise: Promise<Client> | null = null;

// Concurrent callers (layout + page) share a single migration run
export function ensureSchemaInitialized(): Promise<Client> {
  if (globalForDb.schemaVersion === CURRENT_SCHEMA_VERSION) return Promise.resolve(getDb());
  if (!schemaPromise) {
    schemaPromise = runSchemaMigrations().finally(() => {
      schemaPromise = null;
    });
  }
  return schemaPromise;
}

async function runSchemaMigrations(): Promise<Client> {
  const client = getDb();
  if (globalForDb.schemaVersion === CURRENT_SCHEMA_VERSION) return client;

  // Skip ~25 sequential migration round trips on cold starts when the database is already up to date
  try {
    const versionRes = await client.execute("PRAGMA user_version");
    if (Number(Object.values(versionRes.rows[0] ?? {})[0]) === CURRENT_SCHEMA_VERSION) {
      globalForDb.schemaVersion = CURRENT_SCHEMA_VERSION;
      return client;
    }
  } catch {}

  await client.execute(`
    CREATE TABLE IF NOT EXISTS media_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tmdb_id INTEGER UNIQUE NOT NULL,
        media_type TEXT CHECK(media_type IN ('movie', 'tv')) NOT NULL,
        title TEXT NOT NULL,
        poster_path TEXT,
        backdrop_path TEXT,
        overview TEXT,
        status TEXT,
        next_release_date DATE,
        genres TEXT,
        runtime TEXT,
        imdb_rating TEXT,
        tomatoes_rating TEXT,
        metacritic_rating TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Migrate table if columns missing
  try {
    await client.execute("ALTER TABLE media_items ADD COLUMN genres TEXT");
  } catch (e) { }

  try {
    await client.execute("ALTER TABLE media_items ADD COLUMN runtime TEXT");
  } catch (e) { }

  try {
    await client.execute("ALTER TABLE media_items ADD COLUMN imdb_rating TEXT");
  } catch (e) { }

  try {
    await client.execute("ALTER TABLE media_items ADD COLUMN tomatoes_rating TEXT");
  } catch (e) { }

  try {
    await client.execute("ALTER TABLE media_items ADD COLUMN metacritic_rating TEXT");
  } catch (e) { }

  try {
    await client.execute("ALTER TABLE media_items ADD COLUMN popcorn_rating TEXT");
  } catch (e) { }

  try {
    await client.execute("ALTER TABLE media_items ADD COLUMN tmdb_rating TEXT");
  } catch (e) { }

  try {
    await client.execute("ALTER TABLE media_items ADD COLUMN anime_rating TEXT");
  } catch (e) { }

  try {
    await client.execute("ALTER TABLE media_items ADD COLUMN certification TEXT");
  } catch (e) { }

  try {
    await client.execute("ALTER TABLE media_items ADD COLUMN age_rating INTEGER");
  } catch (e) { }

  await client.execute(`
    CREATE TABLE IF NOT EXISTS user_watch_state (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        media_id INTEGER REFERENCES media_items(id) ON DELETE CASCADE,
        is_movie_watched BOOLEAN DEFAULT 0,
        last_watched_season INTEGER DEFAULT 0,
        last_watched_episode INTEGER DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS episode_watch_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        media_id INTEGER REFERENCES media_items(id) ON DELETE CASCADE,
        season_number INTEGER NOT NULL,
        episode_number INTEGER NOT NULL,
        is_watched BOOLEAN DEFAULT 0,
        air_date DATE,
        name TEXT,
        overview TEXT,
        still_path TEXT,
        UNIQUE(media_id, season_number, episode_number)
    );
  `);

  try {
    await client.execute("ALTER TABLE episode_watch_history ADD COLUMN name TEXT");
  } catch (e) { }

  try {
    await client.execute("ALTER TABLE episode_watch_history ADD COLUMN overview TEXT");
  } catch (e) { }

  try {
    await client.execute("ALTER TABLE episode_watch_history ADD COLUMN still_path TEXT");
  } catch (e) { }

  await client.execute(`
    CREATE TABLE IF NOT EXISTS user_settings (
        id INTEGER PRIMARY KEY DEFAULT 1,
        user_name TEXT DEFAULT 'MIGISHA Yvan',
        email TEXT DEFAULT 'yvanmigisha@gmail.com',
        notify_email BOOLEAN DEFAULT 1,
        notify_browser BOOLEAN DEFAULT 1,
        notify_on_release_day BOOLEAN DEFAULT 1,
        notify_days_before INTEGER DEFAULT 1,
        default_view TEXT DEFAULT 'grid',
        last_checkup_date TEXT DEFAULT NULL
    );
  `);

  try {
    await client.execute("ALTER TABLE user_settings ADD COLUMN last_checkup_date TEXT");
  } catch (e) { }


  const settingsRes = await client.execute("SELECT COUNT(*) as count FROM user_settings");
  const count = Number(settingsRes.rows[0]?.count || 0);

  if (count === 0) {
    await client.execute({
      sql: `INSERT INTO user_settings (id, user_name, email, notify_email, notify_browser, notify_on_release_day, notify_days_before, default_view)
            VALUES (1, 'MIGISHA Yvan', 'yvanmigisha@gmail.com', 1, 1, 1, 1, 'grid')`,
      args: [],
    });
  } else {
    await client.execute({
      sql: `UPDATE user_settings SET user_name = 'MIGISHA Yvan', email = 'yvanmigisha@gmail.com' WHERE id = 1`,
      args: [],
    });
  }

  await client.execute(`
    CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT CHECK(type IN ('new_season', 'episode_air', 'movie_release', 'general')) DEFAULT 'general',
        media_id INTEGER REFERENCES media_items(id) ON DELETE CASCADE,
        is_read BOOLEAN DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Drag-and-drop ordering was removed; drop its table
  await client.execute("DROP TABLE IF EXISTS media_order");

  await client.execute(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT,
        role TEXT CHECK(role IN ('admin', 'user')) DEFAULT 'user',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Seed default admin yvanmigisha@gmail.com if not exists
  const adminRes = await client.execute({
    sql: "SELECT COUNT(*) as count FROM users WHERE email = ?",
    args: ["yvanmigisha@gmail.com"],
  });
  const adminCount = Number(adminRes.rows[0]?.count || 0);
  if (adminCount === 0) {
    await client.execute({
      sql: "INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)",
      args: ["yvanmigisha@gmail.com", "admin123", "admin"],
    });
  }

  try {
    await client.execute(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION}`);
  } catch {}

  globalForDb.schemaVersion = CURRENT_SCHEMA_VERSION;
  return client;
}

// Data Query Helpers
// Three batched queries (not 2 per title) and memoised per request, so the layout and the page share one load.
export const getAllMediaWithState = cache(async (): Promise<MediaWithWatchState[]> => {
  const client = await ensureSchemaInitialized();
  // Newest first
  const [itemsRes, watchRes, episodesRes] = await client.batch(
    [
      "SELECT * FROM media_items ORDER BY created_at DESC",
      "SELECT * FROM user_watch_state",
      "SELECT * FROM episode_watch_history ORDER BY season_number ASC, episode_number ASC",
    ],
    "read"
  );

  const watchByMedia = new Map<number, any>();
  for (const row of watchRes.rows as any[]) {
    const key = Number(row.media_id);
    if (!watchByMedia.has(key)) watchByMedia.set(key, row);
  }

  const episodesByMedia = new Map<number, EpisodeWatchHistory[]>();
  for (const ep of episodesRes.rows as any[]) {
    const mediaId = Number(ep.media_id);
    const list = episodesByMedia.get(mediaId) ?? [];
    list.push({
      id: Number(ep.id),
      media_id: mediaId,
      season_number: Number(ep.season_number),
      episode_number: Number(ep.episode_number),
      is_watched: Boolean(ep.is_watched),
      air_date: ep.air_date ? String(ep.air_date) : null,
      name: ep.name ? String(ep.name) : null,
      overview: ep.overview ? String(ep.overview) : null,
      still_path: ep.still_path ? String(ep.still_path) : null,
    });
    episodesByMedia.set(mediaId, list);
  }

  const today = new Date().toISOString().split("T")[0];
  const items = itemsRes.rows as unknown as MediaItem[];

  return items.map((item) => {
    const rawWs = watchByMedia.get(Number(item.id));
    const watch_state: UserWatchState | undefined = rawWs
      ? {
        id: Number(rawWs.id),
        media_id: Number(rawWs.media_id),
        is_movie_watched: Boolean(rawWs.is_movie_watched),
        last_watched_season: Number(rawWs.last_watched_season),
        last_watched_episode: Number(rawWs.last_watched_episode),
        updated_at: String(rawWs.updated_at),
      }
      : undefined;

    // Hide "announced season" placeholders (a lone "Episode 51" months away): they show up as an extra episode or a
    // phantom one-episode season
    const episodes = withoutAnnouncedPlaceholders(episodesByMedia.get(Number(item.id)) ?? [], today);
    const next_unwatched_episode =
      episodes.find((ep) => !ep.is_watched && ep.air_date && ep.air_date <= today) || null;

    return {
      ...item,
      id: Number(item.id),
      tmdb_id: Number(item.tmdb_id),
      genres: item.genres ? String(item.genres) : null,
      runtime: item.runtime ? String(item.runtime) : null,
      imdb_rating: item.imdb_rating ? String(item.imdb_rating) : null,
      tomatoes_rating: item.tomatoes_rating ? String(item.tomatoes_rating) : null,
      metacritic_rating: item.metacritic_rating ? String(item.metacritic_rating) : null,
      watch_state,
      episodes,
      total_episodes_count: episodes.length,
      watched_episodes_count: episodes.filter((e) => e.is_watched).length,
      next_unwatched_episode,
    };
  });
});

export async function getUserSettings(): Promise<UserSettings> {
  const client = await ensureSchemaInitialized();
  const res = await client.execute("SELECT * FROM user_settings WHERE id = 1");
  const raw = res.rows[0] as any;
  if (!raw) {
    return {
      id: 1,
      user_name: "Yvan",
      email: "user@bingepulse.app",
      notify_email: true,
      notify_browser: true,
      notify_on_release_day: true,
      notify_days_before: 1,
      default_view: "grid",
    };
  }
  return {
    id: Number(raw.id),
    user_name: String(raw.user_name),
    email: String(raw.email),
    notify_email: Boolean(raw.notify_email),
    notify_browser: Boolean(raw.notify_browser),
    notify_on_release_day: Boolean(raw.notify_on_release_day),
    notify_days_before: Number(raw.notify_days_before),
    default_view: raw.default_view === "compact" ? "compact" : "grid",
    last_checkup_date: raw.last_checkup_date ? String(raw.last_checkup_date) : null,
  };
}

export async function getLastCheckupDate(): Promise<string | null> {
  const client = await ensureSchemaInitialized();
  try {
    const res = await client.execute("SELECT last_checkup_date FROM user_settings WHERE id = 1");
    const raw = res.rows[0] as any;
    return raw?.last_checkup_date ? String(raw.last_checkup_date) : null;
  } catch (e: any) {
    if (String(e).includes("no such column") || e?.message?.includes("last_checkup_date")) {
      try {
        await client.execute("ALTER TABLE user_settings ADD COLUMN last_checkup_date TEXT");
        const res = await client.execute("SELECT last_checkup_date FROM user_settings WHERE id = 1");
        const raw = res.rows[0] as any;
        return raw?.last_checkup_date ? String(raw.last_checkup_date) : null;
      } catch (inner) {
        console.error("Failed to migrate last_checkup_date column:", inner);
      }
    }
    return null;
  }
}

export async function setLastCheckupDate(date: string): Promise<void> {
  const client = await ensureSchemaInitialized();
  try {
    await client.execute({
      sql: "UPDATE user_settings SET last_checkup_date = ? WHERE id = 1",
      args: [date],
    });
  } catch (e: any) {
    if (String(e).includes("no such column") || e?.message?.includes("last_checkup_date")) {
      try {
        await client.execute("ALTER TABLE user_settings ADD COLUMN last_checkup_date TEXT");
        await client.execute({
          sql: "UPDATE user_settings SET last_checkup_date = ? WHERE id = 1",
          args: [date],
        });
      } catch (inner) {
        console.error("Failed to migrate and set last_checkup_date:", inner);
      }
    } else {
      throw e;
    }
  }
}


export async function updateUserSettings(settings: Partial<UserSettings>): Promise<UserSettings> {
  const client = await ensureSchemaInitialized();
  const current = await getUserSettings();

  const newName = settings.user_name ?? current.user_name;
  const newEmail = settings.email ?? current.email;
  const newNotifyEmail = settings.notify_email !== undefined ? (settings.notify_email ? 1 : 0) : (current.notify_email ? 1 : 0);
  const newNotifyBrowser = settings.notify_browser !== undefined ? (settings.notify_browser ? 1 : 0) : (current.notify_browser ? 1 : 0);
  const newNotifyRelease = settings.notify_on_release_day !== undefined ? (settings.notify_on_release_day ? 1 : 0) : (current.notify_on_release_day ? 1 : 0);
  const newDaysBefore = settings.notify_days_before ?? current.notify_days_before;
  const newDefaultView = settings.default_view ?? current.default_view;

  await client.execute({
    sql: `UPDATE user_settings SET 
      user_name = ?,
      email = ?,
      notify_email = ?,
      notify_browser = ?,
      notify_on_release_day = ?,
      notify_days_before = ?,
      default_view = ?
    WHERE id = 1`,
    args: [
      newName,
      newEmail,
      newNotifyEmail,
      newNotifyBrowser,
      newNotifyRelease,
      newDaysBefore,
      newDefaultView,
    ],
  });

  return await getUserSettings();
}

export async function resetDatabase() {
  const client = await ensureSchemaInitialized();
  await client.execute("DELETE FROM notifications;");
  await client.execute("DELETE FROM episode_watch_history;");
  await client.execute("DELETE FROM user_watch_state;");
  await client.execute("DELETE FROM media_items;");
}

export async function getNotifications(): Promise<NotificationItem[]> {
  const client = await ensureSchemaInitialized();
  const res = await client.execute(`
    SELECT 
      n.id,
      n.title,
      n.message,
      n.type,
      n.media_id,
      n.is_read,
      n.created_at,
      m.poster_path,
      m.title AS media_title,
      m.media_type
    FROM notifications n
    LEFT JOIN media_items m ON n.media_id = m.id
    ORDER BY n.created_at DESC
  `);
  return res.rows.map((row: any) => ({
    id: Number(row.id),
    title: String(row.title),
    message: formatNotificationMessage(String(row.message)),
    type: row.type as any,
    media_id: row.media_id ? Number(row.media_id) : null,
    poster_path: row.poster_path ? String(row.poster_path) : null,
    media_title: row.media_title ? String(row.media_title) : null,
    media_type: row.media_type ? (row.media_type as "movie" | "tv") : null,
    is_read: Boolean(row.is_read),
    created_at: String(row.created_at),
  }));
}

/**
 * Creates a notification. Returns false (and writes nothing) when the same "aired / released" notification
 * already exists, so overlapping update checks can never produce doubles. The comparison is done in SQL, in
 * one statement, so two checks running at the same moment cannot both pass it.
 */
export async function createNotification(
  title: string,
  message: string,
  type: "new_season" | "episode_air" | "movie_release" | "general",
  mediaId: number | null
): Promise<boolean> {
  const client = await ensureSchemaInitialized();

  // "New Season" / "New Episodes" messages can legitimately repeat on later days, so only the
  // per-episode and per-movie notifications (which name the episode / title) are de-duplicated.
  if (type === "episode_air" || type === "movie_release") {
    // The same event may have been stored with the raw ISO date or the display date; treat both as equal
    const formatted = formatNotificationMessage(message);
    const res = await client.execute({
      sql: `INSERT INTO notifications (title, message, type, media_id, is_read)
            SELECT ?, ?, ?, ?, 0
            WHERE NOT EXISTS (
              SELECT 1 FROM notifications
              WHERE title = ? AND message IN (?, ?) AND media_id IS ?
            )`,
      args: [title, message, type, mediaId, title, message, formatted, mediaId],
    });
    return res.rowsAffected > 0;
  }

  await client.execute({
    sql: `INSERT INTO notifications (title, message, type, media_id, is_read)
          VALUES (?, ?, ?, ?, 0)`,
    args: [title, message, type, mediaId],
  });
  return true;
}

export async function markNotificationRead(id: number): Promise<void> {
  const client = await ensureSchemaInitialized();
  await client.execute({
    sql: "UPDATE notifications SET is_read = 1 WHERE id = ?",
    args: [id],
  });
}

export async function markNotificationUnread(id: number): Promise<void> {
  const client = await ensureSchemaInitialized();
  await client.execute({
    sql: "UPDATE notifications SET is_read = 0 WHERE id = ?",
    args: [id],
  });
}

export async function markAllNotificationsRead(): Promise<void> {
  const client = await ensureSchemaInitialized();
  await client.execute("UPDATE notifications SET is_read = 1");
}

export async function deleteNotification(id: number): Promise<void> {
  const client = await ensureSchemaInitialized();
  await client.execute({
    sql: "DELETE FROM notifications WHERE id = ?",
    args: [id],
  });
}

export async function clearAllNotifications(): Promise<void> {
  const client = await ensureSchemaInitialized();
  await client.execute("DELETE FROM notifications");
}

export async function getUsers(): Promise<User[]> {
  const client = await ensureSchemaInitialized();
  const res = await client.execute("SELECT * FROM users ORDER BY created_at DESC");
  return res.rows.map((row: any) => ({
    id: Number(row.id),
    email: String(row.email),
    password_hash: row.password_hash ? String(row.password_hash) : null,
    role: row.role as "admin" | "user",
    created_at: String(row.created_at),
  }));
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const client = await ensureSchemaInitialized();
  const res = await client.execute({
    sql: "SELECT * FROM users WHERE email = ?",
    args: [email.toLowerCase().trim()],
  });
  const row = res.rows[0] as any;
  if (!row) return null;
  return {
    id: Number(row.id),
    email: String(row.email),
    password_hash: row.password_hash ? String(row.password_hash) : null,
    role: row.role as "admin" | "user",
    created_at: String(row.created_at),
  };
}

export async function createUser(
  email: string,
  passwordHash: string | null,
  role: "admin" | "user"
): Promise<void> {
  const client = await ensureSchemaInitialized();
  await client.execute({
    sql: "INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)",
    args: [email.toLowerCase().trim(), passwordHash, role],
  });
}

export async function deleteUser(id: number): Promise<void> {
  const client = await ensureSchemaInitialized();
  await client.execute({
    sql: "DELETE FROM users WHERE id = ?",
    args: [id],
  });
}
