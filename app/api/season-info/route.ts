import { NextResponse } from "next/server";
import { fetchTmdbSeasonInfo } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const tmdbId = Number(params.get("tmdb"));
  const season = Number(params.get("season"));
  if (!Number.isInteger(tmdbId) || tmdbId <= 0 || !Number.isInteger(season) || season < 0) {
    return NextResponse.json(null, { status: 400 });
  }
  return NextResponse.json(await fetchTmdbSeasonInfo(tmdbId, season));
}
