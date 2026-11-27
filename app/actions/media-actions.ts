"use server";

import { revalidatePath } from "next/cache";
import {
  ensureSchemaInitialized,
  getAllMediaWithState,
  getNotifications,
  createNotification,
  markNotificationRead,
  markNotificationUnread,
  markAllNotificationsRead,
  clearAllNotifications,
  deleteNotification,
  getLastCheckupDate,
  setLastCheckupDate,
} from "@/lib/db";
import { searchTmdb, fetchTmdbDetails, MOCK_DEMO_ITEMS } from "@/lib/tmdb";
import { MediaType } from "@/lib/types";
import { getSessionUser } from "@/lib/auth-utils";
import { formatShortDate, formatNotificationMessage } from "@/lib/date-utils";

export async function searchTmdbAction(query: string) {
  if (!query || query.trim() === "") return [];
  return await searchTmdb(query);
}

export async function addMediaAction(tmdbId: number, mediaType: MediaType) {
  const user = await getSessionUser();
  if (!user) {
    return { success: false, error: "AUTH_REQUIRED", message: "Please log in first to perform this action." };
  }

  const client = await ensureSchemaInitialized();

  // Check if item already exists
  const existingRes = await client.execute({
    sql: "SELECT id FROM media_items WHERE tmdb_id = ?",
    args: [tmdbId],
  });

  if (existingRes.rows.length > 0) {
    return {
      success: false,
      message: "Item is already in your tracked library!",
      id: Number(existingRes.rows[0].id),
    };
  }

  // Fetch details from TMDb or Mock (bypassing cache for fresh data)
  const details = await fetchTmdbDetails(tmdbId, mediaType, true);
  if (!details) {
    return { success: false, message: "Media details could not be retrieved." };
  }

  // Generate unique 10-digit random ID
  let mediaId = Math.floor(1000000000 + Math.random() * 9000000000);
  let exists = true;
  while (exists) {
    const checkRes = await client.execute({
      sql: "SELECT id FROM media_items WHERE id = ?",
      args: [mediaId],
    });
    if (checkRes.rows.length === 0) {
      exists = false;
    } else {
      mediaId = Math.floor(1000000000 + Math.random() * 9000000000);
    }
  }

  await client.execute({
    sql: `INSERT INTO media_items (id, tmdb_id, media_type, title, poster_path, backdrop_path, overview, status, next_release_date, genres, runtime, imdb_rating, tomatoes_rating, popcorn_rating, tmdb_rating, anime_rating, metacritic_rating, certification, age_rating)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      mediaId,
      details.tmdb_id,
      details.media_type,
      details.title,
      details.poster_path,
      details.backdrop_path,
      details.overview,
      details.status,
      details.next_release_date,
      details.genres || null,
      details.runtime || null,
      details.imdb_rating || null,
      details.tomatoes_rating || null,
      details.popcorn_rating || null,
      details.tmdb_rating || null,
      details.anime_rating || null,
      details.metacritic_rating || null,
      details.certification || null,
      details.age_rating || null,
    ],
  });

  // Insert user_watch_state
  await client.execute({
    sql: `INSERT INTO user_watch_state (media_id, is_movie_watched, last_watched_season, last_watched_episode)
          VALUES (?, 0, 0, 0)`,
    args: [mediaId],
  });

  // Insert episode_watch_history if TV show
  if (details.media_type === "tv" && details.episodes && details.episodes.length > 0) {
    for (const ep of details.episodes) {
      await client.execute({
        sql: `INSERT INTO episode_watch_history (media_id, season_number, episode_number, is_watched, air_date, name, overview, still_path)
              VALUES (?, ?, ?, 0, ?, ?, ?, ?)`,
        args: [
          mediaId,
          ep.season_number,
          ep.episode_number,
          ep.air_date,
          ep.name || `Episode ${ep.episode_number}`,
          ep.overview || null,
          ep.still_path || null,
        ],
      });
    }
  }

  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/up-next");
  revalidatePath("/tracked-series");
  revalidatePath("/completed");
  revalidatePath("/radar");

  return { success: true, message: `Added "${details.title}" to BingePulse!`, id: mediaId };
}

/**
 * Watch-state actions take the state the user's screen wants (`desired`) and compare it with what is really saved.
 * If another device already changed it, nothing is written and STATE_CONFLICT is returned with the saved state,
 * so a stale screen can never silently flip the other device's change back.
 */
export async function toggleMovieWatchedAction(mediaId: number, desired?: boolean) {
  const user = await getSessionUser();
  if (!user) {
    return { success: false, error: "AUTH_REQUIRED", message: "Please log in first to perform this action." };
  }

  const client = await ensureSchemaInitialized();
  const mediaRes = await client.execute({
    sql: `SELECT m.title, m.next_release_date, w.is_movie_watched 
          FROM media_items m 
          LEFT JOIN user_watch_state w ON m.id = w.media_id 
          WHERE m.id = ?`,
    args: [mediaId],
  });

  const media = mediaRes.rows[0] as any;
  if (!media) return { success: false, message: "Media not found." };

  const today = new Date().toISOString().split("T")[0];
  const isUnreleased = media.next_release_date && media.next_release_date > today;
  if (isUnreleased) {
    return {
      success: false,
      error: "UNRELEASED_MOVIE",
      message: `"${media.title}" has not released yet (${media.next_release_date}). You cannot mark unreleased movies as watched.`,
    };
  }

  const current = media.is_movie_watched;
  const savedWatched = Boolean(current && Number(current) === 1);
  if (desired !== undefined && savedWatched === desired) {
    return {
      success: false,
      error: "STATE_CONFLICT",
      is_watched: savedWatched,
      message: savedWatched
        ? `"${media.title}" is already marked as watched (updated on another device). Showing the latest.`
        : `"${media.title}" is already marked as unwatched (updated on another device). Showing the latest.`,
    };
  }
  const newStatus = savedWatched ? 0 : 1;

  await client.execute({
    sql: `UPDATE user_watch_state 
          SET is_movie_watched = ?, updated_at = CURRENT_TIMESTAMP 
          WHERE media_id = ?`,
    args: [newStatus, mediaId],
  });

  revalidatePath("/");
  revalidatePath("/up-next");
  revalidatePath("/completed");
  revalidatePath("/radar");

  return { success: true, is_watched: Boolean(newStatus) };
}

export async function toggleEpisodeWatchedAction(
  mediaId: number,
  seasonNumber: number,
  episodeNumber: number,
  desired?: boolean
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return { success: false, error: "AUTH_REQUIRED", message: "Please log in first to perform this action." };
    }

    const client = await ensureSchemaInitialized();
    const epRes = await client.execute({
      sql: "SELECT is_watched, air_date FROM episode_watch_history WHERE media_id = ? AND season_number = ? AND episode_number = ?",
      args: [mediaId, seasonNumber, episodeNumber],
    });

    const ep = epRes.rows[0];
    if (!ep) {
      return { success: false, error: "NOT_FOUND", message: "That episode no longer exists. Refreshing the list." };
    }
    const today = new Date().toISOString().split("T")[0];

    // Check if trying to mark an un-aired episode as watched
    if (ep && ep.air_date && ep.air_date > today && Number(ep.is_watched) === 0) {
      return {
        success: false,
        error: "UNAIRED_EPISODE",
        message: `Episode ${episodeNumber} has not aired yet (${ep.air_date}). You cannot mark un-aired episodes as watched.`,
      };
    }

    const savedWatched = Boolean(ep && Number(ep.is_watched) === 1);
    if (desired !== undefined && savedWatched === desired) {
      return {
        success: false,
        error: "STATE_CONFLICT",
        is_watched: savedWatched,
        message: savedWatched
          ? `S${seasonNumber} E${episodeNumber} is already marked as watched (updated on another device). Showing the latest.`
          : `S${seasonNumber} E${episodeNumber} is already marked as unwatched (updated on another device). Showing the latest.`,
      };
    }
    const newWatched = savedWatched ? 0 : 1;

    // Guarded write: only applies if the saved state is still what we just read, so two devices can't both "win"
    const upd = await client.execute({
      sql: `UPDATE episode_watch_history
            SET is_watched = ?
            WHERE media_id = ? AND season_number = ? AND episode_number = ? AND is_watched = ?`,
      args: [newWatched, mediaId, seasonNumber, episodeNumber, savedWatched ? 1 : 0],
    });
    if (Number(upd.rowsAffected || 0) === 0) {
      return {
        success: false,
        error: "STATE_CONFLICT",
        is_watched: !savedWatched,
        message: `S${seasonNumber} E${episodeNumber} was just changed on another device. Showing the latest.`,
      };
    }

    // Update user_watch_state last watched season / episode if newly marked watched
    if (newWatched === 1) {
      await client.execute({
        sql: `UPDATE user_watch_state
              SET last_watched_season = MAX(last_watched_season, ?),
                  last_watched_episode = ?,
                  updated_at = CURRENT_TIMESTAMP
              WHERE media_id = ?`,
        args: [seasonNumber, episodeNumber, mediaId],
      });
    }

    revalidatePath("/");
    revalidatePath("/up-next");
    revalidatePath("/tracked-series");
    revalidatePath("/completed");

    return { success: true, is_watched: Boolean(newWatched) };
  } catch (err: any) {
    console.error("Error in toggleEpisodeWatchedAction:", err);
    return { success: false, message: err?.message || "You cannot perform this action right now." };
  }
}

/** Marks every aired episode up to and including the given one (across earlier seasons too) as watched. */
export async function markEpisodesUpToAction(
  mediaId: number,
  seasonNumber: number,
  episodeNumber: number
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return { success: false, error: "AUTH_REQUIRED", message: "Please log in first to perform this action." };
    }

    const client = await ensureSchemaInitialized();
    const today = new Date().toISOString().split("T")[0];

    // Specials (season 0) are only included when the chosen episode is itself a special
    const seasonFloor = seasonNumber > 0 ? 1 : 0;

    const res = await client.execute({
      sql: `UPDATE episode_watch_history
            SET is_watched = 1
            WHERE media_id = ?
              AND is_watched = 0
              AND season_number >= ?
              AND (season_number < ? OR (season_number = ? AND episode_number <= ?))
              AND air_date IS NOT NULL AND air_date <= ?`,
      args: [mediaId, seasonFloor, seasonNumber, seasonNumber, episodeNumber, today],
    });

    await client.execute({
      sql: `UPDATE user_watch_state
            SET last_watched_season = MAX(last_watched_season, ?),
                last_watched_episode = CASE
                  WHEN ? > last_watched_season THEN ?
                  WHEN ? = last_watched_season THEN MAX(last_watched_episode, ?)
                  ELSE last_watched_episode END,
                updated_at = CURRENT_TIMESTAMP
            WHERE media_id = ?`,
      args: [seasonNumber, seasonNumber, episodeNumber, seasonNumber, episodeNumber, mediaId],
    });

    revalidatePath("/");
    revalidatePath("/up-next");
    revalidatePath("/tracked-series");
    revalidatePath("/completed");

    return { success: true, updated: Number(res.rowsAffected || 0) };
  } catch (err: any) {
    console.error("Error in markEpisodesUpToAction:", err);
    return { success: false, message: err?.message || "You cannot perform this action right now." };
  }
}

export async function markSeasonWatchedAction(mediaId: number, seasonNumber: number) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return { success: false, error: "AUTH_REQUIRED", message: "Please log in first to perform this action." };
    }

    const client = await ensureSchemaInitialized();
    const today = new Date().toISOString().split("T")[0];

    // Check if season has un-aired episodes
    const unAiredRes = await client.execute({
      sql: "SELECT COUNT(*) as count FROM episode_watch_history WHERE media_id = ? AND season_number = ? AND (air_date IS NULL OR air_date > ?)",
      args: [mediaId, seasonNumber, today],
    });

    const unAiredCount = Number(unAiredRes.rows[0]?.count || 0);

    // Nothing left to mark: another device (or an earlier tap) already did it
    const pendingRes = await client.execute({
      sql: "SELECT COUNT(*) as count FROM episode_watch_history WHERE media_id = ? AND season_number = ? AND is_watched = 0 AND air_date IS NOT NULL AND air_date <= ?",
      args: [mediaId, seasonNumber, today],
    });
    if (Number(pendingRes.rows[0]?.count || 0) === 0) {
      return {
        success: false,
        error: "STATE_CONFLICT",
        message: `Season ${seasonNumber} is already fully watched (updated on another device). Showing the latest.`,
      };
    }

    // Mark only aired episodes in that season as watched
    await client.execute({
      sql: `UPDATE episode_watch_history
            SET is_watched = 1
            WHERE media_id = ? AND season_number = ? AND air_date IS NOT NULL AND air_date <= ?`,
      args: [mediaId, seasonNumber, today],
    });

    // Get max aired episode number in that season
    const maxEpRes = await client.execute({
      sql: "SELECT MAX(episode_number) as max_ep FROM episode_watch_history WHERE media_id = ? AND season_number = ? AND is_watched = 1",
      args: [mediaId, seasonNumber],
    });

    const maxEp = maxEpRes.rows[0]?.max_ep;
    if (maxEp !== undefined && maxEp !== null) {
      await client.execute({
        sql: `UPDATE user_watch_state
              SET last_watched_season = MAX(last_watched_season, ?),
                  last_watched_episode = ?,
                  updated_at = CURRENT_TIMESTAMP
              WHERE media_id = ?`,
        args: [seasonNumber, Number(maxEp), mediaId],
      });
    }

    revalidatePath("/");
    revalidatePath("/up-next");
    revalidatePath("/tracked-series");
    revalidatePath("/completed");

    if (unAiredCount > 0) {
      return {
        success: true,
        warning: true,
        message: `Marked all aired episodes in Season ${seasonNumber} as watched (${unAiredCount} un-aired episodes skipped).`,
      };
    }

    return { success: true, message: `Marked Season ${seasonNumber} as watched!` };
  } catch (err: any) {
    console.error("Error in markSeasonWatchedAction:", err);
    return { success: false, message: err?.message || "You cannot perform this action right now." };
  }
}

export async function deleteMediaAction(mediaId: number) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return { success: false, error: "AUTH_REQUIRED", message: "Please log in first to perform this action." };
    }

    const client = await ensureSchemaInitialized();
    const del = await client.execute({
      sql: "DELETE FROM media_items WHERE id = ?",
      args: [mediaId],
    });
    if (Number(del.rowsAffected || 0) === 0) {
      return {
        success: false,
        error: "STATE_CONFLICT",
        message: "This title was already removed from your library (on another device).",
      };
    }

    revalidatePath("/");
    revalidatePath("/up-next");
    revalidatePath("/tracked-series");
    revalidatePath("/completed");
    revalidatePath("/radar");
    revalidatePath("/media/[id]", "layout");

    return { success: true };
  } catch (err: any) {
    console.error("Error in deleteMediaAction:", err);
    return { success: false, message: err?.message || "You cannot perform this action right now." };
  }
}

export async function seedDemoDataAction() {
  const user = await getSessionUser();
  if (!user) {
    return { success: false, error: "AUTH_REQUIRED", message: "Please log in first to perform this action." };
  }

  for (const item of MOCK_DEMO_ITEMS) {
    await addMediaAction(item.tmdb_id, item.media_type);
  }

  // Pre-mark some episodes as watched for realistic dashboard experience!
  const client = await ensureSchemaInitialized();
  const mediaList = await getAllMediaWithState();

  const sever = mediaList.find((m) => m.title.includes("Severance"));
  if (sever && sever.episodes && sever.episodes.length > 0) {
    await client.execute({
      sql: "UPDATE episode_watch_history SET is_watched = 1 WHERE media_id = ? AND season_number = 1",
      args: [sever.id],
    });
    await client.execute({
      sql: "UPDATE user_watch_state SET last_watched_season = 1, last_watched_episode = 9 WHERE media_id = ?",
      args: [sever.id],
    });
  }

  const dune = mediaList.find((m) => m.title.includes("Dune"));
  if (dune) {
    await client.execute({
      sql: "UPDATE user_watch_state SET is_movie_watched = 1 WHERE media_id = ?",
      args: [dune.id],
    });
  }

  revalidatePath("/");
  revalidatePath("/up-next");
  revalidatePath("/tracked-series");
  revalidatePath("/completed");
  revalidatePath("/radar");

  return { success: true, message: "Demo media library successfully populated!" };
}

export async function syncAiredEpisodesAction(mediaId: number) {
  const user = await getSessionUser();
  if (!user) {
    return { success: false, error: "AUTH_REQUIRED", message: "Please log in first to perform this action." };
  }

  const client = await ensureSchemaInitialized();

  // 1. Get the media item from the database
  const mediaRes = await client.execute({
    sql: "SELECT * FROM media_items WHERE id = ?",
    args: [mediaId],
  });
  const media = mediaRes.rows[0] as any;
  if (!media) return { success: false, message: "Media not found" };

  // 2. Fetch fresh details from TMDb/TVMaze (bypassing cache for fresh data)
  const details = await fetchTmdbDetails(Number(media.tmdb_id), media.media_type as MediaType, true);
  if (!details) return { success: false, message: "Fresh details could not be found" };

  if (details.episodes && details.episodes.length > 0) {
    const today = new Date().toISOString().split("T")[0];

    // For each episode in the fetched details
    for (const ep of details.episodes) {
      const isAired = ep.air_date ? ep.air_date <= today : true;
      if (isAired) {
        // Update in the database if it exists
        await client.execute({
          sql: `UPDATE episode_watch_history 
                SET name = ?, overview = ?, still_path = ?, air_date = ? 
                WHERE media_id = ? AND season_number = ? AND episode_number = ?`,
          args: [
            ep.name || `Episode ${ep.episode_number}`,
            ep.overview || null,
            ep.still_path || null,
            ep.air_date,
            mediaId,
            ep.season_number,
            ep.episode_number,
          ],
        });
      }
    }
  }

  revalidatePath("/");
  revalidatePath(`/media/${mediaId}`);
  return { success: true };
}

// Stored notifications come back with display dates ("Nov 21, 2026") while new ones carry ISO dates, so
// both sides are normalised before comparing.
const notificationKey = (mediaId: number | null, title: string, message: string) =>
  `${mediaId}_${title}_${formatNotificationMessage(message)}`;

// Every page load asks for an update check and a check takes a while, so without this several checks
// overlap and each one creates the same notifications.
let updateCheckInFlight: Promise<Awaited<ReturnType<typeof runUpdateCheck>>> | null = null;

export async function checkForUpdatesAction(force: boolean = false) {
  if (updateCheckInFlight) return updateCheckInFlight;
  updateCheckInFlight = runUpdateCheck(force).finally(() => {
    updateCheckInFlight = null;
  });
  return updateCheckInFlight;
}

async function runUpdateCheck(force: boolean) {
  // 1. Verify user is logged in
  const user = await getSessionUser();
  if (!user) {
    return { success: false, skipped: true, message: "User is not logged in." };
  }

  const client = await ensureSchemaInitialized();
  const lastCheckup = await getLastCheckupDate();
  const today = new Date().toISOString().split("T")[0];

  // 2. If not forced and already checked up today in DB, skip
  if (!force && lastCheckup === today) {
    const latestNotifications = await getNotifications();
    return {
      success: true,
      skipped: true,
      message: "Already checked up for today.",
      newNotificationsCount: 0,
      notifications: latestNotifications,
    };
  }

  const allMedia = await getAllMediaWithState();

  // Fetch existing notifications to avoid duplicating notifications
  const existingNotifications = await getNotifications();
  const notifiedKeys = new Set(
    existingNotifications.map((n) => notificationKey(n.media_id, n.title, n.message))
  );

  let newNotificationsCount = 0;

  // Air date check function:
  // - If lastCheckup was null (first time): ONLY check for air dates matching today (never historical episodes!)
  // - If lastCheckup is set: check dates between lastCheckup and today (lastCheckup < airDate <= today)
  // - If forced on the same day: check airDate === today
  const isEligibleDate = (dateStr: string | null | undefined): boolean => {
    if (!dateStr) return false;
    if (!lastCheckup || lastCheckup === today) {
      return dateStr === today;
    }
    return dateStr > lastCheckup && dateStr <= today;
  };

  for (const item of allMedia) {
    try {
      const itemTrackedDate = item.created_at ? String(item.created_at).split("T")[0].split(" ")[0] : today;

      if (item.media_type === "tv") {
        // 1. Check existing episodes for recently aired ones that haven't been notified yet
        if (item.episodes) {
          for (const ep of item.episodes) {
            // When a new title is added, don't show that its past episodes have aired
            if (ep.air_date && ep.air_date <= itemTrackedDate) {
              continue;
            }

            if (ep.air_date && isEligibleDate(ep.air_date) && !ep.is_watched) {
              const notificationTitle = `Episode Aired: ${item.title}`;
              const notificationMsg = `Season ${ep.season_number} Episode ${ep.episode_number} ("${ep.name || 'Episode ' + ep.episode_number}") aired on ${ep.air_date}.`;
              const key = notificationKey(item.id, notificationTitle, notificationMsg);

              if (!notifiedKeys.has(key)) {
                if (await createNotification(notificationTitle, notificationMsg, "episode_air", item.id)) {
                  notifiedKeys.add(key);
                newNotificationsCount++;
                }
              }
            }
          }
        }

        // 2. Fetch TMDb updates for new seasons or episodes
        const details = await fetchTmdbDetails(item.tmdb_id, "tv", true);
        if (!details || !details.episodes) continue;

        const existingEps = new Set(
          item.episodes?.map((ep) => `${ep.season_number}-${ep.episode_number}`) || []
        );

        // Only append episodes after the last one already tracked. Anything earlier is a numbering
        // mismatch between sources, not a new episode, and must not be re-added as unwatched.
        const lastTracked = (item.episodes || []).reduce(
          (max, e) =>
            e.season_number > max.s || (e.season_number === max.s && e.episode_number > max.e)
              ? { s: e.season_number, e: e.episode_number }
              : max,
          { s: 0, e: 0 }
        );
        const isBackfill = (ep: { season_number: number; episode_number: number }) =>
          lastTracked.s > 0 &&
          (ep.season_number < lastTracked.s ||
            (ep.season_number === lastTracked.s && ep.episode_number <= lastTracked.e));

        let addedNewSeason = false;
        let newEpisodesCount = 0;

        for (const ep of details.episodes) {
          const key = `${ep.season_number}-${ep.episode_number}`;
          if (!existingEps.has(key)) {
            // Episodes that aired before the title was tracked are never "new"
            if (isBackfill(ep) || (ep.air_date && ep.air_date <= itemTrackedDate)) continue;
            await client.execute({
              sql: `INSERT INTO episode_watch_history (media_id, season_number, episode_number, is_watched, air_date, name, overview, still_path)
                    VALUES (?, ?, ?, 0, ?, ?, ?, ?)`,
              args: [
                item.id,
                ep.season_number,
                ep.episode_number,
                ep.air_date || null,
                ep.name || `Episode ${ep.episode_number}`,
                ep.overview || null,
                ep.still_path || null,
              ],
            });
            newEpisodesCount++;

            const hasSeasonAlready = item.episodes?.some((e) => e.season_number === ep.season_number);
            if (!hasSeasonAlready) {
              addedNewSeason = true;
            }

            // Never notify for past episodes that aired on or before the title was tracked
            if (ep.air_date && ep.air_date > itemTrackedDate && isEligibleDate(ep.air_date)) {
              const nTitle = `Episode Aired: ${item.title}`;
              // Same wording (ISO date) as the notification created for already-tracked episodes above
              const nMsg = `Season ${ep.season_number} Episode ${ep.episode_number} ("${ep.name || 'Episode ' + ep.episode_number}") aired on ${ep.air_date}.`;
              const nKey = notificationKey(item.id, nTitle, nMsg);
              if (!notifiedKeys.has(nKey)) {
                if (await createNotification(nTitle, nMsg, "episode_air", item.id)) {
                  notifiedKeys.add(nKey);
                newNotificationsCount++;
                }
              }
            }
          } else {
            const currentEp = item.episodes?.find(
              (e) => e.season_number === ep.season_number && e.episode_number === ep.episode_number
            );
            if (currentEp && ep.air_date && currentEp.air_date !== ep.air_date) {
              await client.execute({
                sql: `UPDATE episode_watch_history SET air_date = ?, name = ?, overview = ?, still_path = ? 
                      WHERE media_id = ? AND season_number = ? AND episode_number = ?`,
                args: [
                  ep.air_date || null,
                  ep.name || currentEp.name || null,
                  ep.overview || currentEp.overview || null,
                  ep.still_path || currentEp.still_path || null,
                  item.id,
                  ep.season_number,
                  ep.episode_number,
                ],
              });

              if (!currentEp.air_date && ep.air_date && ep.air_date >= today && ep.air_date > itemTrackedDate) {
                const formattedDate = formatShortDate(ep.air_date);
                if (await createNotification(
                  `Air Date Announced for ${item.title}`,
                  `Season ${ep.season_number} Episode ${ep.episode_number} ("${ep.name || 'Episode ' + ep.episode_number}") is scheduled to air on ${formattedDate}.`,
                  "episode_air",
                  item.id
                )) {
                  newNotificationsCount++;
                }
              }
            }
          }
        }

        // Only notify new season/episodes if the title wasn't just tracked today and not the initial checkup
        if (itemTrackedDate < today && lastCheckup !== null) {
          if (addedNewSeason) {
            if (await createNotification(
              `New Season for ${item.title}`,
              `A new season has been detected! Season episodes have been added to your tracker.`,
              "new_season",
              item.id
            )) {
              newNotificationsCount++;
            }
          } else if (newEpisodesCount > 0) {
            if (await createNotification(
              `New Episodes for ${item.title}`,
              `${newEpisodesCount} new episode(s) have been added to your tracker.`,
              "new_season",
              item.id
            )) {
              newNotificationsCount++;
            }
          }
        }
      } else if (item.media_type === "movie") {
        const isWatched = item.watch_state?.is_movie_watched;
        if (!isWatched) {
          const details = await fetchTmdbDetails(item.tmdb_id, "movie", true);
          if (!details) continue;

          const wasNotReleased = item.status !== "Released";
          const isNowReleased = details.status === "Released" || (details.next_release_date && details.next_release_date <= today);

          if (isNowReleased && (wasNotReleased || item.status !== details.status)) {
            await client.execute({
              sql: "UPDATE media_items SET status = ?, next_release_date = ? WHERE id = ?",
              args: [details.status, details.next_release_date, item.id],
            });

            // If the movie was tracked today and already released in the past, don't notify
            const wasReleasedInPast = details.next_release_date ? details.next_release_date <= itemTrackedDate : itemTrackedDate === today;
            const releaseDateMatches = details.next_release_date ? isEligibleDate(details.next_release_date) : wasNotReleased;

            if (releaseDateMatches && !wasReleasedInPast) {
              const relTitle = `Movie Released: ${item.title}`;
              const relMsg = `"${item.title}" is now released! It has been moved to your Up Next queue.`;
              const relKey = notificationKey(item.id, relTitle, relMsg);

              if (!notifiedKeys.has(relKey)) {
                if (await createNotification(relTitle, relMsg, "movie_release", item.id)) {
                  notifiedKeys.add(relKey);
                newNotificationsCount++;
                }
              }
            }
          } else if (details.next_release_date && item.next_release_date !== details.next_release_date) {
            await client.execute({
              sql: "UPDATE media_items SET next_release_date = ? WHERE id = ?",
              args: [details.next_release_date, item.id],
            });

            if (!item.next_release_date && details.next_release_date && details.next_release_date >= today && details.next_release_date > itemTrackedDate) {
              const formattedDate = formatShortDate(details.next_release_date);
              if (await createNotification(
                `Release Date Confirmed: ${item.title}`,
                `"${item.title}" has a confirmed release date of ${formattedDate}.`,
                "movie_release",
                item.id
              )) {
                newNotificationsCount++;
              }
            }
          }
        }
      }
    } catch (e) {
      console.error(`Error checking updates for ${item.title}:`, e);
    }
  }

  // Update checkup date in the database to today
  await setLastCheckupDate(today);

  if (newNotificationsCount > 0) {
    revalidatePath("/");
    revalidatePath("/up-next");
    revalidatePath("/radar");
    revalidatePath("/notifications");
  }

  const latestNotifications = await getNotifications();
  return { success: true, newNotificationsCount, notifications: latestNotifications };
}

export async function getNotificationsAction() {
  return await getNotifications();
}

export async function markNotificationReadAction(id: number) {
  const user = await getSessionUser();
  if (!user) {
    return { success: false, error: "AUTH_REQUIRED", message: "Please log in to manage notifications." };
  }
  await markNotificationRead(id);
  revalidatePath("/");
  return { success: true };
}

export async function markNotificationUnreadAction(id: number) {
  const user = await getSessionUser();
  if (!user) {
    return { success: false, error: "AUTH_REQUIRED", message: "Please log in to manage notifications." };
  }
  await markNotificationUnread(id);
  revalidatePath("/");
  return { success: true };
}

export async function markAllNotificationsReadAction() {
  const user = await getSessionUser();
  if (!user) {
    return { success: false, error: "AUTH_REQUIRED", message: "Please log in to manage notifications." };
  }
  await markAllNotificationsRead();
  revalidatePath("/");
  return { success: true };
}

export async function deleteNotificationAction(id: number) {
  const user = await getSessionUser();
  if (!user) {
    return { success: false, error: "AUTH_REQUIRED", message: "Please log in to manage notifications." };
  }
  await deleteNotification(id);
  revalidatePath("/");
  return { success: true };
}

export async function clearAllNotificationsAction() {
  const user = await getSessionUser();
  if (!user) {
    return { success: false, error: "AUTH_REQUIRED", message: "Please log in to manage notifications." };
  }
  await clearAllNotifications();
  revalidatePath("/");
  return { success: true };
}

export async function createTestNotificationAction(type: "movie" | "tv") {
  const client = await ensureSchemaInitialized();
  
  if (type === "movie") {
    await createNotification(
      "Movie Released: Dune: Part Two",
      `"Dune: Part Two" is now released! It has been moved to your Up Next queue.`,
      "movie_release",
      null
    );
  } else {
    await createNotification(
      "New Season for Severance",
      `Season 2 has been detected! Season episodes have been added to your tracker.`,
      "new_season",
      null
    );
  }
  
  revalidatePath("/");
  return { success: true };
}
