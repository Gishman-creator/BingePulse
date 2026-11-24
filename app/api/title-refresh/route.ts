import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { fetchTmdbDetails } from "@/lib/tmdb";
import type { MediaType } from "@/lib/types";

export const dynamic = "force-dynamic";

const FIELDS = [
  "imdb_rating",
  "tomatoes_rating",
  "popcorn_rating",
  "tmdb_rating",
  "anime_rating",
  "metacritic_rating",
  "certification",
  "age_rating",
] as const;

type Field = (typeof FIELDS)[number];

/**
 * Background refresh for a tracked title. The title page shows what is already in the database right away,
 * then calls this to fetch fresh ratings. Anything that changed is saved and returned so the page can update.
 */
export async function GET(request: Request) {
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json(null, { status: 400 });

  const db = getDb();
  const res = await db.execute({
    sql: `SELECT tmdb_id, media_type, ${FIELDS.join(", ")} FROM media_items WHERE id = ?`,
    args: [id],
  });
  const row = res.rows[0];
  if (!row) return NextResponse.json(null, { status: 404 });

  const details = await fetchTmdbDetails(Number(row.tmdb_id), row.media_type as MediaType, false, true);
  if (!details) return NextResponse.json({ changed: false });

  // Only take values that came back non-empty, so a failed provider never wipes what we already have
  const fresh: Partial<Record<Field, string | number | null>> = {};
  for (const f of FIELDS) {
    const value = (details as unknown as Record<string, string | number | null | undefined>)[f];
    if (value !== undefined && value !== null && value !== "") fresh[f] = value;
  }

  const changedFields = FIELDS.filter(
    (f) => f in fresh && String(fresh[f]) !== String(row[f] ?? "")
  );
  if (changedFields.length === 0) return NextResponse.json({ changed: false });

  try {
    await db.execute({
      sql: `UPDATE media_items SET ${changedFields.map((f) => `${f} = ?`).join(", ")} WHERE id = ?`,
      args: [...changedFields.map((f) => fresh[f] ?? null), id],
    });
  } catch {
    // Saving is best effort; the page can still show the fresh values
  }

  const values: Partial<Record<Field, string | number | null>> = {};
  for (const f of changedFields) values[f] = fresh[f] ?? null;
  return NextResponse.json({ changed: true, values });
}
