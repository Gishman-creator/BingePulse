export function MediaCardSkeleton() {
  return (
    <div className="relative bg-card/60 border border-border/60 rounded-3xl overflow-hidden shadow-sm animate-pulse space-y-3 p-3">
      {/* Aspect Poster Skeleton */}
      <div className="w-full aspect-[2/3] bg-muted/60 rounded-2xl" />
      {/* Title & Badge Lines Skeleton */}
      <div className="space-y-2 px-1 pb-1">
        <div className="h-4 bg-muted/70 rounded-md w-3/4" />
        <div className="flex items-center justify-between pt-1">
          <div className="h-3 bg-muted/50 rounded-md w-1/3" />
          <div className="h-3 bg-muted/50 rounded-md w-1/4" />
        </div>
      </div>
    </div>
  );
}

export function MediaGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="space-y-6">
      {/* Section Header Skeleton */}
      <div className="space-y-2">
        <div className="h-7 bg-muted/70 rounded-xl w-48 animate-pulse" />
        <div className="h-4 bg-muted/40 rounded-lg w-72 animate-pulse" />
      </div>

      {/* Grid Skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
        {Array.from({ length: count }).map((_, i) => (
          <MediaCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
