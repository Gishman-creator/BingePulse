import { NextResponse } from "next/server";
import { checkForUpdatesAction } from "@/app/actions/media-actions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  let force = false;
  try {
    const body = await request.json();
    force = Boolean(body?.force);
  } catch {}
  const result = await checkForUpdatesAction(force);
  return NextResponse.json(result);
}
