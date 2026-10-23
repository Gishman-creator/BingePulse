"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { NotificationItem } from "@/lib/types";

// Stale-while-revalidate cache for notifications, shared by every component on the page.
// Cached data renders instantly; a background fetch then swaps in the freshest data.

const STORAGE_KEY = "bingepulse_notifications_cache";
const STALE_AFTER_MS = 15_000;

interface StoreState {
  items: NotificationItem[];
  hasLoaded: boolean;
  isFetching: boolean;
}

let state: StoreState = { items: [], hasLoaded: false, isFetching: false };
let lastFetchedAt = 0;
let inFlight: Promise<void> | null = null;
let hydrated = false;
const listeners = new Set<() => void>();
const SERVER_STATE: StoreState = { items: [], hasLoaded: false, isFetching: false };

function emit() {
  listeners.forEach((l) => l());
}

function setState(next: Partial<StoreState>) {
  state = { ...state, ...next };
  emit();
}

function persist(items: NotificationItem[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

function hydrateFromStorage() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const items = JSON.parse(raw);
      if (Array.isArray(items)) state = { ...state, items, hasLoaded: true };
    }
  } catch {}
}

export function setNotificationsCache(
  value: NotificationItem[] | ((prev: NotificationItem[]) => NotificationItem[])
) {
  const items = typeof value === "function" ? value(state.items) : value;
  persist(items);
  setState({ items, hasLoaded: true });
}

export function clearNotificationsCache() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {}
  lastFetchedAt = 0;
  setState({ items: [], hasLoaded: false });
}

export function refreshNotifications(force = false): Promise<void> {
  if (inFlight) return inFlight;
  if (!force && state.hasLoaded && Date.now() - lastFetchedAt < STALE_AFTER_MS) {
    return Promise.resolve();
  }
  setState({ isFetching: true });
  inFlight = fetch("/api/notifications", { cache: "no-store" })
    .then((res) => {
      if (!res.ok) throw new Error(`Notifications request failed (${res.status})`);
      return res.json() as Promise<NotificationItem[]>;
    })
    .then((items) => {
      lastFetchedAt = Date.now();
      persist(items);
      setState({ items, hasLoaded: true, isFetching: false });
    })
    .catch((e) => {
      console.error("Failed to load notifications:", e);
      setState({ isFetching: false, hasLoaded: true });
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  hydrateFromStorage();
  return state;
}

/**
 * Returns cached notifications immediately, and revalidates in the background on mount.
 * `isLoading` is only true when there is nothing cached yet.
 */
export function useNotifications() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_STATE);

  useEffect(() => {
    refreshNotifications();
  }, []);

  const refresh = useCallback((force = true) => refreshNotifications(force), []);

  return {
    notifications: snapshot.items,
    isLoading: !snapshot.hasLoaded,
    isRefreshing: snapshot.isFetching,
    setNotifications: setNotificationsCache,
    refresh,
  };
}

/**
 * Runs the library update check through a normal fetch. Server actions are queued one at a time with
 * page navigation, so this long-running job must not be one.
 */
export async function checkForUpdates(force: boolean) {
  const res = await fetch("/api/check-updates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ force }),
  });
  if (!res.ok) throw new Error(`Update check failed (${res.status})`);
  return (await res.json()) as {
    success: boolean;
    skipped?: boolean;
    message?: string;
    newNotificationsCount?: number;
    notifications?: NotificationItem[];
  };
}
