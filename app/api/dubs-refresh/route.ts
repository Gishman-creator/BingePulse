import { NextResponse } from "next/server";
import { refreshStaleDubInfo } from "@/lib/dub-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Weekly job (see vercel.json): refreshes the stored language / dub info of every show older than a week */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ refreshed: await refreshStaleDubInfo() });
}
