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

export function formatNotificationMessage(message: string | null | undefined): string {
  if (!message) return "";
  return message.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (match) => {
    return formatShortDate(match);
  });
}

export function parseUtcDate(dateStr: string | null | undefined): Date {
  if (!dateStr) return new Date();
  let normalized = dateStr.trim();
  if (normalized.includes(" ") && !normalized.includes("T")) {
    normalized = normalized.replace(" ", "T");
  }
  if (!normalized.endsWith("Z") && !/[+-]\d{2}(:\d{2})?$/.test(normalized)) {
    normalized += "Z";
  }
  const d = new Date(normalized);
  return isNaN(d.getTime()) ? new Date(dateStr) : d;
}

export function formatTimeAgo(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  try {
    const date = parseUtcDate(dateStr);
    if (isNaN(date.getTime())) return dateStr;

    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / (60 * 1000));
    const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
    const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;

    const year = date.getFullYear();
    const months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];
    const month = months[date.getMonth()];
    const day = date.getDate();
    return `${day} ${month} ${year}`;
  } catch (e) {
    return dateStr;
  }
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
