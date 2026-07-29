export default function MediaDetailLoading() {
  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Hero Banner Skeleton */}
      <div className="relative w-full h-[320px] sm:h-[420px] bg-card/60 border border-border/60 rounded-3xl overflow-hidden animate-pulse p-6 sm:p-10 flex flex-col justify-end">
        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-6">
          <div className="w-28 sm:w-40 aspect-[2/3] bg-muted/70 rounded-2xl flex-shrink-0" />
          <div className="space-y-3 w-full max-w-lg">
            <div className="h-8 bg-muted/80 rounded-xl w-3/4" />
            <div className="h-4 bg-muted/50 rounded-lg w-1/2" />
            <div className="h-10 bg-muted/60 rounded-2xl w-36 mt-2" />
          </div>
        </div>
      </div>

      {/* Season Episodes Skeleton */}
      <div className="space-y-4 pt-4 animate-pulse">
        <div className="h-6 bg-muted/70 rounded-xl w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-20 bg-card/60 border border-border/60 rounded-2xl p-4 flex items-center justify-between">
              <div className="space-y-2 w-2/3">
                <div className="h-4 bg-muted/70 rounded-md w-3/4" />
                <div className="h-3 bg-muted/40 rounded-md w-1/2" />
              </div>
              <div className="h-8 w-8 bg-muted/60 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
