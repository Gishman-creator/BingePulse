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

function PageHeaderSkeleton() {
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

function SectionSkeleton({ rows }: { rows: number }) {
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 animate-pulse">
        <div className="space-y-2">
          <div className="h-6 w-44 bg-muted/70 rounded-lg" />
          <div className="h-3 w-56 bg-muted/40 rounded" />
        </div>
        <div className="h-3 w-16 bg-muted/40 rounded" />
      </div>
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
    <div className="space-y-8 animate-in fade-in duration-300">
      <PageHeaderSkeleton />
      <div className="space-y-14">
        <SectionSkeleton rows={1} />
        <SectionSkeleton rows={2} />
      </div>
    </div>
  );
}

export function MediaGridSkeleton({
  showHeader = true,
  count,
  className = "",
}: {
  showHeader?: boolean;
  count?: number;
  className?: string;
}) {
  return (
    <div className={`space-y-8 animate-in fade-in duration-300 ${className}`}>
      {/* Page Header Skeleton */}
      {showHeader && <PageHeaderSkeleton />}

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
