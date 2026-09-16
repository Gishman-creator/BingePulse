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
  checkForUpdatesAction,
  getNotificationsAction,
  markNotificationReadAction,
  markNotificationUnreadAction,
  markAllNotificationsReadAction,
  clearAllNotificationsAction,
  deleteNotificationAction,
} from "@/app/actions/media-actions";

export default function NotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);

  const loadNotifications = async () => {
    try {
      const res = await getNotificationsAction();
      setNotifications(res);
    } catch (e) {
      console.error("Failed to load notifications:", e);
    }
  };

  // Load notifications immediately on mount and listen to sync events
  useEffect(() => {
    loadNotifications();

    const handleNotificationsUpdated = (e: any) => {
      if (e.detail && Array.isArray(e.detail)) {
        setNotifications(e.detail);
      } else {
        loadNotifications();
      }
    };

    window.addEventListener("bingepulse:notifications-updated", handleNotificationsUpdated);
    return () => {
      window.removeEventListener("bingepulse:notifications-updated", handleNotificationsUpdated);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  interface ContextMenuState {
    notification: NotificationItem;
    x: number;
    y: number;
    placement: "above" | "below";
  }

  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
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
    const clampedX = Math.max(140, Math.min(window.innerWidth - 140, clientX));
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
      router.push(link);
    }
  };

  const handleMenuToggleRead = async (n: NotificationItem) => {
    setContextMenu(null);
    if (n.is_read) {
      const res = await markNotificationUnreadAction(n.id);
      if (res && !res.success) {
        toast.error(res.message || "Please log in to manage notifications.");
        return;
      }
      setNotifications((prev) => {
        const updated = prev.map((item) => (item.id === n.id ? { ...item, is_read: false } : item));
        window.dispatchEvent(new CustomEvent("bingepulse:notifications-updated", { detail: updated }));
        return updated;
      });
      toast.success("Marked as unread");
    } else {
      await handleMarkRead(n.id);
      toast.success("Marked as read");
    }
  };

  const handleMenuDelete = async (n: NotificationItem) => {
    setContextMenu(null);
    const res = await deleteNotificationAction(n.id);
    if (res && !res.success) {
      toast.error(res.message || "Please log in to manage notifications.");
      return;
    }
    setNotifications((prev) => {
      const updated = prev.filter((item) => item.id !== n.id);
      window.dispatchEvent(new CustomEvent("bingepulse:notifications-updated", { detail: updated }));
      return updated;
    });
    toast.success("Notification deleted");
  };

  const handleMarkRead = async (id: number) => {
    const res = await markNotificationReadAction(id);
    if (res && !res.success) {
      toast.error(res.message || "Please log in to manage notifications.");
      return;
    }
    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, is_read: true } : n));
      window.dispatchEvent(new CustomEvent("bingepulse:notifications-updated", { detail: updated }));
      return updated;
    });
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
      router.push(link);
    }
  };

  const handleMarkAllRead = async () => {
    const res = await markAllNotificationsReadAction();
    if (res && !res.success) {
      toast.error(res.message || "Please log in to manage notifications.");
      return;
    }
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, is_read: true }));
      window.dispatchEvent(new CustomEvent("bingepulse:notifications-updated", { detail: updated }));
      return updated;
    });
  };

  const handleClearAll = async () => {
    const res = await clearAllNotificationsAction();
    if (res && !res.success) {
      toast.error(res.message || "Please log in to manage notifications.");
      return;
    }
    setNotifications([]);
    window.dispatchEvent(new CustomEvent("bingepulse:notifications-updated", { detail: [] }));
  };

  const handleManualSync = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      const res = await checkForUpdatesAction(true);
      if (res && !res.success) {
        toast.error(res.message || "Please log in to sync updates.");
        return;
      }
      if (res && res.notifications) {
        setNotifications(res.notifications);
        window.dispatchEvent(
          new CustomEvent("bingepulse:notifications-updated", { detail: res.notifications })
        );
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

  const getIcon = (type: string) => {
    switch (type) {
      case "new_season":
        return <Tv className="w-4 h-4 text-indigo-400" />;
      case "episode_air":
        return <Calendar className="w-4 h-4 text-amber-500" />;
      case "movie_release":
        return <Sparkles className="w-4 h-4 text-emerald-400" />;
      default:
        return <Bell className="w-4 h-4 text-muted-foreground" />;
    }
  };

  // Helper to format date nicely in user's timezone
  const formatTime = (dateStr: string) => {
    return formatTimeAgo(dateStr);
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
                {unreadCount} unread notification{unreadCount !== 1 && "s"}
              </p>
            </div>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => {
                    if (typeof window !== "undefined" && window.history.length > 1) {
                      router.back();
                    } else {
                      router.push("/");
                    }
                  }}
                  className="p-2 rounded-xl bg-card hover:bg-muted border border-border/60 text-muted-foreground hover:text-foreground transition-all shadow-sm flex-shrink-0 cursor-pointer"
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
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card hover:bg-muted border border-border/60 text-xs font-semibold text-muted-foreground hover:text-foreground transition-all shadow-sm cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                  <span>Sync Updates</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Sync library updates from TMDb</TooltipContent>
            </Tooltip>

            {notifications.length > 0 && (
              <>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={handleMarkAllRead}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card hover:bg-muted border border-border/60 text-xs font-semibold text-muted-foreground hover:text-foreground transition-all shadow-sm cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Mark All Read</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Mark all alerts as read</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={handleClearAll}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card hover:bg-muted border border-border/60 text-xs font-semibold text-muted-foreground hover:text-destructive transition-all shadow-sm cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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
      {notifications.length === 0 ? (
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
            <div
              key={n.id}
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
              className={`relative flex items-stretch gap-3.5 sm:gap-4 rounded-2xl border transition-colors duration-0 cursor-pointer group overflow-hidden min-h-[82px] shadow-xs select-none ${n.is_read
                  ? "bg-muted/10 hover:bg-muted/15 border-border/30 opacity-80 hover:opacity-100"
                  : "bg-muted/20 hover:bg-muted/30 border-border/50"
                }`}
            >
              {/* Cover Image / Poster taking full height and touching left end */}
              <div className="relative w-16 sm:w-20 flex-shrink-0 bg-muted overflow-hidden self-stretch border-r border-border/30">
                {n.poster_path ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={n.poster_path}
                    alt={n.media_title || n.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground bg-muted/40">
                    {n.media_type === "movie" ? (
                      <Clapperboard className="w-6 h-6 text-amber-400" />
                    ) : n.media_type === "tv" ? (
                      <Tv className="w-6 h-6 text-indigo-400" />
                    ) : (
                      getIcon(n.type)
                    )}
                  </div>
                )}
              </div>

              {/* Body */}
              <div className="flex-1 min-w-0 py-3 pr-3.5 flex flex-col justify-between space-y-1">
                {/* Top Row: Title on Left + Unread Solid Dot on Top Right */}
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-sm font-bold line-clamp-1 ${!n.is_read ? "text-foreground font-extrabold" : "text-foreground/90"}`}>
                    {n.title}
                  </span>
                  {!n.is_read && (
                    <div className="w-2.5 h-2.5 rounded-full bg-primary flex-shrink-0" />
                  )}
                </div>

                {/* Middle: Message */}
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                  {formatNotificationMessage(n.message)}
                </p>

                {/* Bottom: Time Text under everything */}
                <span className="text-[10px] text-muted-foreground/70 font-medium whitespace-nowrap block">
                  {formatTime(n.created_at)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Floating Context Menu Tooltip (Right-click or Tap-and-Hold) */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          style={{
            top: `${contextMenu.y}px`,
            left: `${contextMenu.x}px`,
          }}
          className={`fixed z-[100] -translate-x-1/2 ${
            contextMenu.placement === "below" ? "mt-2" : "-translate-y-full mb-2"
          } bg-card/95 backdrop-blur-xl border border-border/80 shadow-2xl rounded-2xl py-1 px-1.5 flex items-center gap-1 text-xs animate-in fade-in zoom-in-95 duration-150 select-none pointer-events-auto`}
          onClick={(e) => e.stopPropagation()}
        >
            {/* Open Option */}
            {contextMenu.notification.media_id && (
              <>
                <button
                  onClick={() => handleMenuOpen(contextMenu.notification)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-muted/50 text-xs font-semibold text-foreground/90 hover:text-foreground transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-primary" />
                  <span>Open</span>
                </button>
                <div className="h-4 w-px bg-border/60 flex-shrink-0" />
              </>
            )}

            {/* Mark Read / Unread Option */}
            <button
              onClick={() => handleMenuToggleRead(contextMenu.notification)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-muted/50 text-xs font-semibold text-foreground/90 hover:text-foreground transition-colors cursor-pointer"
            >
              {contextMenu.notification.is_read ? (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>Mark Unread</span>
                </>
              ) : (
                <>
                  <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Mark Read</span>
                </>
              )}
            </button>

            <div className="h-4 w-px bg-border/60 flex-shrink-0" />

            {/* Delete Option */}
            <button
              onClick={() => handleMenuDelete(contextMenu.notification)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-destructive/10 text-xs font-semibold text-destructive transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
      )}
    </div>
  );
}
