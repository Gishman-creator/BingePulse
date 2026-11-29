/** Pages that can sit underneath an open title. The title URL carries one as ?from=/path?view=…&page=… so a reload restores it. */
export const UNDERLYING_PATHS = ["/", "/up-next", "/tracked-series", "/completed", "/radar", "/notifications", "/admin"] as const;

// The view state the list pages keep in their own URL
const VIEW_KEYS = ["view", "page", "q", "type"] as const;

/**
 * Validates a `from` value ("/up-next" or "/up-next?view=remaining&page=2") and returns it rebuilt from known
 * parts only, or null (blocks open redirects / junk values).
 */
export function parseUnderlying(value: string | null | undefined): string | null {
  if (!value) return null;
  const [path, search = ""] = value.split("?", 2);
  if (!(UNDERLYING_PATHS as readonly string[]).includes(path)) return null;
  const incoming = new URLSearchParams(search);
  const clean = new URLSearchParams();
  for (const key of VIEW_KEYS) {
    const v = incoming.get(key);
    if (v) clean.set(key, v.slice(0, 200));
  }
  const qs = clean.toString();
  return qs ? `${path}?${qs}` : path;
}

export function underlyingPath(from: string | null | undefined): string | null {
  const parsed = parseUnderlying(from);
  return parsed ? parsed.split("?")[0] : null;
}

export function underlyingSearch(from: string | null | undefined): string {
  const parsed = parseUnderlying(from);
  return parsed?.includes("?") ? parsed.split("?")[1] : "";
}

// The page (with its view state) currently behind / last behind a title, kept up to date by the shell and the list views
let currentUnderlying: string | null = null;
export function setUnderlyingFrom(value: string | null) {
  currentUnderlying = value;
}
export function getUnderlyingFrom() {
  return currentUnderlying;
}
