"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy } from "lucide-react";

const LONG_PRESS_MS = 450;
const LONG_PRESS_SLOP = 10; // px a finger may wander before it no longer counts as holding

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers / insecure origins: fall back to the selection-based copy
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

/**
 * The title heading. Right-click (or press and hold on a touch screen) selects the whole title and shows a small
 * "Copy" tooltip above it; choosing it copies the title.
 */
export function CopyableTitle({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; below: boolean; copied: boolean } | null>(null);
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);

  const selectAndShow = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    const rects = Array.from(range.getClientRects());
    const first = rects[0] ?? el.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    // Centred over the title, just above its first line (below it when the title sits at the very top of the screen)
    const x = Math.min(window.innerWidth - 56, Math.max(56, box.left + box.width / 2));
    const above = first.top > 56;
    setTip({ x, y: above ? first.top - 8 : first.bottom + 8, below: !above, copied: false });
  }, []);

  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };

  // Close the tooltip on any press elsewhere, on scroll, or on Escape
  useEffect(() => {
    if (!tip) return;
    const dismiss = () => setTip(null);
    const onDown = (e: Event) => {
      if (e.target instanceof Element && e.target.closest("[data-copy-tip]")) return;
      dismiss();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismiss();
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("keydown", onKey);
    };
  }, [tip]);
  useEffect(() => cancelPress, []);

  const doCopy = async () => {
    const ok = await copyText(text);
    if (!ok) return setTip(null);
    setTip((t) => (t ? { ...t, copied: true } : t));
    window.setTimeout(() => setTip(null), 900);
  };

  return (
    <>
      <h1
        ref={ref}
        className={`${className} select-text [-webkit-touch-callout:none]`}
        onContextMenu={(e) => {
          // Right-click on a computer, and the long-press menu on Android: ours replaces the browser's
          e.preventDefault();
          cancelPress();
          selectAndShow();
        }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (!t || e.touches.length > 1) return;
          cancelPress();
          press.current = { x: t.clientX, y: t.clientY, timer: window.setTimeout(selectAndShow, LONG_PRESS_MS) };
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (press.current && t && Math.hypot(t.clientX - press.current.x, t.clientY - press.current.y) > LONG_PRESS_SLOP) cancelPress();
        }}
        onTouchEnd={cancelPress}
        onTouchCancel={cancelPress}
      >
        {text}
      </h1>
      {tip &&
        createPortal(
          <button
            type="button"
            data-copy-tip
            onClick={doCopy}
            style={{ left: tip.x, top: tip.y }}
            className={`fixed z-[200] -translate-x-1/2 ${tip.below ? "" : "-translate-y-full"} inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-card text-foreground border border-border text-xs font-bold shadow-xl cursor-pointer`}
          >
            {tip.copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {tip.copied ? "Copied" : "Copy"}
          </button>,
          document.body
        )}
    </>
  );
}
