"use client";

import { useState, useEffect } from "react";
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
} from "lucide-react";
import { NotificationItem } from "@/lib/types";
import {
  checkForUpdatesAction,
  getNotificationsAction,
  markNotificationReadAction,
  markAllNotificationsReadAction,
  clearAllNotificationsAction,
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
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header / Nav */}
      <div className="space-y-4 pb-4 border-b border-border/40">
        {/* Top Row: Title + X Close Button on Top Right */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-heading font-extrabold text-2xl">Alerts & Updates</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              {unreadCount} unread notification{unreadCount !== 1 && "s"}
            </p>
          </div>

          <Link
            href="/"
            className="p-2 rounded-xl bg-card hover:bg-muted border border-border/60 text-muted-foreground hover:text-foreground transition-all shadow-sm flex-shrink-0"
            title="Close"
          >
            <X className="w-5 h-5" />
          </Link>
        </div>

        {/* Action Buttons Under the Header */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleManualSync}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card hover:bg-muted border border-border/60 text-xs font-semibold text-muted-foreground hover:text-foreground transition-all shadow-sm cursor-pointer"
            title="Sync Updates"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
            <span>Sync Updates</span>
          </button>
          
          {notifications.length > 0 && (
            <>
              <button
                onClick={handleMarkAllRead}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card hover:bg-muted border border-border/60 text-xs font-semibold text-muted-foreground hover:text-foreground transition-all shadow-sm cursor-pointer"
                title="Mark all read"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark All Read</span>
              </button>
              <button
                onClick={handleClearAll}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card hover:bg-muted border border-border/60 text-xs font-semibold text-muted-foreground hover:text-destructive transition-all shadow-sm cursor-pointer"
                title="Clear all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Notifications List */}
      <div className="bg-card border border-border/60 rounded-3xl overflow-hidden divide-y divide-border/20 shadow-sm">
        {notifications.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-muted/40 flex items-center justify-center mx-auto text-muted-foreground">
              <Bell className="w-6 h-6 opacity-60" />
            </div>
            <h3 className="font-heading font-bold text-base">No Notifications</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
              We'll notify you here on your first visit or when library sync runs!
            </p>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => handleMarkRead(n.id)}
              className={`p-4 flex items-start gap-4 transition-colors cursor-pointer ${
                n.is_read
                  ? "hover:bg-muted/10 opacity-75"
                  : "bg-primary/5 hover:bg-primary/[0.08]"
              }`}
            >
              {/* Icon */}
              <div className="p-2.5 rounded-xl bg-muted/40 flex-shrink-0 mt-0.5">
                {getIcon(n.type)}
              </div>

              {/* Body */}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className={`text-xs font-bold text-foreground ${!n.is_read ? "text-primary" : ""}`}>
                    {n.title}
                  </span>
                  <span className="text-[10px] text-muted-foreground flex-shrink-0 whitespace-nowrap">
                    {formatTime(n.created_at)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {n.message}
                </p>
              </div>

              {/* Unread Dot */}
              {!n.is_read && (
                <div className="w-2.5 h-2.5 rounded-full bg-primary flex-shrink-0 mt-2" />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
