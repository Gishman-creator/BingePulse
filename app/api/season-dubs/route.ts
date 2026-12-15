import { NextResponse } from "next/server";
import { after } from "next/server";
import { getDubInfo } from "@/lib/dub-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const tmdbId = Number(new URL(request.url).searchParams.get("tmdb"));
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) return NextResponse.json({ language: null, seasons: {}, episodes: {} }, { status: 400 });
  // Served from the database; a row older than a week is refreshed after the response has gone out
  const info = await getDubInfo(tmdbId, (refresh) => after(refresh));
  return NextResponse.json(info ?? { language: null, seasons: {}, episodes: {} }, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" },
  });
}
