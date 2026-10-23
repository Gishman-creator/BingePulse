export default function NotificationsLoading() {
  return (
    <div className="space-y-6 animate-in fade-in duration-300" aria-busy="true" aria-label="Loading notifications">
      <div className="space-y-4 pb-4 border-b border-border/40 animate-pulse">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="h-7 w-48 rounded-xl bg-muted/70" />
            <div className="h-3 w-32 rounded bg-muted/40" />
          </div>
          <div className="h-9 w-9 rounded-xl bg-muted/50" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-32 rounded-xl bg-muted/50" />
          <div className="h-9 w-32 rounded-xl bg-muted/40" />
          <div className="h-9 w-28 rounded-xl bg-muted/40" />
        </div>
      </div>

      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex items-stretch gap-3.5 sm:gap-4 rounded-2xl border border-border/30 bg-muted/10 overflow-hidden min-h-[82px] animate-pulse"
          >
            <div className="w-16 sm:w-20 flex-shrink-0 bg-muted/60" />
            <div className="flex-1 py-3 pr-3.5 flex flex-col justify-between gap-2">
              <div className="h-3.5 w-2/5 rounded bg-muted/60" />
              <div className="h-3 w-4/5 rounded bg-muted/50" />
              <div className="h-2.5 w-16 rounded bg-muted/40" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
