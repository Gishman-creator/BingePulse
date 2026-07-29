import { MediaCardSkeleton } from "@/app/components/ui/media-card-skeleton";

export default function HomeHubLoading() {
  return (
    <div className="space-y-10 animate-in fade-in duration-300">
      {/* Centered Hero Search Bar Skeleton */}
      <div className="py-6 flex flex-col items-center justify-center space-y-4 max-w-3xl mx-auto w-full">
        <div className="w-full h-12 bg-card/80 border border-border/40 rounded-2xl animate-pulse shadow-sm" />
      </div>

      {/* 4 Metrics & Navigation Hub Grid Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="p-6 rounded-2xl bg-card/80 border border-border/40 space-y-6 shadow-sm animate-pulse"
          >
            <div className="flex items-center justify-between">
              <div className="w-12 h-12 rounded-xl bg-muted/60" />
              <div className="w-4 h-4 rounded bg-muted/40" />
            </div>
            <div className="space-y-2 pt-2">
              <div className="h-8 bg-muted/70 rounded-lg w-16" />
              <div className="h-4 bg-muted/60 rounded-md w-32" />
              <div className="h-3 bg-muted/40 rounded-md w-44" />
            </div>
          </div>
        ))}
      </div>

      {/* Up Next Spotlight Section Skeleton */}
      <div className="space-y-6 pt-2">
        <div className="space-y-2">
          <div className="h-7 bg-muted/70 rounded-xl w-48 animate-pulse" />
          <div className="h-4 bg-muted/40 rounded-lg w-72 animate-pulse" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <MediaCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
