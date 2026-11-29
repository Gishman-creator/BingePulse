"use client";

import { useCallback, useRef, useState } from "react";
import {
  Loader2,
  Bell,
  Calendar,
  CheckCheck,
  Clapperboard,
  ExternalLink,
  EyeOff,
  Sparkles,
  Trash2,
  Tv,
} from "lucide-react";
import { NotificationItem } from "@/lib/types";
import { formatNotificationMessage, formatTimeAgo } from "@/lib/date-utils";

const TYPE_META: Record<string, { label: string; icon: typeof Bell }> = {
  new_season: { label: "New season", icon: Tv },
  episode_air: { label: "New episode", icon: Calendar },
  movie_release: { label: "Release", icon: Sparkles },
  general: { label: "Update", icon: Bell },
};

/**
 * Tracks which notification actions are in flight. `run(key, fn)` ignores a repeat of the same action while it is
 * still running; `has(key)` drives spinners / disabled states. Keys: `row-<id>`, `read-all`, `clear-all`.
 */
export function usePending() {
  const [keys, setKeys] = useState<ReadonlySet<string>>(new Set());
  const live = useRef(new Set<string>());
  const run = useCallback(async <T,>(key: string, fn: () => Promise<T>): Promise<T | undefined> => {
    if (live.current.has(key)) return undefined;
    live.current.add(key);
    setKeys(new Set(live.current));
    try {
      return await fn();
    } finally {
      live.current.delete(key);
      setKeys(new Set(live.current));
    }
  }, []);
  const has = useCallback((key: string) => keys.has(key), [keys]);
  return { run, has };
}

interface NotificationRowProps {
  notification: NotificationItem;
  /** An action on this notification is running: show a spinner and ignore taps */
  busy?: boolean;
  /** Tighter layout for the bell dropdown */
  compact?: boolean;
  onClick: (e: React.MouseEvent) => void;
  onContextMenu: (e: React.MouseEvent) => void;
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchMove: (e: React.TouchEvent) => void;
  onTouchEnd: () => void;
}

export function NotificationRow({
  notification: n,
  compact = false,
  busy = false,
  onClick,
  onContextMenu,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
}: NotificationRowProps) {
  const meta = TYPE_META[n.type] ?? TYPE_META.general;
  const TypeIcon = meta.icon;
  const FallbackIcon = n.media_type === "movie" ? Clapperboard : n.media_type === "tv" ? Tv : meta.icon;
  const unread = !n.is_read;

  return (
    <div
      onClick={busy ? undefined : onClick}
      onContextMenu={onContextMenu}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      aria-busy={busy || undefined}
      className={`group relative flex items-stretch select-none overflow-hidden transition-colors ${busy ? "cursor-progress" : "cursor-pointer"} ${
        compact
          ? `gap-3 min-h-[76px] hover:bg-background/70`
          : "gap-4 min-h-[92px] rounded-2xl border bg-card/60 border-border/60 hover:bg-card hover:border-border hover:shadow-sm"
      }`}
    >
      {/* Poster: flush with the left, top and bottom edges */}
      <div
        className={`relative flex-shrink-0 self-stretch bg-muted/50 border-r border-border/40 overflow-hidden ${
          compact ? "w-[4.5rem]" : "w-16 sm:w-20"
        } ${unread ? "" : "opacity-70"}`}
      >
        {n.poster_path ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={n.poster_path} alt={n.media_title || n.title} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
            <FallbackIcon className={compact ? "w-5 h-5" : "w-6 h-6"} />
          </div>
        )}
      </div>

      {busy && (
        <div className="absolute inset-0 z-10 flex items-center justify-end pr-4 bg-background/50 backdrop-blur-[1px]">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
        </div>
      )}

      {/* Body */}
      <div className={`flex-1 min-w-0 flex flex-col justify-center gap-1 ${compact ? "py-3 pr-4" : "py-3.5 pr-4"}`}>
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          <TypeIcon className="w-3 h-3 flex-shrink-0" />
          <span className="whitespace-nowrap">{meta.label}</span>
          <span aria-hidden="true">·</span>
          <span className="normal-case tracking-normal font-medium whitespace-nowrap truncate">
            {formatTimeAgo(n.created_at)}
          </span>
          {unread && (
            <span className="ml-auto px-1.5 py-px rounded bg-foreground text-background text-[9px] font-bold tracking-wide flex-shrink-0">
              NEW
            </span>
          )}
        </div>
        <p
          className={`leading-snug line-clamp-1 ${compact ? "text-[13px]" : "text-sm"} ${
            unread ? "font-bold text-foreground" : "font-medium text-foreground/70"
          }`}
        >
          {n.title}
        </p>
        <p className={`text-muted-foreground leading-relaxed line-clamp-2 ${compact ? "text-xs" : "text-[13px]"} ${unread ? "" : "opacity-80"}`}>
          {formatNotificationMessage(n.message)}
        </p>
      </div>
    </div>
  );
}

/** Placeholder card with the same layout as NotificationRow, shown while notifications load. */
export function NotificationSkeleton({ compact = false, index = 0 }: { compact?: boolean; index?: number }) {
  // Vary the text widths a little so a stack of skeletons does not look like one repeated block
  const titleWidth = ["w-3/5", "w-2/5", "w-1/2", "w-2/3"][index % 4];
  const messageWidth = ["w-11/12", "w-4/5", "w-full", "w-3/4"][index % 4];
  return (
    <div
      aria-hidden="true"
      className={`relative flex items-stretch overflow-hidden animate-pulse ${
        compact ? "gap-3 min-h-[76px]" : "gap-4 min-h-[92px] rounded-2xl border bg-card/60 border-border/60"
      }`}
    >
      <div className={`flex-shrink-0 self-stretch bg-muted/60 border-r border-border/40 ${compact ? "w-[4.5rem]" : "w-16 sm:w-20"}`} />
      <div className={`flex-1 min-w-0 flex flex-col justify-center gap-2 ${compact ? "py-3 pr-4" : "py-3.5 pr-4"}`}>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded bg-muted/60" />
          <div className="h-2.5 w-16 rounded bg-muted/60" />
          <div className="h-2.5 w-10 rounded bg-muted/40" />
        </div>
        <div className={`h-3.5 ${titleWidth} rounded bg-muted/70`} />
        <div className="space-y-1.5">
          <div className={`h-2.5 ${messageWidth} rounded bg-muted/50`} />
          <div className="h-2.5 w-2/5 rounded bg-muted/40" />
        </div>
      </div>
    </div>
  );
}

export interface NotificationContextMenuState {
  notification: NotificationItem;
  x: number;
  y: number;
  placement: "above" | "below";
}

interface NotificationContextMenuProps {
  state: NotificationContextMenuState;
  menuRef: React.RefObject<HTMLDivElement | null>;
  onOpen: (n: NotificationItem) => void;
  onToggleRead: (n: NotificationItem) => void;
  onDelete: (n: NotificationItem) => void;
}

const MENU_BUTTON =
  "flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-transparent whitespace-nowrap text-xs font-semibold transition-colors cursor-pointer outline-none focus:outline-none focus-visible:outline-none [-webkit-tap-highlight-color:transparent]";

/** Right-click / long-press menu. Labels never wrap: the menu is as wide as its content. */
export function NotificationContextMenu({
  state,
  menuRef,
  onOpen,
  onToggleRead,
  onDelete,
}: NotificationContextMenuProps) {
  const n = state.notification;
  return (
    <div
      ref={menuRef}
      style={{ top: `${state.y}px`, left: `${state.x}px` }}
      className={`fixed z-[200] w-max max-w-[calc(100vw-1rem)] -translate-x-1/2 ${
        state.placement === "below" ? "mt-2" : "-translate-y-full mb-2"
      } bg-secondary border border-border shadow-2xl ring-1 ring-black/5 rounded-2xl p-1 flex flex-nowrap items-center gap-0.5 animate-in fade-in zoom-in-95 duration-150 select-none pointer-events-auto`}
      onClick={(e) => e.stopPropagation()}
    >
      {n.media_id && (
        <>
          <button
            onClick={() => onOpen(n)}
            className={`${MENU_BUTTON} text-foreground/90 [@media(hover:hover)]:hover:text-foreground [@media(hover:hover)]:hover:bg-foreground/10 [@media(hover:hover)]:hover:border-border/40 active:bg-foreground/10`}
          >
            <ExternalLink className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
            <span>Open</span>
          </button>
          <div className="h-4 w-px bg-border/60 flex-shrink-0" />
        </>
      )}

      <button
        onClick={() => onToggleRead(n)}
        className={`${MENU_BUTTON} text-foreground/90 [@media(hover:hover)]:hover:text-foreground [@media(hover:hover)]:hover:bg-foreground/10 [@media(hover:hover)]:hover:border-border/40 active:bg-foreground/10`}
      >
        {n.is_read ? (
          <>
            <EyeOff className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
            <span>Mark Unread</span>
          </>
        ) : (
          <>
            <CheckCheck className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
            <span>Mark Read</span>
          </>
        )}
      </button>

      <div className="h-4 w-px bg-border/60 flex-shrink-0" />

      <button onClick={() => onDelete(n)} className={`${MENU_BUTTON} text-foreground/90 [@media(hover:hover)]:hover:text-rose-500 [@media(hover:hover)]:hover:bg-rose-500/10 active:bg-rose-500/10`}>
        <Trash2 className="w-3.5 h-3.5 flex-shrink-0" />
        <span>Delete</span>
      </button>
    </div>
  );
}
