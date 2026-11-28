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
import { createPortal } from "react-dom";
import {
  NotificationRow,
  usePending,
  NotificationContextMenu,
  NotificationContextMenuState,
} from "@/app/components/notification-row";
import { NotificationsPanel } from "@/app/components/notifications-panel";
import { useNotifications, checkForUpdates } from "@/lib/notifications-store";
import {
  markNotificationReadAction,
  markNotificationUnreadAction,
  markAllNotificationsReadAction,
  clearAllNotificationsAction,
  deleteNotificationAction,
  createTestNotificationAction,
} from "@/app/actions/media-actions";

export function NotificationCenter() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const { notifications, isLoading, setNotifications, refresh } = useNotifications();
  const [isSyncing, setIsSyncing] = useState(false);
  const { run, has } = usePending();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Run the daily background checkup once (only hits TMDb if logged in and not checked today)
  useEffect(() => {
    const runDailyCheckup = async () => {
      try {
        const res = await checkForUpdates(false);
        if (res && res.success) {
          if (res.notifications) {
            setNotifications(res.notifications);
          }
          if (res.newNotificationsCount && res.newNotificationsCount > 0) {
            toast.success(`🔔 ${res.newNotificationsCount} new update${res.newNotificationsCount > 1 ? "s" : ""} available!`);
          }
        }
      } catch (e) {
        console.error("Error during checkup:", e);
      } finally {
        // The checkup can create notifications even when its response is lost (timeout, reload), so always re-read them
        refresh(true);
      }
    };

    runDailyCheckup();

  }, []);

  // Keep the bell badge current without needing the panel: poll while visible and catch up on focus
  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") refresh(true);
    };
    const interval = setInterval(refreshIfVisible, 30_000);
    document.addEventListener("visibilitychange", refreshIfVisible);
    window.addEventListener("focus", refreshIfVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshIfVisible);
      window.removeEventListener("focus", refreshIfVisible);
    };
  }, []);

  // Refresh when opening the dropdown
  useEffect(() => {
    if (isOpen) {
      refresh(true);
    }
  }, [isOpen]);

  // Click outside listener to close popover
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setContextMenu(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Prevent background page from scrolling when scrolling inside notification popover
  useEffect(() => {
    const popover = popoverRef.current;
    if (!isOpen || !popover) return;

    const onWheel = (e: WheelEvent) => {
      const scrollable = popover.querySelector(".custom-scrollbar") as HTMLElement | null;
      if (!scrollable) {
        e.preventDefault();
        return;
      }

      const { scrollTop, scrollHeight, clientHeight } = scrollable;
      const delta = e.deltaY;
      const isScrollable = scrollHeight > clientHeight;

      if (!isScrollable) {
        e.preventDefault();
        return;
      }

      const atTop = scrollTop <= 0 && delta < 0;
      const atBottom = scrollTop + clientHeight >= scrollHeight - 1 && delta > 0;

      if (atTop || atBottom) {
        e.preventDefault();
      }
    };

    popover.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      popover.removeEventListener("wheel", onWheel);
    };
  }, [isOpen]);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Modal: lock page scroll and close on Escape
  useEffect(() => {
    if (!isModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) setIsModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isModalOpen]);

  const openModal = () => {
    setIsOpen(false);
    setContextMenu(null);
    setIsModalOpen(true);
  };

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

  // Close context menu on scroll or escape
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
      setIsOpen(false);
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
      setIsOpen(false);
      const link = getMediaLink({
        id: n.media_id,
        title: n.media_title || n.title,
        media_type: n.media_type || "tv",
      });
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
    <div className="relative" ref={containerRef}>
      {/* Mobile Bell Button (opens the notifications modal) */}
      <button
        type="button"
        onClick={openModal}
        className="sm:hidden p-2.5 rounded-xl border bg-card/60 hover:bg-card border-border/60 text-muted-foreground hover:text-foreground transition-all shadow-sm flex-shrink-0 relative block cursor-pointer"
        title="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[9px] font-black flex items-center justify-center border-2 border-background shadow-md">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Desktop Bell Button (Toggles Popover) */}
      <button
        onClick={() => {
          setIsOpen(!isOpen);
          setContextMenu(null);
        }}
        className={`hidden sm:block p-2.5 rounded-xl border transition-all shadow-sm flex-shrink-0 cursor-pointer relative ${isOpen
            ? "bg-primary text-primary-foreground border-primary/20"
            : "bg-card/60 hover:bg-card border-border/60 text-muted-foreground hover:text-foreground"
          }`}
        title="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[9px] font-black flex items-center justify-center border-2 border-background shadow-md">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Notifications Popover */}
      {isOpen && (
        <div
          ref={popoverRef}
          className="hidden sm:flex flex-col absolute right-0 top-full mt-2.5 z-50 w-96 rounded-2xl bg-card border border-border/70 shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-3 duration-200 overscroll-contain"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-border/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-heading font-bold text-sm text-foreground">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-primary/10 text-primary text-[10px] font-bold">
                  {unreadCount} new
                </span>
              )}
              {isSyncing && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />}
            </div>

            <div className="flex items-center gap-0.5">
              <TooltipProvider delayDuration={150}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={handleManualSync}
                      disabled={isSyncing}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Sync library updates</TooltipContent>
                </Tooltip>

                {notifications.length > 0 && (
                  <>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={handleMarkAllRead}
                          disabled={has("read-all") || has("clear-all")}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-progress"
                        >
                          {has("read-all") ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCheck className="w-3.5 h-3.5" />}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">Mark all as read</TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={handleClearAll}
                          disabled={has("read-all") || has("clear-all")}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-progress"
                        >
                          {has("clear-all") ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">Clear all</TooltipContent>
                    </Tooltip>
                  </>
                )}
              </TooltipProvider>
            </div>
          </div>

          {/* List */}
          <div className="max-h-[400px] overflow-y-auto overscroll-contain custom-scrollbar divide-y divide-border/40">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex gap-3 px-4 py-3 animate-pulse" aria-busy="true">
                  <div className="w-10 h-14 rounded-lg bg-muted/60 flex-shrink-0" />
                  <div className="flex-1 space-y-2 pt-0.5">
                    <div className="h-2.5 w-24 rounded bg-muted/40" />
                    <div className="h-3 w-3/5 rounded bg-muted/60" />
                    <div className="h-2.5 w-4/5 rounded bg-muted/40" />
                  </div>
                </div>
              ))
            ) : notifications.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-2">
                <Bell className="w-5 h-5 mx-auto text-muted-foreground/60" />
                <p className="text-sm font-semibold text-foreground/80">You are all caught up</p>
                <p className="text-xs text-muted-foreground max-w-[220px] mx-auto leading-relaxed">
                  New episodes and movie releases will show up here.
                </p>
              </div>
            ) : (
              notifications.map((n) => (
                <NotificationRow
                  key={n.id}
                  notification={n}
                  busy={has(`row-${n.id}`)}
                  compact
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
              ))
            )}
          </div>

          {/* Footer */}
          <button type="button" onClick={openModal} className="px-4 py-2.5 border-t border-border/50 text-center text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-background/70 transition-colors cursor-pointer">
            View all notifications
          </button>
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

      {/* Full notifications modal: plain state, so closing it never reloads or navigates */}
      {isMounted &&
        isModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Notifications">
            <div className="relative w-full h-full overflow-y-auto overscroll-contain custom-scrollbar bg-background">
              <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
                <NotificationsPanel onClose={() => setIsModalOpen(false)} onNavigate={() => setIsModalOpen(false)} />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
