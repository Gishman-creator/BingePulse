"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Flame,
  Radar,
  Search,
  SearchX,
  Tv,
} from "lucide-react";
import { MediaWithWatchState } from "@/lib/types";
import { MediaCard } from "@/app/components/ui/media-card";
import { setUnderlyingFrom } from "@/app/components/title-panel/underlying-page";
import { useUnderlyingView } from "@/app/components/title-panel/underlying-context";
import { rememberCategory } from "./category-cache";

type IconName = "flame" | "tv" | "radar" | "check";
type Accent = "amber" | "indigo" | "emerald" | "purple";

const ICONS = { flame: Flame, tv: Tv, radar: Radar, check: CheckCircle2 };

// Full class names so Tailwind can see them
const ACCENTS: Record<Accent, { text: string; hover: string }> = {
  amber: { text: "text-amber-500", hover: "group-hover:text-amber-500" },
  indigo: { text: "text-indigo-400", hover: "group-hover:text-indigo-400" },
  emerald: { text: "text-emerald-400", hover: "group-hover:text-emerald-400" },
  purple: { text: "text-purple-400", hover: "group-hover:text-purple-400" },
};

const PAGE_SIZE = 20;
const GRID = "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5";

export interface CategorySection {
  key: string;
  /** When omitted the section has no heading and is simply paginated */
  title?: string;
  description?: string;
  items: MediaWithWatchState[];
  /** Show only this many rows (of the current column count) until "View All" is pressed */
  previewRows?: 1 | 2;
  /** Keep the heading pinned under the site header while this section scrolls */
  stickyHeading?: boolean;
  emptyMessage?: string;
}

interface CategoryViewProps {
  title: string;
  description: string;
  accent?: Accent;
  /** Label under the big count, e.g. "Ready to Binge" */
  countLabel: string;
  searchPlaceholder: string;
  /** Every item in this tab (used for the total count and the type filter) */
  totalCount: number;
  sections: CategorySection[];
  showTypeFilter?: boolean;
  emptyIcon: IconName;
  emptyTitle: string;
  emptyMessage: string;
}

type TypeFilter = "all" | "movie" | "tv";

const SCROLL_KEY_PREFIX = "bingepulse_scroll:";

// Remembers the scroll position per URL (the URL carries the view state), and puts it back after a
// refresh or when returning from a title page. Restoring retries briefly because the page may not be
// full height yet, and stops as soon as the user scrolls themselves.
function useScrollRestoration(urlKey: string) {
  const keyRef = useRef(urlKey);
  const restoringRef = useRef(false);

  const write = () => {
    try {
      sessionStorage.setItem(SCROLL_KEY_PREFIX + keyRef.current, String(Math.round(window.scrollY)));
    } catch {}
  };

  useEffect(() => {
    let saved = 0;
    try {
      saved = Number(sessionStorage.getItem(SCROLL_KEY_PREFIX + keyRef.current)) || 0;
    } catch {}

    restoringRef.current = saved > 0;
    let frame = 0;
    let attempts = 0;
    const stopRestoring = () => {
      restoringRef.current = false;
    };

    const restore = () => {
      if (!restoringRef.current) return;
      if (Math.abs(window.scrollY - saved) > 2) window.scrollTo({ top: saved, behavior: "instant" as ScrollBehavior });
      if (++attempts < 40) frame = requestAnimationFrame(restore);
      else restoringRef.current = false;
    };
    if (restoringRef.current) frame = requestAnimationFrame(restore);

    let timer: ReturnType<typeof setTimeout> | null = null;
    const onScroll = () => {
      if (restoringRef.current) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        write();
      }, 100);
    };

    window.addEventListener("wheel", stopRestoring, { passive: true });
    window.addEventListener("touchstart", stopRestoring, { passive: true });
    window.addEventListener("keydown", stopRestoring);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      // Flush a pending save so leaving for a title page keeps the latest position
      if (timer) {
        clearTimeout(timer);
        write();
      }
      window.removeEventListener("wheel", stopRestoring);
      window.removeEventListener("touchstart", stopRestoring);
      window.removeEventListener("keydown", stopRestoring);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Declared after the restore effect so the first run never overwrites the saved position
  // The view changed (e.g. View All): keep the current position under the new URL, so refreshing right away works
  useEffect(() => {
    keyRef.current = urlKey;
    if (!restoringRef.current) write();
  }, [urlKey]);
}

// Hide cards beyond the first `rows` rows for each breakpoint's column count (2 / 3 / 4 / 5)
function previewVisibility(index: number, rows: number) {
  if (index < 2 * rows) return "block";
  if (index < 3 * rows) return "hidden sm:block";
  if (index < 4 * rows) return "hidden md:block";
  if (index < 5 * rows) return "hidden lg:block";
  return "hidden";
}

// Show "View All" only at breakpoints where the preview actually hides cards
function viewAllVisibility(count: number, rows: number) {
  return [
    count > 2 * rows ? "flex" : "hidden",
    count > 3 * rows ? "sm:flex" : "sm:hidden",
    count > 4 * rows ? "md:flex" : "md:hidden",
    count > 5 * rows ? "lg:flex" : "lg:hidden",
  ].join(" ");
}

function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  const pages: (number | "gap")[] = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== "gap") {
      pages.push("gap");
    }
  }

  const btn =
    "min-w-9 h-9 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center border transition-all cursor-pointer";

  return (
    <nav className="flex items-center justify-center gap-1.5 pt-2" aria-label="Pagination">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        aria-label="Previous page"
        className={`${btn} border-border/60 bg-card/80 text-muted-foreground hover:text-foreground hover:bg-card disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      {pages.map((p, i) =>
        p === "gap" ? (
          <span key={`gap-${i}`} className="px-1 text-muted-foreground">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-current={p === page ? "page" : undefined}
            className={`${btn} ${
              p === page
                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                : "border-border/60 bg-card/80 text-muted-foreground hover:text-foreground hover:bg-card"
            }`}
          >
            {p}
          </button>
        )
      )}
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page === totalPages}
        aria-label="Next page"
        className={`${btn} border-border/60 bg-card/80 text-muted-foreground hover:text-foreground hover:bg-card disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </nav>
  );
}

export function CategoryView({
  title,
  description,
  accent = "amber",
  countLabel,
  searchPlaceholder,
  totalCount,
  sections,
  showTypeFilter = false,
  emptyIcon,
  emptyTitle,
  emptyMessage,
}: CategoryViewProps) {
  // Keep what this tab shows, so the next visit can show it instantly while fresh data loads
  useEffect(() => {
    rememberCategory({ title, description, accent, countLabel, searchPlaceholder, totalCount, sections, showTypeFilter, emptyIcon, emptyTitle, emptyMessage });
  }, [title, description, accent, countLabel, searchPlaceholder, totalCount, sections, showTypeFilter, emptyIcon, emptyTitle, emptyMessage]);

  const livePathname = usePathname();
  const liveSearchParams = useSearchParams();
  // Behind a title that was opened directly by URL, the view state comes from the title URL's ?from=
  const underlying = useUnderlyingView();
  const underTitle = livePathname.startsWith("/media/");
  // The page's own path (not the /media/... one) even while a title is open over it
  const pagePathRef = useRef(livePathname);
  if (!underTitle) pagePathRef.current = livePathname;
  const pathname = underlying?.path ?? pagePathRef.current;
  const searchParams = useMemo(
    () => (underlying ? new URLSearchParams(underlying.search) : liveSearchParams),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [underlying?.path, underlying?.search, liveSearchParams]
  );

  // View state lives in the URL (?view=…&page=…&q=…&type=…) so refresh and back navigation keep it
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>(() => {
    const t = searchParams.get("type");
    return t === "movie" || t === "tv" ? t : "all";
  });
  const [expandedKey, setExpandedKey] = useState<string | null>(() => {
    const v = searchParams.get("view");
    return v && sections.some((s) => s.key === v && s.previewRows) ? v : null;
  });
  const [page, setPage] = useState(() => Math.max(1, Number(searchParams.get("page")) || 1));
  const inputRef = useRef<HTMLInputElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const theme = ACCENTS[accent];
  const EmptyIcon = ICONS[emptyIcon];

  const normalizedQuery = query.trim().toLowerCase();
  const isFiltering = Boolean(normalizedQuery) || typeFilter !== "all";

  // Search only matches titles within this tab's own items
  const filteredSections = useMemo(
    () =>
      sections.map((section) => ({
        ...section,
        visible: section.items.filter((item) => {
          if (typeFilter !== "all" && item.media_type !== typeFilter) return false;
          if (normalizedQuery && !item.title.toLowerCase().includes(normalizedQuery)) return false;
          return true;
        }),
      })),
    [sections, typeFilter, normalizedQuery]
  );

  const allItems = sections.flatMap((s) => s.items);
  const movieCount = allItems.filter((i) => i.media_type === "movie").length;
  const tvCount = allItems.length - movieCount;
  const totalVisible = filteredSections.reduce((n, s) => n + s.visible.length, 0);

  // Back to page 1 whenever the result set changes (but not on first render, which may restore a page from the URL)
  const filtersRef = useRef({ normalizedQuery, typeFilter, expandedKey });
  useEffect(() => {
    const prev = filtersRef.current;
    if (
      prev.normalizedQuery !== normalizedQuery ||
      prev.typeFilter !== typeFilter ||
      prev.expandedKey !== expandedKey
    ) {
      setPage(1);
    }
    filtersRef.current = { normalizedQuery, typeFilter, expandedKey };
  }, [normalizedQuery, typeFilter, expandedKey]);

  // Mirror the view state into the URL without adding history entries or triggering a navigation
  useEffect(() => {
    const params = new URLSearchParams();
    if (expandedKey) params.set("view", expandedKey);
    if (page > 1) params.set("page", String(page));
    if (query.trim()) params.set("q", query.trim());
    if (typeFilter !== "all") params.set("type", typeFilter);
    const qs = params.toString();
    const url = qs ? `${pathname}?${qs}` : pathname;
    setUnderlyingFrom(url);
    if (underTitle) {
      // A title is open over this page: keep the view in the title URL (?from=) so a reload brings it back
      const next = `${livePathname}?from=${encodeURIComponent(url)}`;
      if (next !== `${window.location.pathname}${window.location.search}`) {
        window.history.replaceState(window.history.state, "", next);
      }
    } else if (url !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(window.history.state, "", url);
    }
  }, [expandedKey, page, query, typeFilter, pathname, underTitle, livePathname]);

  // Scroll positions are keyed by the page's own URL, which must not change while a title is open over it
  const viewKey = `${pathname}?${searchParams.toString()}`;
  const stableKeyRef = useRef(viewKey);
  if (!underTitle || underlying) stableKeyRef.current = viewKey;
  useScrollRestoration(stableKeyRef.current);

  const goToPage = (next: number) => {
    setPage(next);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const filterButton = (value: TypeFilter, label: string, count: number, iconEl?: React.ReactNode) => (
    <button
      key={value}
      type="button"
      onClick={() => setTypeFilter(value)}
      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
        typeFilter === value
          ? "bg-card text-foreground shadow-sm border border-border/40"
          : "text-muted-foreground hover:text-foreground border border-transparent"
      }`}
    >
      {iconEl}
      {label} ({count})
    </button>
  );

  const renderPaginated = (items: MediaWithWatchState[]) => {
    const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    const current = Math.min(page, totalPages);
    const slice = items.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
    return (
      <div className="space-y-6">
        <div className={GRID}>
          {slice.map((item) => (
            <MediaCard key={item.id} item={item} hoverTextClass={theme.hover} />
          ))}
        </div>
        <Pagination page={current} totalPages={totalPages} onChange={goToPage} />
      </div>
    );
  };

  const renderSection = (section: (typeof filteredSections)[number]) => {
    const { visible, previewRows } = section;
    const isExpanded = expandedKey === section.key;
    const hasHeading = Boolean(section.title);

    // Plain section: paginated list, optionally with a heading
    if (!previewRows) {
      return (
        <section key={section.key} className="space-y-6">
          {hasHeading && (
            <h2 className="font-heading font-extrabold text-xl">
              {section.title}{" "}
              <span className="text-sm font-semibold text-muted-foreground">({visible.length})</span>
            </h2>
          )}
          {renderPaginated(visible)}
        </section>
      );
    }

    return (
      <section key={section.key} className="space-y-6">
        <div
          className={`flex items-end justify-between gap-4 ${
            section.stickyHeading
              ? "sticky top-16 z-30 py-3 bg-background/90 backdrop-blur-xl border-b border-border/40"
              : ""
          }`}
        >
          <div className="min-w-0">
            <h2 className="font-heading font-extrabold text-xl">
              {section.title}{" "}
              <span className="text-sm font-semibold text-muted-foreground">({visible.length})</span>
            </h2>
            {section.description && (
              <p className="text-xs text-muted-foreground mt-1 leading-4">{section.description}</p>
            )}
          </div>
          {(isExpanded || visible.length > 2 * previewRows) && (
            <button
              type="button"
              onClick={() => setExpandedKey(isExpanded ? null : section.key)}
              className={`text-xs font-semibold leading-4 text-primary hover:underline items-center gap-1 flex-shrink-0 cursor-pointer ${
                isExpanded ? "flex" : viewAllVisibility(visible.length, previewRows)
              }`}
            >
              {isExpanded ? (
                <>
                  <ChevronLeft className="w-3.5 h-3.5" /> Show Less
                </>
              ) : (
                <>
                  View All <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}
        </div>

        {visible.length === 0 ? (
          <div className="p-8 text-center bg-card/40 border border-border/40 rounded-2xl text-xs text-muted-foreground">
            {isFiltering ? "No matching titles in this category." : section.emptyMessage || "Nothing here yet."}
          </div>
        ) : isExpanded ? (
          renderPaginated(visible)
        ) : (
          <div className={GRID}>
            {visible.map((item, index) => (
              <div key={item.id} className={previewVisibility(index, previewRows)}>
                <MediaCard item={item} hoverTextClass={theme.hover} />
              </div>
            ))}
          </div>
        )}
      </section>
    );
  };

  // Expanding a section ("View All") leaves the other sections where they are
  const shownSections = filteredSections;

  return (
    <div className="space-y-8">
      {/* Header: sits directly on the page, matching the Hub's search bar */}
      <header className="space-y-6 pb-6 border-b border-border/40">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl leading-tight">{title}</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 line-clamp-2">{description}</p>
          </div>

          <div className="flex-shrink-0 text-right">
            <span className="font-heading font-black text-3xl sm:text-4xl text-foreground block leading-none">
              {totalCount}
            </span>
            <span className={`text-[11px] sm:text-xs font-semibold mt-1.5 block ${theme.text}`}>{countLabel}</span>
          </div>
        </div>

        {/* Search bar: same look as the Hub's search */}
        <div className="relative w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            autoComplete="off"
            spellCheck={false}
            className="w-full pl-12 pr-16 py-3.5 text-base bg-card/80 hover:bg-card focus:bg-card border border-border/80 focus:border-primary rounded-2xl outline-none transition-all shadow-md placeholder:text-muted-foreground/70"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground hover:text-foreground px-2 py-1 rounded-lg bg-muted/40 transition-colors cursor-pointer"
            >
              ESC
            </button>
          )}
        </div>

        {(showTypeFilter || isFiltering) && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {showTypeFilter ? (
              <div className="flex items-center gap-1 bg-muted/20 p-1 rounded-2xl border border-border/40 w-fit overflow-x-auto max-w-full">
                {filterButton("all", "All", allItems.length)}
                {filterButton("movie", "Movies", movieCount, <Clapperboard className="w-3.5 h-3.5 text-amber-400" />)}
                {filterButton("tv", "TV Shows", tvCount, <Tv className="w-3.5 h-3.5 text-indigo-400" />)}
              </div>
            ) : (
              <span />
            )}
            {isFiltering && (
              <span className="text-xs font-semibold text-muted-foreground" aria-live="polite">
                Showing {totalVisible} of {allItems.length}
              </span>
            )}
          </div>
        )}
      </header>

      <div ref={topRef} className="scroll-mt-24 space-y-14">
        {totalCount === 0 ? (
          <div className="p-12 text-center bg-card/40 border border-border/40 rounded-3xl space-y-3">
            <EmptyIcon className="w-12 h-12 text-muted-foreground/40 mx-auto" />
            <h3 className="font-heading font-bold text-lg">{emptyTitle}</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">{emptyMessage}</p>
          </div>
        ) : isFiltering && totalVisible === 0 ? (
          <div className="p-12 text-center bg-card/40 border border-border/40 rounded-3xl space-y-3">
            <SearchX className="w-12 h-12 text-muted-foreground/40 mx-auto" />
            <h3 className="font-heading font-bold text-lg">No matching titles</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {normalizedQuery
                ? `Nothing in ${title} matches “${query.trim()}”.`
                : "No titles match this filter."}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setTypeFilter("all");
              }}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Clear search & filters
            </button>
          </div>
        ) : (
          shownSections.map(renderSection)
        )}
      </div>
    </div>
  );
}

/**
 * A light, static look at a tab (header and the first cards of each section), used while it slides in during a swipe.
 * It has no state and never touches the URL, so it can be shown next to a different page.
 */
export function CategoryPreview({ title, description, accent = "amber", countLabel, searchPlaceholder, totalCount, sections }: CategoryViewProps) {
  const theme = ACCENTS[accent];
  return (
    <div className="space-y-8">
      <header className="space-y-6 pb-6 border-b border-border/40">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl leading-tight">{title}</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 line-clamp-2">{description}</p>
          </div>
          <div className="flex-shrink-0 text-right">
            <span className="font-heading font-black text-3xl sm:text-4xl text-foreground block leading-none">{totalCount}</span>
            <span className={`text-[11px] sm:text-xs font-semibold mt-1.5 block ${theme.text}`}>{countLabel}</span>
          </div>
        </div>
        <div className="relative w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none" />
          <div className="w-full pl-12 pr-16 py-3.5 text-base bg-card/80 border border-border/80 rounded-2xl shadow-md text-muted-foreground/70 truncate">
            {searchPlaceholder}
          </div>
        </div>
      </header>
      <div className="space-y-14">
        {sections.map((section) => {
          const rows = section.previewRows ?? 2;
          const items = section.items.slice(0, 5 * rows);
          return (
            <section key={section.key} className="space-y-6">
              {section.title && (
                <div className="min-w-0">
                  <h2 className="font-heading font-extrabold text-xl">
                    {section.title}{" "}
                    <span className="text-sm font-semibold text-muted-foreground">({section.items.length})</span>
                  </h2>
                  {section.description && <p className="text-xs text-muted-foreground mt-1 leading-4">{section.description}</p>}
                </div>
              )}
              <div className={GRID}>
                {items.map((item, index) => (
                  <div key={item.id} className={previewVisibility(index, rows)}>
                    <MediaCard item={item} hoverTextClass={theme.hover} />
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
