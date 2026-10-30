export default function MediaDetailLoading() {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="space-y-8">
        {/* Hero: backdrop + poster/info, mirrors MediaDetailView */}
        <div className="relative rounded-3xl overflow-hidden bg-card border border-border/60 shadow-md animate-pulse">
          <div className="relative h-64 sm:h-80 w-full bg-muted/50">
            <div className="absolute inset-0 bg-gradient-to-t from-card via-card/30 to-transparent" />
            {/* Back button */}
            <div className="absolute top-4 left-4 h-9 w-9 sm:w-20 rounded-xl bg-muted/70" />
            {/* Action buttons */}
            <div className="absolute top-4 right-4 flex items-center gap-2.5">
              <div className="h-9 w-24 sm:w-32 rounded-xl bg-muted/70" />
              <div className="h-9 w-9 sm:w-32 rounded-xl bg-muted/70" />
            </div>
          </div>

          <div className="relative z-10 p-6 sm:p-8 mt-4 sm:-mt-6 flex flex-col sm:flex-row gap-6 sm:items-end">
            <div className="w-36 sm:w-48 aspect-[2/3] rounded-2xl bg-muted/70 border-2 border-border/80 flex-shrink-0 shadow-2xl" />
            <div className="space-y-3 flex-1 min-w-0">
              <div className="h-7 sm:h-10 bg-muted/80 rounded-xl w-3/4 max-w-md" />
              <div className="flex items-center gap-3 flex-wrap">
                <div className="h-4 w-10 bg-muted/60 rounded-md" />
                <div className="h-4 w-16 bg-muted/60 rounded-md" />
                <div className="h-4 w-32 bg-muted/60 rounded-md" />
              </div>
              <div className="flex items-center gap-4 sm:gap-5 flex-wrap">
                <div className="h-4 w-16 bg-muted/50 rounded-md" />
                <div className="h-4 w-14 bg-muted/50 rounded-md" />
                <div className="h-4 w-14 bg-muted/50 rounded-md" />
              </div>
              <div className="space-y-2 pt-1 max-w-2xl">
                <div className="h-3 bg-muted/50 rounded-md w-full" />
                <div className="h-3 bg-muted/50 rounded-md w-11/12" />
                <div className="h-3 bg-muted/40 rounded-md w-2/3" />
              </div>
            </div>
          </div>
        </div>

        {/* Season & episode schedule, mirrors the tracker card */}
        <div className="bg-card border border-border/60 rounded-3xl p-6 sm:p-8 space-y-6 shadow-md animate-pulse">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
            <div className="space-y-2">
              <div className="h-6 w-56 max-w-full bg-muted/70 rounded-lg" />
              <div className="h-3 w-52 max-w-full bg-muted/40 rounded-md" />
            </div>
            <div className="w-full sm:w-64 space-y-1.5">
              <div className="flex justify-between">
                <div className="h-3 w-24 bg-muted/50 rounded-md" />
                <div className="h-3 w-8 bg-muted/50 rounded-md" />
              </div>
              <div className="w-full h-2 rounded-full bg-muted/60" />
            </div>
          </div>

          {/* Season tabs */}
          <div className="flex items-center gap-2 overflow-hidden pb-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-9 w-24 rounded-xl bg-muted/60 flex-shrink-0" />
            ))}
          </div>

          {/* Season header row */}
          <div className="flex items-center justify-between">
            <div className="h-4 w-40 bg-muted/60 rounded-md" />
            <div className="h-4 w-8 sm:w-36 bg-muted/50 rounded-md" />
          </div>

          {/* Episode cards: 1 column on mobile, 2 from md */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className={`flex items-stretch overflow-hidden rounded-2xl border border-border/40 bg-card/90 ${
                  i >= 4 ? "hidden sm:flex" : ""
                }`}
              >
                <div className="w-28 sm:w-36 md:w-44 flex-shrink-0 bg-muted/60" />
                <div className="flex-1 min-w-0 p-3.5 sm:p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="h-4 bg-muted/70 rounded-md w-3/5" />
                    <div className="h-4 w-4 lg:w-24 bg-muted/50 rounded-md flex-shrink-0" />
                  </div>
                  <div className="h-3 bg-muted/50 rounded-md w-full" />
                  <div className="h-3 bg-muted/40 rounded-md w-4/5 hidden sm:block" />
                  <div className="h-3 bg-muted/40 rounded-md w-24" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
