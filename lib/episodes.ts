interface EpisodeLike {
  air_date?: string | null;
  name?: string | null;
  overview?: string | null;
}

/** Episodes announced this far after the last aired one, with nothing but a generic name, are season placeholders */
const PLACEHOLDER_GAP_DAYS = 90;
const GENERIC_NAME = /^(episode|ep\.?)\s*\d+$/i;

const dayNumber = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);

/**
 * Removes "announced season" placeholders. TMDb and TVMaze often list the first episode of an upcoming season long before
 * anything is known about it: a generic name ("Episode 51"), no synopsis, and a date months after the last episode that
 * has aired. Showing it adds a phantom season with one episode (TVMaze files it as "Season 3 Episode 1") or one extra
 * episode at the end of the last season. Once such an episode gets a real title or synopsis, or its date comes within
 * three months of the latest aired episode (or has passed), it is shown like any other.
 */
export function withoutAnnouncedPlaceholders<T extends EpisodeLike>(episodes: T[], today: string): T[] {
  let lastAired = "";
  for (const ep of episodes) {
    if (ep.air_date && ep.air_date <= today && ep.air_date > lastAired) lastAired = ep.air_date;
  }
  if (!lastAired) return episodes; // nothing has aired yet: the whole show is "announced", keep it
  const lastAiredDay = dayNumber(lastAired);
  return episodes.filter((ep) => {
    if (!ep.air_date || ep.air_date <= today) return true;
    const generic = !ep.name || GENERIC_NAME.test(ep.name.trim());
    const empty = !ep.overview || !ep.overview.trim();
    const farAway = dayNumber(ep.air_date) - lastAiredDay >= PLACEHOLDER_GAP_DAYS;
    return !(generic && empty && farAway);
  });
}
