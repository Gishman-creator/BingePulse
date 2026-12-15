"use client";

import { startTransition, useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { isTitlePanelOpen } from "@/app/components/title-panel/title-panel-context";
import { PreviewContext } from "@/app/components/ui/category-cache";
import HubLoading from "@/app/(home)/loading";
import UpNextLoading from "@/app/up-next/loading";
import TrackedLoading from "@/app/tracked-series/loading";
import CompletedLoading from "@/app/completed/loading";
import RadarLoading from "@/app/radar/loading";

/** The main tabs, in the order of the navigation bar, each with the loading layout shown while it slides in */
const TABS: { path: string; Preview: ComponentType }[] = [
  { path: "/", Preview: HubLoading },
  { path: "/up-next", Preview: UpNextLoading },
  { path: "/tracked-series", Preview: TrackedLoading },
  { path: "/completed", Preview: CompletedLoading },
  { path: "/radar", Preview: RadarLoading },
];

const LOCK_PX = 8; // movement before the direction of a gesture is decided
const COMMIT_FRACTION = 0.28; // share of the screen a slow drag must cover to change tab
const COMMIT_VELOCITY = 0.45; // px/ms: a quick flick changes tab even over a short distance
const SLIDE_MS = 280;
const CURVE = "cubic-bezier(0.22, 1, 0.36, 1)";

const tabIndex = (pathname: string) =>
  TABS.findIndex((t) => (t.path === "/" ? pathname === "/" : pathname === t.path || pathname.startsWith(`${t.path}/`)));

/** True when the touch began somewhere that already uses sideways swipes (or typing): a scrolling strip, an input, a sheet… */
function ownsSidewaysGesture(target: EventTarget | null) {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body) {
    if (el.matches("input, textarea, select, [contenteditable], [data-no-swipe], [data-title-sheet], [role=dialog]")) return true;
    // Only elements that can scroll sideways are measured: measuring forces a layout, which is slow while a page loads
    if (el instanceof HTMLElement && el.matches('[class*="overflow-x-"], [class*="overflow-auto"], [class*="overflow-scroll"], [style*="overflow"]')) {
      if (el.scrollWidth > el.clientWidth + 1) {
        const ox = getComputedStyle(el).overflowX;
        if (ox === "auto" || ox === "scroll") return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Swipe sideways on a touch screen to move between the main tabs (Hub, Up Next, Tracked Series, Completed, Radar).
 * The page follows your finger and the neighbouring tab slides in next to it, so you see where you are going; let go
 * past the middle (or flick) and it settles on that tab, otherwise it springs back.
 */
export function TabSwipe() {
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  // The tab the neighbouring previews are built around. They stay mounted (off screen) so nothing has to render
  // while the finger is moving; it only moves on once a swipe has fully landed.
  const [anchor, setAnchor] = useState(() => tabIndex(pathname));
  const prevRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Once the slide is over but the new tab has not loaded yet, its preview stays on screen as a cover over the old page.
  // Swiping back from it cancels the move instead of waiting for the load.
  const pendingRef = useRef<{ el: HTMLDivElement; side: number; old: string; dragging: boolean; arrived: boolean } | null>(null);
  const slideDoneRef = useRef(true);
  const arrivedRef = useRef(true);
  const mainRef = useRef<HTMLElement | null>(null);
  const txRef = useRef({ tx: 0, side: 1 }); // current drag offset, and which side the incoming tab is on (1 = right)
  const busyRef = useRef(false); // a settle animation or navigation is under way

  const place = useCallback((tx: number, animate: boolean) => {
    const width = window.innerWidth;
    txRef.current.tx = tx;
    const ease = animate ? `transform ${SLIDE_MS}ms ${CURVE}` : "none";
    const main = mainRef.current;
    if (main) {
      main.style.transition = ease;
      main.style.transform = tx === 0 && !animate ? "" : `translate3d(${tx}px, 0, 0)`;
    }
    const next = nextRef.current;
    if (next) {
      next.style.transition = ease;
      next.style.transform = `translate3d(${tx + width}px, 0, 0)`;
    }
    const prev = prevRef.current;
    if (prev) {
      prev.style.transition = ease;
      prev.style.transform = `translate3d(${tx - width}px, 0, 0)`;
    }
  }, []);

  /** Puts the previews back off screen, ready for the next swipe */
  const parkPreviews = useCallback(() => {
    for (const el of [prevRef.current, nextRef.current]) {
      if (!el) continue;
      el.style.transition = "none";
      el.style.visibility = "hidden";
      el.style.top = "";
    }
    place(0, false);
  }, [place]);

  const reset = useCallback(() => {
    const main = mainRef.current;
    if (main) {
      main.style.transition = "";
      main.style.transform = "";
    }
    mainRef.current = null;
    pendingRef.current = null;
    busyRef.current = false;
    slideDoneRef.current = true;
    arrivedRef.current = true;
    txRef.current.tx = 0;
    parkPreviews();
    // Re-building the neighbour previews is not urgent: do it when the page is not busy with the swipe itself
    const idx = tabIndex(pathRef.current);
    startTransition(() => setAnchor(idx));
  }, [parkPreviews]);

  // A swipe lands once the slide has finished AND the new tab is the current page; whichever comes last finishes it
  const finishRef = useRef<() => void>(() => {});
  finishRef.current = () => {
    if (!busyRef.current || !slideDoneRef.current || !arrivedRef.current) return;
    // Let the new page paint underneath before the cover comes off, so the swap is never seen
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!busyRef.current) return;
        window.scrollTo(0, 0);
        reset();
      })
    );
  };

  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    const pend = pendingRef.current;
    if (pend) {
      if (pend.dragging) pend.arrived = true; // landed while a finger is on the cover: settled when it lifts
      else {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (pendingRef.current !== pend) return;
            window.scrollTo(0, 0);
            reset();
          })
        );
      }
    } else if (busyRef.current) {
      arrivedRef.current = true;
      finishRef.current();
    } else {
      startTransition(() => setAnchor(tabIndex(pathname)));
    }
  }, [pathname, reset]);

  useEffect(() => {
    const g = {
      mode: "idle" as "idle" | "undecided" | "drag" | "ignore",
      x0: 0,
      y0: 0,
      lastX: 0,
      lastT: 0,
      v: 0, // px per ms, positive = moving right
      current: 0,
      target: -1,
      pend: false, // the gesture started on the cover of a tab that is still loading
    };

    // A touch keeps sending its events to the element it began on, even if the page swaps that element out (a tab
    // finishing loading does): listening there, not on the document, means the end of the gesture is never lost.
    let listenOn: EventTarget | null = null;
    const detach = () => {
      if (!listenOn) return;
      listenOn.removeEventListener("touchmove", onMove as EventListener);
      listenOn.removeEventListener("touchend", onEnd);
      listenOn.removeEventListener("touchcancel", onCancel);
      listenOn = null;
    };

    const onStart = (e: TouchEvent) => {
      detach();
      if (g.mode === "drag") {
        // The previous gesture never reported its end: settle the page before starting over
        g.mode = "idle";
        reset();
      }
      g.mode = "idle";
      g.pend = false;
      if (busyRef.current || e.touches.length !== 1 || isTitlePanelOpen() || ownsSidewaysGesture(e.target)) return;
      g.current = tabIndex(pathRef.current);
      if (g.current === -1) return;
      g.pend = !!pendingRef.current;
      if (window.getSelection()?.toString()) return;
      const t = e.touches[0];
      g.mode = "undecided";
      g.x0 = g.lastX = t.clientX;
      g.y0 = t.clientY;
      g.lastT = performance.now();
      g.v = 0;
      listenOn = e.target;
      listenOn?.addEventListener("touchmove", onMove as EventListener, { passive: false });
      listenOn?.addEventListener("touchend", onEnd);
      listenOn?.addEventListener("touchcancel", onCancel);
    };

    function onMove(e: TouchEvent) {
      if (g.mode === "idle" || g.mode === "ignore") return;
      const t = e.touches[0];
      if (!t) return;
      const dx = t.clientX - g.x0;
      const dy = t.clientY - g.y0;
      if (g.mode === "undecided") {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < LOCK_PX) return;
        if (Math.abs(dx) <= Math.abs(dy) * 1.2) {
          g.mode = "ignore"; // a vertical scroll
          return;
        }
        const pend = pendingRef.current;
        if (g.pend && pend) {
          // Only a swipe back (away from the incoming tab's side) means anything here
          if (Math.sign(dx) !== pend.side) {
            g.mode = "ignore";
            return;
          }
          g.mode = "drag";
          pend.dragging = true;
        }
        const main = g.pend ? null : document.querySelector<HTMLElement>("main");
        if (g.mode !== "drag" && !main) {
          g.mode = "ignore";
          return;
        }
        if (!g.pend) {
        mainRef.current = main;
        g.mode = "drag";
        g.target = -1;
        // Where the neighbours start: right under the header, wherever the page is scrolled to
        const top = `${Math.max(0, document.querySelector("header")?.getBoundingClientRect().bottom ?? 64)}px`;
        for (const el of [prevRef.current, nextRef.current]) {
          if (!el) continue;
          el.style.top = top;
          el.style.visibility = "visible";
        }
        }
      }

      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      g.v = 0.7 * g.v + 0.3 * ((t.clientX - g.lastX) / Math.max(1, now - g.lastT));
      g.lastX = t.clientX;
      g.lastT = now;

      if (g.pend && pendingRef.current) {
        const pend = pendingRef.current;
        const back = pend.side === 1 ? Math.max(0, dx) : Math.min(0, dx);
        txRef.current.tx = back;
        pend.el.style.transition = "none";
        pend.el.style.transform = `translate3d(${back}px,0,0)`;
        return;
      }

      const wanted = g.current + (dx < 0 ? 1 : -1);
      const exists = wanted >= 0 && wanted < TABS.length;
      if (exists) {
        txRef.current.side = dx < 0 ? 1 : -1;
        g.target = wanted;
        place(dx, false);
      } else {
        // No tab on that side: the page only gives a little, like the end of a list
        place(dx * 0.25, false);
      }
    }

    function onEnd() {
      detach();
      if (g.mode !== "drag") {
        g.mode = "idle";
        return;
      }
      g.mode = "idle";
      const width = window.innerWidth;
      const dx = txRef.current.tx;
      if (g.pend) {
        const pend = pendingRef.current;
        g.pend = false;
        if (!pend) return;
        if (performance.now() - g.lastT > 80) g.v = 0;
        const back = Math.abs(dx) > width * COMMIT_FRACTION || (Math.abs(g.v) > COMMIT_VELOCITY && Math.abs(dx) > 40 && Math.sign(g.v) === Math.sign(dx));
        pend.el.style.transition = `transform ${SLIDE_MS}ms ${CURVE}`;
        if (back) {
          // Cancel: the loading tab slides away, revealing the page we were on, and we go back to it
          busyRef.current = true;
          pend.el.style.transform = `translate3d(${pend.side * width}px,0,0)`;
          window.setTimeout(() => {
            pendingRef.current = null;
            router.push(pend.old, { scroll: false }); // also replaces the navigation still in flight
            reset();
          }, SLIDE_MS);
        } else {
          pend.el.style.transform = "translate3d(0,0,0)";
          window.setTimeout(() => {
            pend.dragging = false;
            if (pend.arrived && pendingRef.current === pend) {
              window.scrollTo(0, 0);
              reset();
            }
          }, SLIDE_MS);
        }
        return;
      }
      // A finger that stopped before lifting is not flicking, however fast it moved earlier
      if (performance.now() - g.lastT > 80) g.v = 0;
      const toward = g.target !== -1 && Math.sign(dx) === (txRef.current.side === 1 ? -1 : 1);
      const commit =
        g.target !== -1 &&
        toward &&
        (Math.abs(dx) > width * COMMIT_FRACTION || (Math.abs(g.v) > COMMIT_VELOCITY && Math.abs(dx) > 40 && Math.sign(g.v) === Math.sign(dx)));
      busyRef.current = true;
      if (commit) {
        slideDoneRef.current = false;
        arrivedRef.current = false;
        place(-txRef.current.side * width, true);
        const path = TABS[g.target].path;
        // The new tab always opens at its top, so the incoming preview slides down to where that is (below the banner,
        // which only shows at the top of the page) and the real page then lands exactly on it.
        const main = mainRef.current;
        const preview = txRef.current.side === 1 ? nextRef.current : prevRef.current;
        if (main && preview) {
          const topOfPage = main.getBoundingClientRect().top + window.scrollY;
          preview.style.transition += `, top ${SLIDE_MS}ms ${CURVE}`;
          preview.style.top = `${topOfPage}px`;
        }
        try {
          // A tab remembers its scroll position; a swipe starts it from the top like the preview shows
          for (const key of Object.keys(sessionStorage)) if (key.startsWith(`bingepulse_scroll:${path}`)) sessionStorage.removeItem(key);
        } catch {}
        // Start loading straight away: the slide hides the wait
        router.push(path, { scroll: false });
        const oldPath = pathRef.current;
        window.setTimeout(() => {
          slideDoneRef.current = true;
          if (arrivedRef.current) {
            finishRef.current();
            return;
          }
          // Still loading: leave the incoming tab's preview covering the page, and let go of the gesture lock
          const cover = preview;
          if (!cover || !busyRef.current) return;
          window.scrollTo(0, 0);
          const m = mainRef.current;
          if (m) {
            m.style.transition = "";
            m.style.transform = "";
          }
          cover.style.transition = "none";
          cover.style.transform = "translate3d(0,0,0)";
          for (const el of [prevRef.current, nextRef.current]) if (el && el !== cover) el.style.visibility = "hidden";
          pendingRef.current = { el: cover, side: txRef.current.side, old: oldPath, dragging: false, arrived: false };
          busyRef.current = false;
        }, SLIDE_MS + 20);
        // Only if the navigation never happens (offline, error) is the old page shown again.
        window.setTimeout(() => {
          if ((busyRef.current || pendingRef.current) && !arrivedRef.current) reset();
        }, 30000);
      } else {
        place(0, true);
        window.setTimeout(reset, SLIDE_MS);
      }
    }

    function onCancel() {
      if (g.mode === "drag") onEnd();
      else {
        detach();
        g.mode = "idle";
      }
    }

    document.addEventListener("touchstart", onStart, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      detach();
    };
  }, [router, place, reset]);

  if (!mounted) return null;
  const slot = (i: number, ref: React.RefObject<HTMLDivElement | null>) => {
    if (i < 0 || i >= TABS.length) return null;
    const { Preview } = TABS[i];
    return (
      <div
        key={i}
        ref={ref}
        aria-hidden="true"
        style={{ visibility: "hidden", transform: "translate3d(0,-200vh,0)" }}
        className="fixed left-0 right-0 bottom-0 z-30 bg-background overflow-hidden pointer-events-none will-change-transform"
      >
        <div className="w-full mx-auto py-8 px-4 sm:px-6 lg:px-8 max-w-7xl">
          <PreviewContext.Provider value={true}>
            <Preview />
          </PreviewContext.Provider>
        </div>
      </div>
    );
  };
  return createPortal(
    <>
      {slot(anchor - 1, prevRef)}
      {slot(anchor + 1, nextRef)}
    </>,
    document.body
  );
}
