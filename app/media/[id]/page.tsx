import type { Metadata } from "next";
import { getAllMediaWithState } from "@/lib/db";
import { UnderlyingPage } from "@/app/media/[id]/underlying-page";
import { underlyingPath, underlyingSearch } from "@/app/components/title-panel/underlying-page";
import { fetchTmdbDetails } from "@/lib/tmdb";
import { MediaType } from "@/lib/types";
import { slugify } from "@/lib/date-utils";

export const revalidate = 0;

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id: slug } = await params;
  const parts = slug.split("-");

  if (parts.length < 3) return {};

  const mediaType: MediaType = parts[0] === "movie" ? "movie" : "tv";
  const mediaId = Number(parts[parts.length - 1]);
  const urlSlugTitle = parts.slice(1, parts.length - 1).join("-");

  if (isNaN(mediaId) || !urlSlugTitle) return {};

  const allMedia = await getAllMediaWithState();
  let item = allMedia.find((m) => m.id === mediaId);
  if (!item) {
    item = allMedia.find((m) => m.tmdb_id === mediaId && m.media_type === mediaType);
  }

  if (!item) {
    try {
      const details = await fetchTmdbDetails(mediaId, mediaType);
      if (details && details.title) {
        if (urlSlugTitle !== slugify(details.title)) return {};
        return {
          title: `${details.title} | BingePulse`,
        };
      }
    } catch (e) {
      console.error("Error fetching dynamic details for metadata:", e);
    }
  } else {
    if (urlSlugTitle !== slugify(item.title)) return {};
    return {
      title: `${item.title} | BingePulse`,
    };
  }

  return {
    title: "Title Details | BingePulse",
  };
}

// A /media/<slug> URL opened directly (reload, shared link) shows the page it was opened from (?from=) underneath, the hub by default; the title itself is
// rendered into the panel / bottom sheet by the @modal slot, so it looks the same as when opened from the app.
export default async function MediaDetailPage({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const { from } = await searchParams;
  const value = Array.isArray(from) ? from[0] : from;
  return <UnderlyingPage path={underlyingPath(value)} search={underlyingSearch(value)} />;
}
