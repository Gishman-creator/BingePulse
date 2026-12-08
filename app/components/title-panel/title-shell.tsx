"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getUnderlyingFrom, parseUnderlying, setUnderlyingFrom, underlyingPath } from "./underlying-page";
import { TitlePanelContext, type TitlePanelValue } from "./title-panel-context";

const DESKTOP_QUERY = "(min-width: 1024px)";
const MID_VISIBLE = 0.68; // share of the screen the sheet covers when it first opens
const CURVE = "cubic-bezier(0.22, 1, 0.36, 1)"; // long, soft deceleration
const OPEN_MS = 640; // sheet rising on first open
const SNAP_MS = 560; // snapping between full / half height
const CLOSE_MS = 420; // sheet leaving
const PANEL_CLOSE_MS = 440; // floating panel leaving (large screens)

const isDesktop = () => typeof window !== "undefined" && window.matchMedia(DESKTOP_QUERY).matches;
// The sheet fills the (layout) viewport via inset-0, so measure it instead of trusting innerHeight,
// which jumps when the mobile browser's address bar shows or hides.
let sheetEl: HTMLElement | null = null;
const sheetHeight = () => Math.max(0, sheetEl?.offsetHeight || window.innerHeight);
const midOffset = () => Math.round(sheetHeight() * (1 - MID_VISIBLE));

/**
 * Wraps the page content. When a title is open it is shown:
 *  - on large screens: as a wide panel on the left, with the current page shrunk to a column on the right
 *  - on small screens: as a bottom sheet that opens ~68% high, can be pulled up to fill the screen,
 *    and pulled down (or tapped outside) to close
 * The title itself is a real route (/media/...), so the URL always reflects what is open.
 */
export function TitleShell({
  children,
  modal,
  footer,
}: {
  children: React.ReactNode;
  modal: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  // Opened straight from a /media/... URL (reload, shared link): there is no earlier page of ours in history
  const sawOtherPageRef = useRef(false);
  if (!pathname.startsWith("/media/")) sawOtherPageRef.current = true;
  // Read from the live URL (not useSearchParams, which would force the whole app out of static prerendering)
  const readFrom = () =>
    typeof window === "undefined" ? null : parseUnderlying(new URLSearchParams(window.location.search).get("from"));
  // The page showing behind the title. Kept in the title URL (?from=) so a reload brings the same page back.
  const underlyingRef = useRef<string | null>(null);
  if (!pathname.startsWith("/media/")) {
    underlyingRef.current = pathname;
    // Keep a richer value (with the list's view state) that a list view already stored for this same page
    if (underlyingPath(getUnderlyingFrom()) !== pathname) setUnderlyingFrom(pathname);
  } else {
    const fromParam = readFrom();
    if (fromParam) {
      underlyingRef.current = fromParam;
      setUnderlyingFrom(fromParam);
    }
  }
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  // The panel only ever shows a title. Whatever the modal slot still holds (it can be stale after the URL was
  // changed in place), it is not rendered unless the URL is a title URL.
  const showTitle = pathname.startsWith("/media/");
  // Make sure every title URL records the page behind it, however the title was opened (card, search, notification)
  useEffect(() => {
    if (!showTitle || readFrom()) return;
    const under = underlyingRef.current;
    if (!under || under === "/") return;
    window.history.replaceState(window.history.state, "", `${pathname}?from=${encodeURIComponent(under)}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showTitle, pathname]);

  // Next's router writes the plain title URL again once a navigation finishes (later on a slow server, i.e. in
  // production), wiping ?from=. Put it back whenever that happens.
  useEffect(() => {
    const original = { push: window.history.pushState, replace: window.history.replaceState };
    const ensureFrom = () => {
      if (!window.location.pathname.startsWith("/media/")) return;
      if (new URLSearchParams(window.location.search).has("from")) return;
      const under = getUnderlyingFrom();
      if (!under || under === "/") return;
      original.replace.call(
        window.history,
        window.history.state,
        "",
        `${window.location.pathname}?from=${encodeURIComponent(under)}`
      );
    };
    const wrap = (method: "pushState" | "replaceState") => {
      const fn = window.history[method];
      window.history[method] = function (this: History, ...args: Parameters<History["pushState"]>) {
        const result = fn.apply(this, args);
        ensureFrom();
        return result;
      };
    };
    wrap("pushState");
    wrap("replaceState");
    return () => {
      window.history.pushState = original.push;
      window.history.replaceState = original.replace;
    };
  }, []);

  const [open, setOpen] = useState(false);
  const [snap, setSnap] = useState<"mid" | "full">("mid");

  // After the floating panel leaves, the page behind widens back to full size: let it settle in softly
  const [settling, setSettling] = useState(false);
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (wasOpenRef.current && !open && isDesktop()) {
      setSettling(true);
      const t = window.setTimeout(() => setSettling(false), 600);
      wasOpenRef.current = open;
      return () => window.clearTimeout(t);
    }
    wasOpenRef.current = open;
  }, [open]);

  const rootRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const openRef = useRef(false);
  const yRef = useRef(0); // current sheet offset from its fully-open position, in px
  const closingRef = useRef(false);
  openRef.current = open;
  sheetEl = sheetRef.current;

  /** Move the sheet. Writes straight to the DOM so dragging never re-renders the page. */
  const setSheetY = useCallback((y: number, animate: boolean | number) => {
    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;
    if (!sheet) return;
    const h = sheetHeight();
    yRef.current = y;
    const ms = animate === true ? SNAP_MS : animate || 0;
    const ease = `${ms}ms ${CURVE}`;
    sheet.style.transition = ms ? `transform ${ease}` : "none";
    if (backdrop) backdrop.style.transition = ms ? `opacity ${ease}` : "none";
    // Inline styles on just these two elements: writing CSS variables on the page root would restyle the whole
    // page on every touchmove.
    sheet.style.transform = `translate3d(0, ${y}px, 0)`;
    if (backdrop) backdrop.style.opacity = String(h > 0 ? Math.min(1, Math.max(0, 1 - y / h)) * 0.6 : 0);
  }, []);

  const leave = useCallback(() => {
    if (!sawOtherPageRef.current && pathnameRef.current.startsWith("/media/")) {
      // Opened directly by URL: the hub is already rendered behind the title, so just drop the title and fix the
      // URL in place. Navigating to "/" would load the hub a second time.
      window.history.replaceState(null, "", readFrom() || underlyingRef.current || "/");
    } else {
      router.back();
    }
  }, [router]);

  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (isDesktop()) {
      // Let the floating panel fade and slide away before the route changes
      sheetRef.current?.setAttribute("data-closing", "true");
      window.setTimeout(leave, PANEL_CLOSE_MS);
      return;
    }
    setSheetY(sheetHeight(), CLOSE_MS);
    window.setTimeout(leave, CLOSE_MS - 40);
  }, [leave, setSheetY]);

  // Entry animation on small screens: start below the screen, slide up to the first snap point
  useLayoutEffect(() => {
    if (!open) {
      closingRef.current = false;
      sheetRef.current?.removeAttribute("data-closing");
      setSnap("mid");
      return;
    }
    if (isDesktop()) {
      // The floating panel is positioned by CSS; drop any leftover bottom-sheet offset
      if (sheetRef.current) sheetRef.current.style.transform = "";
      return;
    }
    setSheetY(sheetHeight(), false);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (openRef.current) setSheetY(midOffset(), OPEN_MS);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [open, setSheetY]);

  // Let the rest of the app know a title is open (CSS + navigation helpers use this)
  useEffect(() => {
    const root = document.documentElement;
    if (open) root.dataset.titlePanel = "open";
    else delete root.dataset.titlePanel;
    return () => {
      delete root.dataset.titlePanel;
    };
  }, [open]);

  // Lock page scroll behind the bottom sheet, close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    const html = document.documentElement;
    const previousHtmlOverflow = html.style.overflow;
    const lock = () => {
      // Lock both html and body: if only the body is locked the page can still scroll underneath, which makes
      // the mobile browser hide/show its address bar and resize the viewport mid-gesture.
      const locked = !isDesktop();
      document.body.style.overflow = locked ? "hidden" : previousOverflow;
      html.style.overflow = locked ? "hidden" : previousHtmlOverflow;
    };
    lock();
    const mq = window.matchMedia(DESKTOP_QUERY);
    mq.addEventListener("change", lock);
    return () => {
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", lock);
      document.body.style.overflow = previousOverflow;
      html.style.overflow = previousHtmlOverflow;
    };
  }, [open, close]);

  // Keep the sheet snapped correctly when the screen is resized / rotated
  useEffect(() => {
    if (!open) return;
    const onResize = () => {
      if (closingRef.current) return;
      if (isDesktop()) {
        if (sheetRef.current) sheetRef.current.style.transform = "";
        return;
      }
      setSheetY(yRef.current <= 1 ? 0 : midOffset(), false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open, setSheetY]);

  // Drag gestures for the bottom sheet (touch anywhere on it, mouse on the grab handle)
  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;

    const g = {
      mode: "idle" as "idle" | "undecided" | "sheet" | "scroll",
      startX: 0,
      startY: 0,
      startOffset: 0,
      lastY: 0,
      lastT: 0,
      velocity: 0, // px per ms, positive = moving down
      fromHandle: false,
      fromBar: false,
    };

    const begin = (clientX: number, clientY: number, target: EventTarget | null) => {
      if (!openRef.current || isDesktop() || closingRef.current) return false;
      g.mode = "undecided";
      g.startX = clientX;
      g.startY = clientY;
      g.startOffset = yRef.current;
      g.lastY = clientY;
      g.lastT = performance.now();
      g.velocity = 0;
      g.fromHandle = target instanceof Element && !!target.closest("[data-sheet-handle]");
      // The sticky season bar also works as a handle: pulling it down brings the sheet back to its opening height
      g.fromBar = target instanceof Element && !!target.closest("[data-sheet-drag]");
      return true;
    };

    const startSheetDrag = (clientY: number) => {
      g.mode = "sheet";
      g.startY = clientY;
      g.startOffset = yRef.current;
      setSheetY(yRef.current, false);
    };

    const move = (clientX: number, clientY: number, cancelable: boolean, prevent: () => void) => {
      if (g.mode === "idle") return;
      const now = performance.now();
      const scroller = scrollRef.current;

      if (g.mode === "undecided") {
        const dy = clientY - g.startY;
        const dx = clientX - g.startX;
        if (Math.max(Math.abs(dy), Math.abs(dx)) < 5) return;
        const atTop = yRef.current <= 1;
        if (!g.fromHandle && Math.abs(dx) > Math.abs(dy)) {
          // Sideways gesture (e.g. swiping between seasons): leave it to the page
          g.mode = "scroll";
        } else if (g.fromHandle || !atTop || (g.fromBar && dy > 0)) {
          // Pulling the sheet up from a partial height, or dragging by the handle
          startSheetDrag(g.startY);
        } else if (dy > 0 && (!scroller || scroller.scrollTop <= 0)) {
          // Fully open and scrolled to the top: pulling down moves the sheet
          startSheetDrag(g.startY);
        } else {
          g.mode = "scroll";
        }
      } else if (g.mode === "scroll") {
        // Scrolled back up to the top while still pulling down: hand the gesture to the sheet
        if (cancelable && scroller && scroller.scrollTop <= 0 && clientY > g.lastY) {
          startSheetDrag(clientY);
        }
      }

      if (g.mode === "sheet") {
        prevent();
        const next = Math.min(sheetHeight(), Math.max(0, g.startOffset + (clientY - g.startY)));
        setSheetY(next, false);
        const dt = Math.max(1, now - g.lastT);
        g.velocity = 0.7 * g.velocity + 0.3 * ((clientY - g.lastY) / dt);
      }
      g.lastY = clientY;
      g.lastT = now;
    };

    const end = () => {
      const wasSheet = g.mode === "sheet";
      g.mode = "idle";
      if (!wasSheet) return;
      const targets = [0, midOffset(), sheetHeight()];
      // Project where the sheet was heading, then snap to the nearest resting point
      const projected = yRef.current + g.velocity * 160;
      const target = targets.reduce((best, t) =>
        Math.abs(t - projected) < Math.abs(best - projected) ? t : best
      );
      if (target >= sheetHeight()) {
        close();
        return;
      }
      setSheetY(target, true);
      setSnap(target === 0 ? "full" : "mid");
      if (target !== 0 && scrollRef.current) scrollRef.current.scrollTop = 0;
    };

    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) begin(t.clientX, t.clientY, e.target);
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) move(t.clientX, t.clientY, e.cancelable, () => e.cancelable && e.preventDefault());
    };
    const onTouchEnd = () => end();

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (!(e.target instanceof Element) || !e.target.closest("[data-sheet-handle]")) return;
      if (!begin(e.clientX, e.clientY, e.target)) return;
      e.preventDefault();
      const onMove = (ev: MouseEvent) => move(ev.clientX, ev.clientY, true, () => ev.preventDefault());
      const onUp = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
        end();
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    };

    // Mouse wheel / trackpad: the sheet follows the scroll 1:1, exactly like a finger drag (scroll down raises it,
    // scroll up lowers it), and settles on the nearest resting point once the scrolling pauses. Slow scrolling
    // therefore moves it slowly, and it only closes if you actually scroll it down far enough.
    const WHEEL_IDLE_MS = 160;
    let wheelTimer = 0;
    let wheelDragging = false;
    let wheelNet = 0; // net scroll of this gesture, positive = scrolled down
    let lastContentScrollAt = 0;
    const settleWheel = () => {
      window.clearTimeout(wheelTimer);
      wheelTimer = 0;
      if (!wheelDragging) return;
      wheelDragging = false;
      const h = sheetHeight();
      const targets = [0, midOffset(), h];
      // Lean toward the direction of travel so a short deliberate scroll still moves one step
      const projected = yRef.current - Math.sign(wheelNet) * 0.12 * h;
      const target = targets.reduce((best, t) =>
        Math.abs(t - projected) < Math.abs(best - projected) ? t : best
      );
      wheelNet = 0;
      if (target >= h) {
        close();
        return;
      }
      setSheetY(target, true);
      setSnap(target === 0 ? "full" : "mid");
      if (target !== 0 && scrollRef.current) scrollRef.current.scrollTop = 0;
      lastContentScrollAt = 0;
    };
    const onWheel = (e: WheelEvent) => {
      if (!openRef.current || isDesktop() || closingRef.current) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // sideways: season switching
      const scroller = scrollRef.current;
      const now = performance.now();
      const h = sheetHeight();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1);
      const atFull = yRef.current <= 1;

      if (atFull) {
        if (scroller && scroller.scrollTop > 0) {
          lastContentScrollAt = now;
          return; // normal scrolling inside the sheet
        }
        if (dy >= 0) {
          // Fully open and scrolling down: hand over to the content
          if (wheelDragging) settleWheel();
          return;
        }
        // The tail of a scroll that has just reached the top must not start lowering the sheet
        if (!wheelDragging && now - lastContentScrollAt < 450) return;
      }

      e.preventDefault();
      wheelDragging = true;
      wheelNet += dy;
      const next = Math.min(h, Math.max(0, yRef.current - dy));
      setSheetY(next, 90); // a short ease smooths out the big jumps of a notched mouse wheel
      if (next <= 1) setSnap("full"); // let the content scroll as soon as the sheet is fully open
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(settleWheel, WHEEL_IDLE_MS);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    el.addEventListener("mousedown", onMouseDown);
    return () => {
      window.clearTimeout(wheelTimer);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("mousedown", onMouseDown);
    };
  }, [close, setSheetY]);

  const panelValue = useMemo<TitlePanelValue>(
    () => ({ setOpen, close, scrollRef }),
    [close]
  );

  return (
    <>
      <div ref={rootRef} className="flex flex-1 w-full">
        {/* Dimmed backdrop behind the bottom sheet (small screens only) */}
        <div
          ref={backdropRef}
          onClick={close}
          aria-hidden="true"
          className={`lg:hidden fixed inset-0 z-[45] bg-black opacity-0 ${open ? "" : "hidden"}`}
        />

        {/* Title page: bottom sheet on small screens, left panel on large screens */}
        <div
          ref={sheetRef}
          role={open ? "dialog" : undefined}
          aria-label="Title details"
          data-snap={snap}
          data-title-sheet
          data-open={open ? "true" : "false"}
          className={`group/sheet ${open ? "flex" : "hidden"} flex-col bg-background
            max-lg:fixed max-lg:inset-0 max-lg:z-[46] max-lg:rounded-t-3xl max-lg:shadow-[0_-12px_40px_-8px_rgb(0_0_0/0.5)]
            max-lg:translate-y-full max-lg:will-change-transform
            max-lg:data-[snap=full]:rounded-none max-lg:data-[snap=full]:shadow-none
            lg:order-2 lg:sticky lg:top-[4.75rem] lg:self-start lg:flex-1 lg:min-w-0 lg:h-[calc(100dvh-5.5rem)]
            lg:mr-4 lg:ml-2 lg:overflow-hidden lg:rounded-3xl lg:border lg:border-border/60 lg:shadow-[0_30px_80px_-20px_rgb(0_0_0/0.65),0_0_0_1px_rgb(255_255_255/0.04)]`}
        >
          {/* Grab handle (small screens only) */}
          <div
            data-sheet-handle
            className="lg:hidden flex-shrink-0 h-7 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none group-data-[snap=full]/sheet:hidden"
          >
            <div className="h-1.5 w-11 rounded-full bg-muted-foreground/40" />
          </div>

          <div
            ref={scrollRef}
            data-snap={snap}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar max-lg:data-[snap=mid]:overflow-y-hidden"
          >
            <TitlePanelContext.Provider value={panelValue}>{showTitle ? modal : null}</TitlePanelContext.Provider>
          </div>
        </div>

        {/* Left column: the page itself plus the footer, so the footer never stretches under the title panel */}
        <div
          className={`flex flex-col min-w-0 flex-1 ${
            open ? "lg:order-1 lg:flex-none lg:w-[420px] xl:w-[480px]" : ""
          } ${settling ? "title-page-settle" : ""}`}
        >
          <main
            data-split={open ? "true" : "false"}
            className={`flex-1 w-full mx-auto py-8 ${
              open
                ? "px-4 sm:px-6 max-w-7xl lg:max-w-none lg:mx-0 lg:px-5"
                : "px-4 sm:px-6 lg:px-8 max-w-7xl"
            }`}
          >
            {children}
          </main>
          {footer}
        </div>
      </div>
    </>
  );
}
