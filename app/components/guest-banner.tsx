"use client";

import { useState, useEffect, useRef } from "react";
import { ShieldAlert, X } from "lucide-react";
import { getCurrentUserAction } from "@/app/actions/auth-actions";

export function GuestBanner() {
  const [isVisible, setIsVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isInteracting, setIsInteracting] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const isMouseDownRef = useRef(false);
  const startXRef = useRef(0);
  const scrollLeftRef = useRef(0);
  const touchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    async function checkBanner() {
      try {
        const user = await getCurrentUserAction();
        const isDismissed = localStorage.getItem("bingepulse_guest_banner_dismissed") === "true";
        if (!user && !isDismissed) {
          setIsVisible(true);
        }
      } catch (err) {
        console.error("Error checking guest banner state:", err);
      } finally {
        setLoading(false);
      }
    }
    checkBanner();
  }, []);

  useEffect(() => {
    if (!isVisible) return;

    const checkOverflow = () => {
      if (containerRef.current && textRef.current) {
        const containerWidth = containerRef.current.clientWidth;
        const textWidth = textRef.current.scrollWidth;
        setIsOverflowing(textWidth > containerWidth);
      }
    };

    checkOverflow();
    window.addEventListener("resize", checkOverflow);
    return () => window.removeEventListener("resize", checkOverflow);
  }, [isVisible]);

  const handleDismiss = () => {
    setIsVisible(false);
    try {
      localStorage.setItem("bingepulse_guest_banner_dismissed", "true");
    } catch (err) {
      console.error("Failed to save banner dismissal state:", err);
    }
  };

  const handleInteractionStart = (e: React.MouseEvent | React.TouchEvent) => {
    setIsInteracting(true);
    if (touchTimeoutRef.current) clearTimeout(touchTimeoutRef.current);

    if (containerRef.current) {
      isMouseDownRef.current = true;
      const pageX = "touches" in e ? e.touches[0].pageX : (e as React.MouseEvent).pageX;
      startXRef.current = pageX - containerRef.current.offsetLeft;
      scrollLeftRef.current = containerRef.current.scrollLeft;
    }
  };

  const handleInteractionMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isMouseDownRef.current || !containerRef.current) return;
    const pageX = "touches" in e ? e.touches[0].pageX : (e as React.MouseEvent).pageX;
    const x = pageX - containerRef.current.offsetLeft;
    const walk = (x - startXRef.current) * 1.5;
    containerRef.current.scrollLeft = scrollLeftRef.current - walk;
  };

  const handleInteractionEnd = () => {
    isMouseDownRef.current = false;
    if (touchTimeoutRef.current) clearTimeout(touchTimeoutRef.current);
    // Resume auto-scroll immediately on release
    setIsInteracting(false);
  };

  if (loading || !isVisible) return null;

  const bannerText =
    "Guests can view all lists and search details, but are restricted from database-writing operations (tracking, watching, deleting).";

  return (
    <div className="relative w-full bg-primary text-primary-foreground py-2 px-3 flex items-center justify-between overflow-hidden text-xs font-semibold backdrop-blur-sm z-30 transition-all shadow-sm">
      {/* Shield Icon with solid background & padding so first letters are never hidden */}
      <div className="flex-shrink-0 z-20 flex items-center pr-2.5 bg-primary">
        <ShieldAlert className="w-4 h-4 text-primary-foreground" />
      </div>

      {/* Single Message Drag/Scroll Container */}
      <div
        ref={containerRef}
        className="flex-1 w-full overflow-hidden relative flex items-center select-none cursor-grab active:cursor-grabbing px-1"
        onMouseDown={handleInteractionStart}
        onMouseMove={handleInteractionMove}
        onMouseUp={handleInteractionEnd}
        onMouseLeave={handleInteractionEnd}
        onTouchStart={handleInteractionStart}
        onTouchMove={handleInteractionMove}
        onTouchEnd={handleInteractionEnd}
        onTouchCancel={handleInteractionEnd}
      >
        <div
          className={`w-full flex items-center ${isOverflowing
              ? "animate-marquee whitespace-nowrap"
              : "justify-center text-center whitespace-nowrap"
            }`}
          style={{ animationPlayState: isInteracting ? "paused" : "running" }}
        >
          <span ref={textRef} className="inline-block shrink-0 whitespace-nowrap">
            {bannerText}
          </span>
        </div>
      </div>

      {/* Close button with solid background */}
      <div className="flex-shrink-0 z-20 flex items-center pl-2.5 bg-primary">
        <button
          onClick={handleDismiss}
          aria-label="Close guest notification banner"
          className="p-1 rounded-md hover:bg-white/20 text-primary-foreground hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
