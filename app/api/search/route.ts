import { NextResponse, after } from "next/server";
import { searchTmdb } from "@/lib/tmdb";
import { ensureDubInfo } from "@/lib/dub-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!query) return NextResponse.json([]);
  const results = await searchTmdb(query);
  // Look up (and store) the language and dub info of the shows found, so it is ready by the time one is opened
  const shows = results.filter((r) => r.media_type === "tv").slice(0, 8).map((r) => Number(r.id));
  after(() => ensureDubInfo(shows));
  return NextResponse.json(results);
}
