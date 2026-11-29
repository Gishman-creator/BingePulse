import { NotificationSkeleton } from "@/app/components/notification-row";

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
          <NotificationSkeleton key={i} index={i} />
        ))}
      </div>
    </div>
  );
}
