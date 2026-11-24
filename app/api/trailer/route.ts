import { NextResponse } from "next/server";
import { fetchTmdbTrailer } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const tmdbId = Number(params.get("tmdb"));
  const type = params.get("type") === "movie" ? "movie" : "tv";
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) return NextResponse.json(null, { status: 400 });
  return NextResponse.json(await fetchTmdbTrailer(tmdbId, type));
}
