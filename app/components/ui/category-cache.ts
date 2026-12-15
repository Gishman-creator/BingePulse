import { createContext, type ComponentProps } from "react";
import type { CategoryView } from "./category-view";

export type CategoryProps = ComponentProps<typeof CategoryView>;

/** True inside the tab shown while swiping: it gets a light, static view instead of the full interactive one */
export const PreviewContext = createContext(false);

/** How long a tab's last contents may be shown while the fresh ones load */
const MAX_AGE_MS = 5 * 60 * 1000;

const cache = new Map<string, { at: number; props: CategoryProps }>();

/** Remember what a tab (Up Next, Completed…) last showed, keyed by its title */
export function rememberCategory(props: CategoryProps) {
  cache.set(props.title, { at: Date.now(), props });
}

/** What the tab last showed, if that was recent enough */
export function recallCategory(title: string): CategoryProps | null {
  const hit = cache.get(title);
  if (!hit) return null;
  if (Date.now() - hit.at > MAX_AGE_MS) {
    cache.delete(title);
    return null;
  }
  return hit.props;
}
