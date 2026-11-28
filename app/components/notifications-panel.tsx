"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  Bell,
  CheckCheck,
  Trash2,
  Tv,
  Calendar,
  Sparkles,
  Loader2,
  RefreshCw,
  X,
  Clapperboard,
  ExternalLink,
  EyeOff,
} from "lucide-react";
import { NotificationItem } from "@/lib/types";
import { getMediaLink, formatShortDate, formatNotificationMessage, formatTimeAgo } from "@/lib/date-utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/app/components/ui/tooltip";
import {
  NotificationRow,
  usePending,
  NotificationContextMenu,
  NotificationContextMenuState,
} from "@/app/components/notification-row";
import { useNotifications, checkForUpdates } from "@/lib/notifications-store";
import {
  markNotificationReadAction,
  markNotificationUnreadAction,
  markAllNotificationsReadAction,
  clearAllNotificationsAction,
  deleteNotificationAction,
} from "@/app/actions/media-actions";

export function NotificationsPanel({
  onClose,
  onNavigate,
}: {
  onClose: () => void;
  /** Called just before navigating to a title (e.g. to close a surrounding modal) */
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const { notifications, isLoading, setNotifications } = useNotifications();
  const [isSyncing, setIsSyncing] = useState(false);
  const { run, has } = usePending();

  const unreadCount = notifications.filter((n) => !n.is_read).length;


  const [contextMenu, setContextMenu] = useState<NotificationContextMenuState | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const touchTimerRef = useRef<NodeJS.Timeout | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const isLongPressTriggeredRef = useRef<boolean>(false);
  const blockNextClickRef = useRef<boolean>(false);

  // Global capture listeners to ensure ANY click/tap outside the tooltip is suppressed completely
  useEffect(() => {
    const handleGlobalCapturePointerDown = (e: MouseEvent | TouchEvent) => {
      if (!contextMenuRef.current) return;
      if (!contextMenuRef.current.contains(e.target as Node)) {
        blockNextClickRef.current = true;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setContextMenu(null);
        setTimeout(() => {
          blockNextClickRef.current = false;
        }, 400);
      }
    };

    const handleGlobalCaptureClick = (e: MouseEvent) => {
      if (blockNextClickRef.current) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        blockNextClickRef.current = false;
      }
    };

    const handleGlobalCaptureContextMenu = (e: MouseEvent) => {
      if (!contextMenuRef.current) return;
      if (!contextMenuRef.current.contains(e.target as Node)) {
        blockNextClickRef.current = true;
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setContextMenu(null);
        setTimeout(() => {
          blockNextClickRef.current = false;
        }, 400);
      }
    };

    window.addEventListener("mousedown", handleGlobalCapturePointerDown, true);
    window.addEventListener("touchstart", handleGlobalCapturePointerDown, { capture: true, passive: false });
    window.addEventListener("click", handleGlobalCaptureClick, true);
    window.addEventListener("contextmenu", handleGlobalCaptureContextMenu, true);

    return () => {
      window.removeEventListener("mousedown", handleGlobalCapturePointerDown, true);
      window.removeEventListener("touchstart", handleGlobalCapturePointerDown, true);
      window.removeEventListener("click", handleGlobalCaptureClick, true);
      window.removeEventListener("contextmenu", handleGlobalCaptureContextMenu, true);
    };
  }, []);

  const openContextMenu = (notification: NotificationItem, clientX: number, clientY: number) => {
    const clampedX = Math.max(160, Math.min(window.innerWidth - 160, clientX));
    const isNearTop = clientY < 80;
    const clampedY = isNearTop ? clientY + 12 : clientY - 12;

    setContextMenu({
      notification,
      x: clampedX,
      y: clampedY,
      placement: isNearTop ? "below" : "above",
    });
  };

  const handleTouchStart = (n: NotificationItem, e: React.TouchEvent) => {
    if (contextMenu) {
      blockNextClickRef.current = true;
      setContextMenu(null);
      setTimeout(() => {
        blockNextClickRef.current = false;
      }, 400);
      return;
    }

    const touch = e.touches[0];
    if (!touch) return;
    touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
    isLongPressTriggeredRef.current = false;

    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    touchTimerRef.current = setTimeout(() => {
      isLongPressTriggeredRef.current = true;
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        try { navigator.vibrate(40); } catch (err) {}
      }
      openContextMenu(n, touch.clientX, touch.clientY);
    }, 500);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPosRef.current || !touchTimerRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = Math.abs(touch.clientX - touchStartPosRef.current.x);
    const dy = Math.abs(touch.clientY - touchStartPosRef.current.y);
    if (dx > 10 || dy > 10) {
      if (touchTimerRef.current) {
        clearTimeout(touchTimerRef.current);
        touchTimerRef.current = null;
      }
    }
  };

  const handleTouchEnd = () => {
    if (touchTimerRef.current) {
      clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
  };

  // Close context menu on scroll or escape key
  useEffect(() => {
    if (!contextMenu) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setContextMenu(null);
      }
    };

    const handleScroll = () => {
      setContextMenu(null);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, true);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [contextMenu]);

  const handleMenuOpen = (n: NotificationItem) => {
    setContextMenu(null);
    if (!n.is_read) {
      handleMarkRead(n.id);
    }
    if (n.media_id) {
      const link = getMediaLink({
        id: n.media_id,
        title: n.media_title || n.title,
        media_type: n.media_type || "tv",
      });
      onNavigate?.();
      router.push(link);
    }
  };

  const handleMenuToggleRead = async (n: NotificationItem) => {
    setContextMenu(null);
    if (n.is_read) {
      const res = await run(`row-${n.id}`, () => markNotificationUnreadAction(n.id));
      if (!res) return;
      if (!res.success) {
        toast.error(res.message || "Please log in to manage notifications.");
        return;
      }
      setNotifications((prev) => {
        const updated = prev.map((item) => (item.id === n.id ? { ...item, is_read: false } : item));
        return updated;
      });
      toast.success("Marked as unread");
    } else {
      if (await handleMarkRead(n.id)) toast.success("Marked as read");
    }
  };

  const handleMenuDelete = async (n: NotificationItem) => {
    setContextMenu(null);
    const res = await run(`row-${n.id}`, () => deleteNotificationAction(n.id));
    if (!res) return;
    if (!res.success) {
      toast.error(res.message || "Please log in to manage notifications.");
      return;
    }
    setNotifications((prev) => {
      const updated = prev.filter((item) => item.id !== n.id);
      return updated;
    });
    toast.success("Notification deleted");
  };

  const handleMarkRead = async (id: number): Promise<boolean> => {
    const res = await run(`row-${id}`, () => markNotificationReadAction(id));
    if (!res) return false;
    if (!res.success) {
      toast.error(res.message || "Please log in to manage notifications.");
      return false;
    }
    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, is_read: true } : n));
      return updated;
    });
    return true;
  };

  const handleNotificationClick = async (n: NotificationItem) => {
    if (!n.is_read) {
      await handleMarkRead(n.id);
    }
    if (n.media_id) {
      const link = getMediaLink({
        id: n.media_id,
        title: n.media_title || n.title,
        media_type: n.media_type || "tv",
      });
      onNavigate?.();
      router.push(link);
    }
  };

  const handleMarkAllRead = async () => {
    const res = await run("read-all", () => markAllNotificationsReadAction());
    if (!res) return;
    if (!res.success) {
      toast.error(res.message || "Please log in to manage notifications.");
      return;
    }
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, is_read: true }));
      return updated;
    });
  };

  const handleClearAll = async () => {
    const res = await run("clear-all", () => clearAllNotificationsAction());
    if (!res) return;
    if (!res.success) {
      toast.error(res.message || "Please log in to manage notifications.");
      return;
    }
    setNotifications([]);
  };

  const handleManualSync = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      const res = await checkForUpdates(true);
      if (res && !res.success) {
        toast.error(res.message || "Please log in to sync updates.");
        return;
      }
      if (res && res.notifications) {
        setNotifications(res.notifications);
      }
      if (res && res.newNotificationsCount && res.newNotificationsCount > 0) {
        toast.success(`Library sync complete: ${res.newNotificationsCount} new update${res.newNotificationsCount > 1 ? "s" : ""}!`);
      } else {
        toast.success("Everything is up to date!");
      }
    } catch (e) {
      console.error("Sync error:", e);
      toast.error("Failed to sync library updates.");
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header / Nav */}
      <div className="space-y-4 pb-4 border-b border-border/40">
        <TooltipProvider delayDuration={150}>
          {/* Top Row: Title + X Close Button on Top Right */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="font-heading font-extrabold text-2xl">Alerts & Updates</h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isLoading ? "Loading notifications…" : `${unreadCount} unread notification${unreadCount !== 1 ? "s" : ""}`}
              </p>
            </div>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onClose}
                  className="p-2 rounded-xl bg-card/60 hover:bg-card border border-border/60 hover:border-border text-muted-foreground hover:text-foreground transition-all shadow-sm flex-shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="left">Close</TooltipContent>
            </Tooltip>
          </div>

          {/* Action Buttons Under the Header */}
          <div className="flex items-center gap-2 flex-wrap">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={handleManualSync}
                  disabled={isSyncing}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card/60 hover:bg-card border border-border/60 hover:border-border text-xs font-semibold text-muted-foreground hover:text-foreground transition-all shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-progress"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                  <span>Sync Updates</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Sync library updates from TMDb</TooltipContent>
            </Tooltip>

            {!isLoading && notifications.length > 0 && (
              <>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={handleMarkAllRead}
                      disabled={has("read-all") || has("clear-all")}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card/60 hover:bg-card border border-border/60 hover:border-border text-xs font-semibold text-muted-foreground hover:text-foreground transition-all shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-progress"
                    >
                      {has("read-all") ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCheck className="w-3.5 h-3.5" />}
                      <span>Mark All Read</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Mark all alerts as read</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={handleClearAll}
                      disabled={has("read-all") || has("clear-all")}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card/60 hover:bg-rose-500/10 border border-border/60 hover:border-rose-500/30 text-xs font-semibold text-muted-foreground hover:text-rose-500 transition-all shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-progress"
                    >
                      {has("clear-all") ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      <span>Clear All</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Delete all notifications</TooltipContent>
                </Tooltip>
              </>
            )}
          </div>
        </TooltipProvider>
      </div>

      {/* Notifications List */}
      {isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading notifications">
          {Array.from({ length: 5 }).map((_, i) => (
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
      ) : notifications.length === 0 ? (
        <div className="bg-card border border-border/60 rounded-3xl p-12 text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-muted/40 flex items-center justify-center mx-auto text-muted-foreground">
            <Bell className="w-6 h-6 opacity-60" />
          </div>
          <h3 className="font-heading font-bold text-base">No Notifications</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
            We'll notify you here when new episodes air or movies release!
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <NotificationRow
              key={n.id}
              notification={n}
              busy={has(`row-${n.id}`)}
              onClick={(e) => {
                if (blockNextClickRef.current) {
                  e.preventDefault();
                  e.stopPropagation();
                  blockNextClickRef.current = false;
                  return;
                }
                if (isLongPressTriggeredRef.current) {
                  isLongPressTriggeredRef.current = false;
                  return;
                }
                if (contextMenu) {
                  setContextMenu(null);
                  return;
                }
                handleNotificationClick(n);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                openContextMenu(n, e.clientX, e.clientY);
              }}
              onTouchStart={(e) => handleTouchStart(n, e)}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            />
          ))}
        </div>
      )}

      {/* Floating Context Menu (right-click or tap-and-hold) */}
      {contextMenu && (
        <NotificationContextMenu
          state={contextMenu}
          menuRef={contextMenuRef}
          onOpen={handleMenuOpen}
          onToggleRead={handleMenuToggleRead}
          onDelete={handleMenuDelete}
        />
      )}
    </div>
  );
}
