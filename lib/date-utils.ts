import { MediaWithWatchState } from "./types";

export function formatShortDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];
  const monthName = months[monthIdx] || parts[1];
  return `${day} ${monthName} ${year}`;
}

export function getReleaseYear(item: MediaWithWatchState): string {
  if (item.media_type === "movie") {
    if (item.next_release_date) {
      const year = item.next_release_date.split("-")[0];
      if (year && year.length === 4) return year;
    }
  } else {
    if (item.episodes && item.episodes.length > 0) {
      const airDates = item.episodes
        .map((ep) => ep.air_date)
        .filter((d): d is string => Boolean(d))
        .sort();
      if (airDates.length > 0) {
        const year = airDates[0].split("-")[0];
        if (year && year.length === 4) return year;
      }
    }
  }
  return "";
}

export function slugify(text: string | null | undefined): string {
  if (!text) return "media";
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .trim()
    .replace(/^-+|-+$/g, "");
}

export function getMediaLink(item: { id: number; title?: string; name?: string; media_type?: string }): string {
  const type = item.media_type || "tv";
  const text = item.title || item.name || "media";
  return `/media/${type}-${slugify(text)}-${item.id}`;
}
