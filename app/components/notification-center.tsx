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
} from "lucide-react";
import { NotificationItem } from "@/lib/types";
import {
  checkForUpdatesAction,
  getNotificationsAction,
  markNotificationReadAction,
  markAllNotificationsReadAction,
  clearAllNotificationsAction,
  createTestNotificationAction,
} from "@/app/actions/media-actions";

export function NotificationCenter() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Load notifications from server action
  const loadNotifications = async () => {
    try {
      const res = await getNotificationsAction();
      setNotifications(res);
    } catch (e) {
      console.error("Failed to load notifications:", e);
    }
  };

  // Perform updates check on daily visit
  useEffect(() => {
    const runDailyCheckup = async () => {
      const today = new Date().toISOString().split("T")[0];
      const lastCheck = localStorage.getItem("bingepulse_last_checkup_date");

      if (lastCheck !== today) {
        setIsSyncing(true);
        localStorage.setItem("bingepulse_last_checkup_date", today);
        try {
          await checkForUpdatesAction();
        } catch (e) {
          console.error("Error during daily update check:", e);
        } finally {
          setIsSyncing(false);
          await loadNotifications();
          router.refresh();
        }
      } else {
        await loadNotifications();
      }
    };

    runDailyCheckup();
  }, [router]);

  // Periodically refresh notifications (optional, e.g., on opening the dropdown)
  useEffect(() => {
    if (isOpen) {
      loadNotifications();
    }
  }, [isOpen]);

  // Click outside listener to close popover
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkRead = async (id: number) => {
    const res = await markNotificationReadAction(id);
    if (res && !res.success) {
      toast.error(res.message || "Please log in to manage notifications.");
      return;
    }
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    router.refresh();
  };

  const handleMarkAllRead = async () => {
    const res = await markAllNotificationsReadAction();
    if (res && !res.success) {
      toast.error(res.message || "Please log in to manage notifications.");
      return;
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    router.refresh();
  };

  const handleClearAll = async () => {
    const res = await clearAllNotificationsAction();
    if (res && !res.success) {
      toast.error(res.message || "Please log in to manage notifications.");
      return;
    }
    setNotifications([]);
    router.refresh();
  };

  const handleManualSync = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      await checkForUpdatesAction();
      await loadNotifications();
      router.refresh();
    } catch (e) {
      console.error("Sync error:", e);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCreateTestNotification = async (type: "movie" | "tv") => {
    await createTestNotificationAction(type);
    await loadNotifications();
    router.refresh();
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

  // Helper to format date nicely
  const formatTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      
      const diffMs = Date.now() - date.getTime();
      const diffMins = Math.floor(diffMs / (60 * 1000));
      const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
      const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));

      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return "Yesterday";
      if (diffDays < 7) return `${diffDays} days ago`;
      
      return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } catch (e) {
      return dateStr;
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      {/* Mobile Bell Button (Navigates to page) */}
      <Link
        href="/notifications"
        className="sm:hidden p-2.5 rounded-xl border bg-card/60 hover:bg-card border-border/60 text-muted-foreground hover:text-foreground transition-all shadow-sm flex-shrink-0 relative block"
        title="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[9px] font-black flex items-center justify-center border-2 border-background animate-pulse shadow-md">
            {unreadCount}
          </span>
        )}
      </Link>

      {/* Desktop Bell Button (Toggles Popover) */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`hidden sm:block p-2.5 rounded-xl border transition-all shadow-sm flex-shrink-0 cursor-pointer relative ${
          isOpen
            ? "bg-primary text-primary-foreground border-primary/20"
            : "bg-card/60 hover:bg-card border-border/60 text-muted-foreground hover:text-foreground"
        }`}
        title="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[9px] font-black flex items-center justify-center border-2 border-background animate-pulse shadow-md">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Notifications Popover */}
      {isOpen && (
        <div className="hidden sm:block absolute right-0 top-full mt-2.5 z-50 w-80 sm:w-96 rounded-2xl bg-card border border-border/80 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-3 duration-200">
          {/* Header */}
          <div className="p-4 border-b border-border/40 flex items-center justify-between bg-muted/20">
            <div className="flex items-center gap-2">
              <span className="font-heading font-extrabold text-sm text-foreground">
                Alerts & Updates
              </span>
              {isSyncing && <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleManualSync}
                disabled={isSyncing}
                className="p-1.5 rounded-lg hover:bg-card border border-transparent hover:border-border/60 text-muted-foreground hover:text-foreground transition-all cursor-pointer"
                title="Sync library updates"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              </button>

              {notifications.length > 0 && (
                <>
                  <button
                    onClick={handleMarkAllRead}
                    className="p-1.5 rounded-lg hover:bg-card border border-transparent hover:border-border/60 text-muted-foreground hover:text-foreground transition-all cursor-pointer"
                    title="Mark all as read"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={handleClearAll}
                    className="p-1.5 rounded-lg hover:bg-card border border-transparent hover:border-border/60 text-muted-foreground hover:text-destructive transition-all cursor-pointer"
                    title="Clear all alerts"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* List Content */}
          <div className="max-h-[360px] overflow-y-auto custom-scrollbar divide-y divide-border/20">
            {notifications.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-muted/40 flex items-center justify-center mx-auto text-muted-foreground">
                  <Bell className="w-5 h-5 opacity-60" />
                </div>
                <p className="text-xs font-semibold text-muted-foreground">
                  No notifications yet
                </p>
                <p className="text-[10px] text-muted-foreground/60 max-w-[200px] mx-auto leading-relaxed">
                  We'll notify you here on your first visit or when library sync runs!
                </p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleMarkRead(n.id)}
                  className={`p-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                    n.is_read
                      ? "hover:bg-muted/10 opacity-75"
                      : "bg-primary/5 hover:bg-primary/[0.08]"
                  }`}
                >
                  {/* Icon */}
                  <div className="p-2 rounded-lg bg-muted/40 flex-shrink-0 mt-0.5">
                    {getIcon(n.type)}
                  </div>

                  {/* Body */}
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-start justify-between gap-1">
                      <span className={`text-xs font-bold text-foreground line-clamp-1 ${!n.is_read ? "text-primary" : ""}`}>
                        {n.title}
                      </span>
                      <span className="text-[9px] text-muted-foreground flex-shrink-0 whitespace-nowrap mt-0.5">
                        {formatTime(n.created_at)}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                      {n.message}
                    </p>
                  </div>

                  {/* Unread Dot Indicator */}
                  {!n.is_read && (
                    <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-2" />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
