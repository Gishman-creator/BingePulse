import { Search } from "lucide-react";

/** The parts of a tab's header that never change: they are shown for real while the rest of the page loads */
export interface PageInfo {
  title: string;
  description: string;
  /** Label under the big count, e.g. "Ready to Binge" */
  countLabel: string;
  /** Full class name of the accent colour of the count label, e.g. "text-amber-500" */
  countClass: string;
  searchPlaceholder: string;
}

export function MediaCardSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`space-y-2.5 animate-pulse ${className}`}>
      {/* Aspect Poster Skeleton */}
      <div className="w-full aspect-[2/3] bg-muted/60 rounded-2xl" />
      {/* Title & Badge Lines Skeleton */}
      <div className="space-y-1.5 px-0.5">
        <div className="h-4 bg-muted/70 rounded-md w-3/4" />
        <div className="h-3 bg-muted/40 rounded-md w-1/4" />
      </div>
    </div>
  );
}

const GRID = "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5";

function PageHeaderSkeleton({ info }: { info?: PageInfo }) {
  if (info) {
    return (
      <div className="space-y-6 pb-6 border-b border-border/40">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl leading-tight">{info.title}</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 line-clamp-2">{info.description}</p>
          </div>
          <div className="flex-shrink-0 text-right">
            <div className="h-9 sm:h-10 w-12 ml-auto bg-muted/60 rounded-xl animate-pulse" />
            <span className={`text-[11px] sm:text-xs font-semibold mt-1.5 block ${info.countClass}`}>{info.countLabel}</span>
          </div>
        </div>
        {/* Same search bar as the loaded page, already usable-looking */}
        <div className="relative w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none" />
          <div className="w-full pl-12 pr-16 py-3.5 text-base bg-card/80 border border-border/80 rounded-2xl shadow-md text-muted-foreground/70 truncate">
            {info.searchPlaceholder}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-6 pb-6 border-b border-border/40">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2 flex-1">
          <div className="h-8 bg-muted/70 rounded-xl w-48 sm:w-64 animate-pulse" />
          <div className="h-3.5 bg-muted/40 rounded-lg w-56 sm:w-96 max-w-full animate-pulse" />
        </div>
        <div className="h-10 w-16 bg-muted/50 rounded-xl animate-pulse flex-shrink-0" />
      </div>
      <div className="h-[54px] bg-muted/40 rounded-2xl animate-pulse" />
    </div>
  );
}

function PaginationSkeleton() {
  return (
    <div className="flex items-center justify-center gap-1.5 pt-2 animate-pulse">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="w-9 h-9 rounded-xl bg-muted/40" />
      ))}
    </div>
  );
}

// Same breakpoint visibility as the real preview rows (2 / 3 / 4 / 5 columns)
function previewVisibility(index: number, rows: number) {
  if (index < 2 * rows) return "block";
  if (index < 3 * rows) return "hidden sm:block";
  if (index < 4 * rows) return "hidden md:block";
  if (index < 5 * rows) return "hidden lg:block";
  return "hidden";
}

function SectionSkeleton({ rows, title, description }: { rows: number; title?: string; description?: string }) {
  return (
    <div className="space-y-6">
      {title ? (
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-heading font-extrabold text-xl">
              {title} <span className="inline-block align-middle h-4 w-8 bg-muted/60 rounded animate-pulse" />
            </h2>
            {description && <p className="text-xs text-muted-foreground mt-1 leading-4">{description}</p>}
          </div>
        </div>
      ) : (
      <div className="flex items-end justify-between gap-4 animate-pulse">
        <div className="space-y-2">
          <div className="h-6 w-44 bg-muted/70 rounded-lg" />
          <div className="h-3 w-56 bg-muted/40 rounded" />
        </div>
        <div className="h-3 w-16 bg-muted/40 rounded" />
      </div>
      )}
      <div className={GRID}>
        {Array.from({ length: 5 * rows }).map((_, i) => (
          <div key={i} className={previewVisibility(i, rows)}>
            <MediaCardSkeleton />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Up Next: one "Currently Watching" row, then a two-row "Up Next" section */
export function UpNextSkeleton() {
  return (
    <div className="space-y-8">
      <PageHeaderSkeleton
        info={{
          title: "Up Next Queue",
          description: "Released movies and freshly aired show episodes ready to watch",
          countLabel: "Ready to Binge",
          countClass: "text-amber-500",
          searchPlaceholder: "Search your Up Next queue…",
        }}
      />
      <div className="space-y-14">
        <SectionSkeleton rows={1} title="Currently Watching" description="Shows you've started, latest watched first" />
        <SectionSkeleton rows={2} title="Up Next" description="Everything else that's ready to watch" />
      </div>
    </div>
  );
}

export function MediaGridSkeleton({
  showHeader = true,
  info,
  count,
  className = "",
}: {
  showHeader?: boolean;
  info?: PageInfo;
  count?: number;
  className?: string;
}) {
  return (
    <div className={`space-y-8 ${className}`}>
      {/* Page Header Skeleton */}
      {showHeader && <PageHeaderSkeleton info={info} />}

      {/* Grid Skeleton: Clean complete rows according to columns */}
      {/* 10 on lg (2 full rows of 5), 8 on md (2 full rows of 4), 6 on sm (2 full rows of 3), 6 on mobile (3 full rows of 2) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
        {count !== undefined
          ? Array.from({ length: count }).map((_, i) => (
              <div key={i} className="block">
                <MediaCardSkeleton />
              </div>
            ))
          : Array.from({ length: 10 }).map((_, i) => {
              let visibilityClass = "block";
              if (i === 6 || i === 7) {
                visibilityClass = "hidden md:block";
              } else if (i >= 8) {
                visibilityClass = "hidden lg:block";
              }

              return (
                <div key={i} className={visibilityClass}>
                  <MediaCardSkeleton />
                </div>
              );
            })}
      </div>
      <PaginationSkeleton />
    </div>
  );
}
