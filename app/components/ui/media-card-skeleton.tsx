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
      {showHeader && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border/40">
          <div className="space-y-2">
            <div className="h-8 bg-muted/70 rounded-xl w-48 sm:w-64 animate-pulse" />
            <div className="h-4 bg-muted/40 rounded-lg w-72 sm:w-96 animate-pulse" />
          </div>
          <div className="h-9 w-36 bg-muted/50 rounded-xl animate-pulse self-start md:self-auto" />
        </div>
      )}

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
    </div>
  );
}
