import { NextResponse } from "next/server";
import { getNotifications } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const notifications = await getNotifications();
  return NextResponse.json(notifications);
}
