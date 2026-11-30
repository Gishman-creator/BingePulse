"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Play, X } from "lucide-react";
import type { TmdbTrailer } from "@/lib/tmdb";

interface YTPlayer {
  destroy: () => void;
  loadModule: (name: string) => void;
  getOption: (module: string, option: string) => unknown;
  setOption: (module: string, option: string, value: unknown) => void;
}
type YTApi = { Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer };
declare global {
  interface Window {
    YT?: YTApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTApi> | null = null;
function loadYouTubeApi(): Promise<YTApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        resolve(window.YT as YTApi);
      };
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(script);
    });
  }
  return apiPromise;
}

interface CaptionTrack {
  languageCode: string;
  languageName?: string;
  kind?: string;
}

/** Turn captions on in English: the English track if there is one, otherwise the first track auto-translated to English */
function applyEnglishCaptions(player: YTPlayer): boolean {
  const tracks = (player.getOption("captions", "tracklist") as CaptionTrack[] | undefined) ?? [];
  if (!tracks.length) return false;
  const english = tracks.find((t) => t.languageCode?.toLowerCase().startsWith("en"));
  if (english) {
    player.setOption("captions", "track", { languageCode: english.languageCode });
  } else {
    player.setOption("captions", "track", { languageCode: tracks[0].languageCode, translationLanguage: { languageCode: "en" } });
  }
  return true;
}

/** Full-screen player for a YouTube trailer. Closes on Escape, on the X, or by clicking outside the video. */
export function TrailerDialog({ trailers, title, onClose }: { trailers: TmdbTrailer[]; title: string; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const videoKey = trailers[Math.min(index, trailers.length - 1)].key;
  // Player callbacks are created once per video: reach the latest list through a ref
  const advanceRef = useRef<() => void>(() => {});
  advanceRef.current = () => setIndex((i) => (i + 1 < trailers.length ? i + 1 : i));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Close only the trailer, not the title page behind it
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let player: YTPlayer | null = null;
    let cancelled = false;
    let applied = false;
    const timers: number[] = [];
    const tryApply = () => {
      if (!player || applied || cancelled) return;
      try {
        applied = applyEnglishCaptions(player);
      } catch {}
    };
    loadYouTubeApi().then((YT) => {
      if (cancelled || !hostRef.current) return;
      // The API replaces its target element, so hand it a throwaway child and keep React's own node intact
      const target = document.createElement("div");
      hostRef.current.appendChild(target);
      player = new YT.Player(target, {
        videoId: videoKey,
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          // Captions on, English preferred (applyEnglishCaptions falls back to auto-translate)
          cc_load_policy: 1,
          cc_lang_pref: "en",
          hl: "en",
        },
        events: {
          onReady: () => {
            player?.loadModule("captions");
            // The track list is only filled once the video has started: try a few times
            [800, 2000, 4000].forEach((ms) => timers.push(window.setTimeout(tryApply, ms)));
          },
          onApiChange: tryApply,
          // 0 = ended: roll on to the next trailer, if there is one
          onStateChange: (e: { data: number }) => {
            if (e.data === 0) advanceRef.current();
            else tryApply();
          },
        },
      });
    });
    return () => {
      cancelled = true;
      timers.forEach(window.clearTimeout);
      try {
        player?.destroy();
      } catch {}
    };
  }, [videoKey]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} trailer`}
      onClick={onClose}
      className="fixed inset-0 z-[400] flex overflow-y-auto bg-black/85 p-3 sm:p-8 animate-in fade-in duration-200"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close trailer"
        className="fixed z-10 top-3 right-3 sm:top-5 sm:right-5 h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
      >
        <X className="w-5 h-5" />
      </button>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-5xl m-auto flex flex-col gap-3">
        <div className="w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl ring-1 ring-white/10 animate-in zoom-in-95 duration-200">
          <div ref={hostRef} className="w-full h-full [&>iframe]:w-full [&>iframe]:h-full [&>iframe]:border-0" />
        </div>

        {/* Every other trailer / teaser of the title: pick one, or let the current one finish and the next plays */}
        {trailers.length > 1 && (
          <div className="flex gap-2.5 overflow-x-auto pb-1 custom-scrollbar" role="list" aria-label="More trailers">
            {trailers.map((t, i) => (
              <button
                key={t.key}
                type="button"
                role="listitem"
                onClick={() => setIndex(i)}
                aria-current={i === index ? "true" : undefined}
                className={`group flex-shrink-0 w-36 sm:w-44 text-left rounded-xl overflow-hidden border transition-all cursor-pointer ${
                  i === index
                    ? "border-primary ring-1 ring-primary bg-white/10"
                    : "border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/30"
                }`}
              >
                <div className="relative aspect-video bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://i.ytimg.com/vi/${encodeURIComponent(t.key)}/mqdefault.jpg`}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/10 transition-colors">
                    <Play className={`w-5 h-5 text-white ${i === index ? "fill-white" : ""}`} />
                  </span>
                </div>
                <p className="px-2 py-1.5 text-[11px] font-semibold text-white/90 line-clamp-2 leading-snug">{t.name}</p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

/** The YouTube play badge (red rounded rectangle with a white triangle) */
export function YouTubeLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 20" aria-hidden="true" className={className}>
      <path
        fill="#FF0000"
        d="M27.4 3.1A3.5 3.5 0 0 0 24.9.6C22.7 0 14 0 14 0S5.3 0 3.1.6A3.5 3.5 0 0 0 .6 3.1C0 5.3 0 10 0 10s0 4.7.6 6.9a3.5 3.5 0 0 0 2.5 2.5C5.3 20 14 20 14 20s8.7 0 10.9-.6a3.5 3.5 0 0 0 2.5-2.5C28 14.7 28 10 28 10s0-4.7-.6-6.9z"
      />
      <path fill="#FFFFFF" d="M11.2 14.3V5.7L18.5 10z" />
    </svg>
  );
}
