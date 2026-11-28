/** Pages that can sit underneath an open title. The title URL carries one as ?from=/path so a reload restores it. */
export const UNDERLYING_PATHS = ["/", "/up-next", "/tracked-series", "/completed", "/radar", "/notifications", "/admin"] as const;

/** Returns the path if it is a page we can show behind a title, else null (blocks open redirects / junk values). */
export function parseUnderlying(value: string | null | undefined): string | null {
  if (!value) return null;
  return (UNDERLYING_PATHS as readonly string[]).includes(value) ? value : null;
}
