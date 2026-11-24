/** Placeholder that mirrors the layout of the title page while it loads */
export function TitleSkeleton() {
  const pad = "px-4 sm:px-6 lg:px-4";
  return (
    <div className="animate-pulse pb-12">
      {/* Hero */}
      <div className="relative">
        <div className="absolute inset-x-0 top-0 h-[26rem] bg-muted/15 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-background/10 via-background/55 to-background" />
        </div>
        <div className={`${pad} pt-4 relative flex items-center justify-between gap-3`}>
          <div className="h-9 w-20 rounded-full bg-muted/40" />
          <div className="flex items-center gap-2">
            <div className="h-9 w-24 rounded-full bg-muted/40" />
            <div className="h-9 w-24 rounded-full bg-muted/40" />
          </div>
        </div>
        <div className={`${pad} relative mt-14 sm:mt-20 flex flex-col sm:flex-row gap-6 sm:items-end`}>
          <div className="w-36 sm:w-52 aspect-[2/3] rounded-2xl bg-muted/40 flex-shrink-0 ring-1 ring-white/10" />
          <div className="flex-1 min-w-0 space-y-4">
            <div className="flex items-center gap-2">
              <div className="h-3 w-10 rounded bg-muted/30" />
              <div className="h-3 w-16 rounded bg-muted/30" />
              <div className="h-4 w-10 rounded-md bg-muted/30" />
            </div>
            <div className="h-10 sm:h-12 w-4/5 max-w-lg rounded-xl bg-muted/40" />
            <div className="flex gap-2">
              <div className="h-6 w-20 rounded-full bg-muted/30" />
              <div className="h-6 w-28 rounded-full bg-muted/30" />
              <div className="h-6 w-20 rounded-full bg-muted/30" />
            </div>
            <div className="flex gap-2">
              <div className="h-8 w-20 rounded-lg bg-muted/30" />
              <div className="h-8 w-20 rounded-lg bg-muted/30" />
              <div className="h-8 w-20 rounded-lg bg-muted/30" />
            </div>
          </div>
        </div>
      </div>

      <div className={`${pad} mt-8 space-y-6`}>
        {/* Synopsis (no card) */}
        <div className="space-y-2">
          <div className="h-3 w-20 rounded bg-muted/40" />
          <div className="h-3.5 w-full rounded bg-muted/30" />
          <div className="h-3.5 w-11/12 rounded bg-muted/30" />
          <div className="h-3.5 w-2/3 rounded bg-muted/20" />
        </div>

        {/* Your progress (no card) */}
        <div className="space-y-3">
          <div className="flex items-end justify-between">
            <div className="space-y-2">
              <div className="h-3 w-24 rounded bg-muted/40" />
              <div className="h-7 w-32 rounded-lg bg-muted/40" />
            </div>
            <div className="h-8 w-14 rounded-lg bg-muted/40" />
          </div>
          <div className="h-2.5 w-full rounded-full bg-muted/25" />
        </div>

        {/* Episodes */}
        <div className="space-y-4 pt-10 sm:pt-14">
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-2">
              <div className="h-6 w-28 rounded-lg bg-muted/40" />
              <div className="h-3 w-44 rounded bg-muted/25" />
            </div>
            <div className="h-9 w-44 rounded-full bg-muted/40" />
          </div>

          <div className="flex gap-2 py-2.5 border-b border-border/40">
            <div className="h-9 w-28 rounded-full bg-muted/50" />
            <div className="h-9 w-28 rounded-full bg-muted/30" />
          </div>

          {/* Season info (no card) */}
          <div className="space-y-5 pt-3 pb-6 sm:pb-8">
            <div className="space-y-2">
              <div className="h-3 w-32 rounded bg-muted/40" />
              <div className="h-8 w-3/4 max-w-md rounded-xl bg-muted/40" />
            </div>
            <div className="flex items-center gap-4">
              <div className="h-10 w-28 rounded-lg bg-muted/40" />
              <div className="space-y-1.5 flex-1 max-w-[14rem]">
                <div className="h-1.5 w-full rounded-full bg-muted/30" />
                <div className="h-3 w-24 rounded bg-muted/25" />
              </div>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <div className="h-3.5 w-24 rounded bg-muted/30" />
              <div className="h-3.5 w-20 rounded bg-muted/30" />
              <div className="h-3.5 w-32 rounded bg-muted/30" />
              <div className="h-3.5 w-36 rounded bg-muted/30" />
            </div>
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,22rem),1fr))] gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex overflow-hidden rounded-2xl border border-border/40 bg-card/40 h-[7.75rem]">
                <div className="w-28 sm:w-36 bg-muted/30 flex-shrink-0" />
                <div className="flex-1 p-3.5 sm:p-4 space-y-2">
                  <div className="h-4 w-3/5 rounded bg-muted/40" />
                  <div className="h-3 w-full rounded bg-muted/30" />
                  <div className="h-3 w-1/3 rounded bg-muted/20" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
