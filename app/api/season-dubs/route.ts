import { NextResponse } from "next/server";
import { fetchDubInfo, fetchOriginalLanguage } from "@/lib/dubs";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const tmdbId = Number(new URL(request.url).searchParams.get("tmdb"));
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) return NextResponse.json({ language: null, seasons: {}, episodes: {} }, { status: 400 });
  const [info, language] = await Promise.all([fetchDubInfo(tmdbId), fetchOriginalLanguage(tmdbId)]);
  return NextResponse.json({ language, ...info }, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" },
  });
}
